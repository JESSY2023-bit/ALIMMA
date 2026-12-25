-- =====================================================================
-- ALIMMA — Marketplace électronique du Cameroun
-- Schéma de base de données PostgreSQL
-- Version 1.0 — Septembre 2026
-- =====================================================================
-- Conventions :
--   - Clés primaires : BIGSERIAL / UUID selon la table
--   - Toutes les tables ont created_at / updated_at (audit minimal)
--   - Suppression logique via colonne "statut" plutôt que DELETE physique
--     pour les entités métier sensibles (annonces, utilisateurs, commandes)
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";        -- recherche floue sur titres/descriptions
CREATE EXTENSION IF NOT EXISTS "postgis";         -- recherche géographique des annonces

-- =====================================================================
-- 1. TYPES ÉNUMÉRÉS
-- =====================================================================

CREATE TYPE role_utilisateur AS ENUM (
    'utilisateur', 'vendeur_pro', 'moderateur', 'livreur', 'administrateur'
);

CREATE TYPE type_vente AS ENUM ('fixe', 'enchere');

CREATE TYPE etat_produit AS ENUM ('neuf', 'occasion');

CREATE TYPE statut_annonce AS ENUM (
    'en_attente_moderation', 'active', 'reservee', 'en_pause', 'rejetee', 'vendue', 'expiree'
);

CREATE TYPE statut_commande AS ENUM (
    'attente_paiement', 'attente_vendeur', 'acceptee', 'expediee', 'livree',
    'echec_livraison', 'litige', 'terminee', 'annulee', 'remboursee'
);

CREATE TYPE mode_remise AS ENUM ('main_propre', 'livraison_vendeur');

CREATE TYPE mode_paiement AS ENUM ('mobile_money', 'cod');

CREATE TYPE operateur_mobile_money AS ENUM ('mtn', 'orange');

CREATE TYPE statut_paiement AS ENUM ('en_attente', 'paye', 'echoue', 'rembourse');

CREATE TYPE statut_livraison AS ENUM ('preparee', 'en_transit', 'livree', 'echec');

CREATE TYPE statut_commentaire AS ENUM ('visible', 'masque', 'supprime');

CREATE TYPE type_signalement AS ENUM ('annonce', 'utilisateur', 'commentaire', 'avis');

CREATE TYPE statut_signalement AS ENUM ('ouvert', 'en_cours', 'traite', 'rejete');

CREATE TYPE type_promo AS ENUM ('globale', 'boutique');

CREATE TYPE canal_notification AS ENUM ('sms', 'email');
CREATE TYPE statut_notification AS ENUM ('en_attente', 'envoyee', 'echec');


-- =====================================================================
-- 2. UTILISATEURS ET RÔLES
-- =====================================================================

CREATE TABLE utilisateurs (
    id                  BIGSERIAL PRIMARY KEY,
    nom                 VARCHAR(150) NOT NULL,
    email               VARCHAR(255) UNIQUE,
    telephone           VARCHAR(20) UNIQUE NOT NULL,
    password_hash       VARCHAR(255) NOT NULL,
    role                role_utilisateur NOT NULL DEFAULT 'utilisateur',
    langue              VARCHAR(2) NOT NULL DEFAULT 'fr' CHECK (langue IN ('fr', 'en')),
    photo_url           TEXT,
    note_moyenne        NUMERIC(2,1) DEFAULT 0.0 CHECK (note_moyenne BETWEEN 0 AND 5),
    nb_avis             INTEGER DEFAULT 0,
    points_parrainage   INTEGER DEFAULT 0,
    code_parrainage     VARCHAR(12) UNIQUE NOT NULL,
    parraine_par_id     BIGINT REFERENCES utilisateurs(id),
    deux_fa_active      BOOLEAN DEFAULT FALSE,
    telephone_verifie   BOOLEAN NOT NULL DEFAULT FALSE,
    est_actif           BOOLEAN DEFAULT TRUE,
    derniere_connexion  TIMESTAMPTZ,
    date_inscription    TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_utilisateurs_role ON utilisateurs(role);
CREATE INDEX idx_utilisateurs_telephone ON utilisateurs(telephone);

-- Notifications transactionnelles envoyées de manière asynchrone par RQ.
CREATE TABLE notifications (
    id              BIGSERIAL PRIMARY KEY,
    destinataire_id BIGINT NOT NULL REFERENCES utilisateurs(id),
    canal           canal_notification NOT NULL,
    gabarit         VARCHAR(100) NOT NULL,
    contexte        JSONB NOT NULL DEFAULT '{}'::jsonb,
    statut          statut_notification NOT NULL DEFAULT 'en_attente',
    tentatives      SMALLINT NOT NULL DEFAULT 0,
    cout_fcfa       INTEGER NOT NULL DEFAULT 0,
    fournisseur     VARCHAR(100),
    erreur          TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    envoyee_at      TIMESTAMPTZ
);
CREATE INDEX idx_notif_statut_date ON notifications(statut, created_at);
CREATE INDEX idx_notif_dest_date ON notifications(destinataire_id, created_at);

-- Codes OTP pour la double authentification (2FA)
CREATE TABLE otp_codes (
    id              BIGSERIAL PRIMARY KEY,
    utilisateur_id  BIGINT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
    code            VARCHAR(6) NOT NULL,
    expire_at       TIMESTAMPTZ NOT NULL,
    utilise         BOOLEAN DEFAULT FALSE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_otp_utilisateur ON otp_codes(utilisateur_id, utilise);

-- Extension de profil pour les vendeurs Premium / Pro (1-1 avec utilisateurs)
CREATE TABLE profils_vendeur_pro (
    utilisateur_id      BIGINT PRIMARY KEY REFERENCES utilisateurs(id) ON DELETE CASCADE,
    siret_niu           VARCHAR(50),
    nom_boutique        VARCHAR(150) NOT NULL,
    logo_url            TEXT,
    banniere_url        TEXT,
    description_boutique TEXT,
    nb_ventes_total      INTEGER DEFAULT 0,
    est_certifie         BOOLEAN DEFAULT FALSE,
    date_activation       TIMESTAMPTZ DEFAULT now()
);

-- Extension de profil pour les livreurs (1-1 avec utilisateurs)
CREATE TABLE profils_livreur (
    utilisateur_id       BIGINT PRIMARY KEY REFERENCES utilisateurs(id) ON DELETE CASCADE,
    vehicule_info        VARCHAR(100),
    zone_geographique     VARCHAR(150),
    statut_disponibilite  VARCHAR(20) DEFAULT 'disponible'
        CHECK (statut_disponibilite IN ('disponible', 'en_tournee', 'hors_ligne'))
);


-- =====================================================================
-- 3. CATALOGUE : CATÉGORIES, ANNONCES, IMAGES
-- =====================================================================

CREATE TABLE categories (
    id              BIGSERIAL PRIMARY KEY,
    nom             VARCHAR(100) NOT NULL,
    slug            VARCHAR(120) UNIQUE NOT NULL,
    parent_id       BIGINT REFERENCES categories(id),
    icone_url       TEXT,
    ordre_affichage INTEGER DEFAULT 0
);
CREATE INDEX idx_categories_parent ON categories(parent_id);

CREATE TABLE annonces (
    id                  BIGSERIAL PRIMARY KEY,
    vendeur_id          BIGINT NOT NULL REFERENCES utilisateurs(id),
    categorie_id        BIGINT NOT NULL REFERENCES categories(id),
    titre               VARCHAR(200) NOT NULL,
    description          TEXT NOT NULL,
    prix                NUMERIC(12,2) NOT NULL CHECK (prix >= 0),
    type_vente          type_vente NOT NULL DEFAULT 'fixe',
    etat                etat_produit NOT NULL DEFAULT 'occasion',
    ville               VARCHAR(100) NOT NULL,
    quartier            VARCHAR(100),
    latitude            DECIMAL(9,6),
    longitude           DECIMAL(9,6),
    localisation        GEOGRAPHY(POINT,4326),
    statut              statut_annonce NOT NULL DEFAULT 'en_attente_moderation',
    -- Exemplaires encore achetables ; à 0 l'annonce passe « reservee ».
    quantite_disponible INTEGER NOT NULL DEFAULT 1
                        CONSTRAINT annonces_quantite_disponible_positive
                        CHECK (quantite_disponible >= 0),
    nb_vues             INTEGER DEFAULT 0,
    date_publication    TIMESTAMPTZ,
    date_expiration     TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_annonces_vendeur ON annonces(vendeur_id);
CREATE INDEX idx_annonces_categorie ON annonces(categorie_id);
CREATE INDEX idx_annonces_statut ON annonces(statut);
CREATE INDEX idx_annonces_coordinates ON annonces(latitude, longitude);
CREATE INDEX idx_annonces_titre_trgm ON annonces USING GIN (titre gin_trgm_ops);
CREATE INDEX idx_ann_desc_trgm ON annonces USING GIN (description gin_trgm_ops);
CREATE INDEX idx_ann_statut_pub ON annonces(statut, date_publication DESC);
CREATE INDEX idx_annonces_localisation_gist ON annonces USING GIST (localisation);

CREATE TABLE annonce_images (
    id          BIGSERIAL PRIMARY KEY,
    annonce_id  BIGINT NOT NULL REFERENCES annonces(id) ON DELETE CASCADE,
    url         TEXT NOT NULL,          -- WebP 1600 px max, sans métadonnées (B8)
    url_vignette TEXT,                  -- WebP 400 px ; NULL pour les images d'avant B8
    ordre       SMALLINT DEFAULT 0
);
CREATE INDEX idx_annonce_images_annonce ON annonce_images(annonce_id);

-- Enchères (extension 1-1 optionnelle d'une annonce de type "enchere")
CREATE TABLE encheres (
    id                BIGSERIAL PRIMARY KEY,
    annonce_id        BIGINT NOT NULL UNIQUE REFERENCES annonces(id) ON DELETE CASCADE,
    prix_depart       NUMERIC(12,2) NOT NULL,
    montant_actuel    NUMERIC(12,2) NOT NULL,
    pas_enchere       NUMERIC(12,2) NOT NULL DEFAULT 500,
    date_limite       TIMESTAMPTZ NOT NULL,
    gagnant_id        BIGINT REFERENCES utilisateurs(id),
    est_terminee      BOOLEAN DEFAULT FALSE
);

CREATE TABLE enchere_offres (
    id          BIGSERIAL PRIMARY KEY,
    enchere_id  BIGINT NOT NULL REFERENCES encheres(id) ON DELETE CASCADE,
    utilisateur_id BIGINT NOT NULL REFERENCES utilisateurs(id),
    montant     NUMERIC(12,2) NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_enchere_offres_enchere ON enchere_offres(enchere_id);


-- =====================================================================
-- 4. COMMANDES, PAIEMENTS, LIVRAISONS
-- =====================================================================

CREATE TABLE commandes (
    id                  BIGSERIAL PRIMARY KEY,
    acheteur_id         BIGINT NOT NULL REFERENCES utilisateurs(id),
    annonce_id          BIGINT NOT NULL REFERENCES annonces(id),
    vendeur_id          BIGINT NOT NULL REFERENCES utilisateurs(id),
    quantite            INTEGER NOT NULL DEFAULT 1,
    montant_produit     BIGINT NOT NULL,
    montant_reduction   BIGINT NOT NULL DEFAULT 0,
    frais_livraison     BIGINT NOT NULL DEFAULT 0,
    montant_total       BIGINT NOT NULL,
    -- Part ALIMMA (pourcentage + frais de service) figée à la création (B2).
    commission_alimma   BIGINT NOT NULL DEFAULT 0,
    code_promo_id       BIGINT,
    mode_paiement       mode_paiement NOT NULL,
    statut              statut_commande NOT NULL DEFAULT 'attente_paiement',
    mode_remise         mode_remise NOT NULL,
    ville               VARCHAR(100) NOT NULL,
    quartier            VARCHAR(100) NOT NULL,
    repere              VARCHAR(200) NOT NULL,
    latitude            DECIMAL(9,6),
    longitude           DECIMAL(9,6),
    telephone_contact   VARCHAR(20) NOT NULL,
    code_parrainage_utilise VARCHAR(12),
    -- Code de remise à 4 chiffres : créé à l'acceptation, montré à l'acheteur
    -- seul, demandé au vendeur pour passer « livree », effacé ensuite.
    code_remise         VARCHAR(4),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT commandes_reduction_plafonnee
        CHECK (montant_reduction <= montant_produit),
    CONSTRAINT commandes_total_traceable
        CHECK (montant_total = montant_produit - montant_reduction + frais_livraison),
    CONSTRAINT commandes_commission_plafonnee
        CHECK (commission_alimma <= montant_total)
);
CREATE INDEX idx_commandes_acheteur ON commandes(acheteur_id);
CREATE INDEX idx_commandes_vendeur ON commandes(vendeur_id);
CREATE INDEX idx_commandes_statut ON commandes(statut);

CREATE TABLE historique_statuts_commandes (
    id                  BIGSERIAL PRIMARY KEY,
    commande_id         BIGINT NOT NULL REFERENCES commandes(id) ON DELETE CASCADE,
    ancien_statut       statut_commande NOT NULL,
    nouveau_statut      statut_commande NOT NULL,
    acteur_id           BIGINT REFERENCES utilisateurs(id),
    motif               TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_hist_cmd_date ON historique_statuts_commandes(commande_id, created_at);

CREATE TABLE paiements (
    id                  BIGSERIAL PRIMARY KEY,
    commande_id         BIGINT NOT NULL UNIQUE REFERENCES commandes(id) ON DELETE CASCADE,
    methode             mode_paiement NOT NULL,
    operateur           operateur_mobile_money,
    reference_transaction VARCHAR(100),
    montant             BIGINT NOT NULL,
    statut              statut_paiement NOT NULL DEFAULT 'en_attente',
    -- Passerelle ayant encaissé (notchpay, simulee) et heure limite Mobile Money.
    passerelle          VARCHAR(30),
    expire_at           TIMESTAMPTZ,
    paye_at             TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Chaque lancement (ou relance) d'un paiement Mobile Money par l'acheteur.
-- « reference » est la référence ALIMMA transmise à l'agrégateur.
CREATE TABLE tentatives_paiement (
    id                  BIGSERIAL PRIMARY KEY,
    paiement_id         BIGINT NOT NULL REFERENCES paiements(id) ON DELETE CASCADE,
    reference           VARCHAR(64) NOT NULL UNIQUE,
    reference_externe   VARCHAR(100),
    passerelle          VARCHAR(30) NOT NULL,
    operateur           VARCHAR(10) NOT NULL,
    telephone           VARCHAR(20) NOT NULL,
    montant             BIGINT NOT NULL CHECK (montant >= 0),
    statut              VARCHAR(20) NOT NULL DEFAULT 'en_attente'
                        CONSTRAINT tentatives_statut_valide
                        CHECK (statut IN ('en_attente', 'payee', 'echouee', 'expiree')),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_tentatives_paiement ON tentatives_paiement(paiement_id, created_at);

-- Journal d'audit des webhooks reçus (corps brut conservé, signature vérifiée).
CREATE TABLE evenements_paiement (
    id                  BIGSERIAL PRIMARY KEY,
    fournisseur         VARCHAR(30) NOT NULL,
    reference           VARCHAR(64),
    evenement           VARCHAR(60) NOT NULL,
    payload             TEXT NOT NULL,
    signature_valide    BOOLEAN NOT NULL,
    traite_at           TIMESTAMPTZ,
    resultat            VARCHAR(200),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Idempotence : un événement signé n'est enregistré qu'une fois.
CREATE UNIQUE INDEX evenements_paiement_uniques
    ON evenements_paiement(fournisseur, reference, evenement)
    WHERE signature_valide;

-- Séquestre (B2) : livre de comptes en AJOUT SEUL de l'argent confié à ALIMMA.
-- Types : blocage (reçu de l'acheteur), liberation (commande terminée),
-- commission (part ALIMMA), reversement (versé au vendeur), remboursement
-- (rendu à l'acheteur). Invariant d'une commande close :
--   blocage = remboursement + commission + reversement   (lignes effectuées)
CREATE TABLE mouvements_sequestre (
    id                  BIGSERIAL PRIMARY KEY,
    commande_id         BIGINT NOT NULL REFERENCES commandes(id),
    type                VARCHAR(20) NOT NULL,
    montant             BIGINT NOT NULL CHECK (montant > 0),
    statut              VARCHAR(20) NOT NULL,           -- en_attente | effectue | echoue
    reference           VARCHAR(64) NOT NULL UNIQUE,    -- référence ALIMMA
    reference_externe   VARCHAR(100),                   -- identifiant passerelle
    passerelle          VARCHAR(30),
    tentative_paiement_id BIGINT REFERENCES tentatives_paiement(id),
    operateur           VARCHAR(10),                    -- bénéficiaire figé
    telephone           VARCHAR(20),
    nom_beneficiaire    VARCHAR(120),
    motif               VARCHAR(200),
    tentatives          INTEGER NOT NULL DEFAULT 0 CHECK (tentatives >= 0),
    erreur              VARCHAR(300),
    traite_at           TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_sequestre_commande ON mouvements_sequestre(commande_id, type);
CREATE INDEX idx_sequestre_type_statut ON mouvements_sequestre(type, statut);
-- Un encaissement n'est bloqué qu'une fois et remboursé qu'une fois.
CREATE UNIQUE INDEX sequestre_blocage_unique
    ON mouvements_sequestre(tentative_paiement_id) WHERE type = 'blocage';
CREATE UNIQUE INDEX sequestre_remboursement_unique
    ON mouvements_sequestre(tentative_paiement_id)
    WHERE type = 'remboursement' AND statut <> 'echoue';
-- Une commande n'est libérée, commissionnée et reversée qu'une fois.
CREATE UNIQUE INDEX sequestre_liberation_unique
    ON mouvements_sequestre(commande_id) WHERE type = 'liberation';
CREATE UNIQUE INDEX sequestre_commission_unique
    ON mouvements_sequestre(commande_id) WHERE type = 'commission';
CREATE UNIQUE INDEX sequestre_reversement_unique
    ON mouvements_sequestre(commande_id)
    WHERE type = 'reversement' AND statut <> 'echoue';

-- Ajout seul, garanti par la base : ni suppression, ni réécriture d'une ligne
-- terminée ; sur une ligne en attente, seuls les champs de suivi changent.
CREATE OR REPLACE FUNCTION sequestre_ajout_seul() RETURNS trigger AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'mouvements_sequestre : suppression interdite (registre en ajout seul)';
    END IF;
    IF OLD.statut <> 'en_attente' THEN
        RAISE EXCEPTION 'mouvements_sequestre : une ligne terminée ne se modifie plus';
    END IF;
    IF NEW.commande_id IS DISTINCT FROM OLD.commande_id
        OR NEW.type IS DISTINCT FROM OLD.type
        OR NEW.montant IS DISTINCT FROM OLD.montant
        OR NEW.reference IS DISTINCT FROM OLD.reference
        OR NEW.passerelle IS DISTINCT FROM OLD.passerelle
        OR NEW.tentative_paiement_id IS DISTINCT FROM OLD.tentative_paiement_id
        OR NEW.operateur IS DISTINCT FROM OLD.operateur
        OR NEW.telephone IS DISTINCT FROM OLD.telephone
        OR NEW.nom_beneficiaire IS DISTINCT FROM OLD.nom_beneficiaire
        OR NEW.motif IS DISTINCT FROM OLD.motif
        OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
        RAISE EXCEPTION 'mouvements_sequestre : seuls les champs de suivi sont modifiables';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_sequestre_ajout_seul
    BEFORE UPDATE OR DELETE ON mouvements_sequestre
    FOR EACH ROW EXECUTE FUNCTION sequestre_ajout_seul();

-- Compte Mobile Money qui reçoit les ventes d'un vendeur (modifiable par OTP).
CREATE TABLE comptes_reversement (
    id                  BIGSERIAL PRIMARY KEY,
    utilisateur_id      BIGINT NOT NULL UNIQUE REFERENCES utilisateurs(id) ON DELETE CASCADE,
    operateur           VARCHAR(10) NOT NULL,           -- mtn | orange
    numero              VARCHAR(20) NOT NULL,           -- +2376XXXXXXXX
    nom_titulaire       VARCHAR(120) NOT NULL,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Litiges (B4) : au plus un par commande, ouvert par l'acheteur dans les
-- 72 h après la livraison ; réponse unique du vendeur sous 48 h ; décision
-- d'un modérateur (vendeur | acheteur | partiel) appliquée au séquestre.
CREATE TABLE litiges (
    id                  BIGSERIAL PRIMARY KEY,
    commande_id         BIGINT NOT NULL UNIQUE REFERENCES commandes(id),
    ouvert_par_id       BIGINT NOT NULL REFERENCES utilisateurs(id),
    motif               VARCHAR(20) NOT NULL,       -- non_recu | non_conforme | endommage | autre
    description         TEXT NOT NULL,
    statut              VARCHAR(20) NOT NULL DEFAULT 'ouvert',
        -- ouvert | en_examen | resolu_vendeur | resolu_acheteur | resolu_partiel
    reponse_vendeur     TEXT,
    reponse_at          TIMESTAMPTZ,
    date_limite_reponse TIMESTAMPTZ NOT NULL,
    moderateur_id       BIGINT REFERENCES utilisateurs(id),
    decision_motif      TEXT,
    montant_rembourse   BIGINT CHECK (montant_rembourse >= 0),   -- FCFA
    resolu_at           TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_litiges_file ON litiges(statut, created_at);

-- Photos du dossier (WebP, 5 par personne, 5 Mo maximum à l'envoi).
CREATE TABLE pieces_litiges (
    id                  BIGSERIAL PRIMARY KEY,
    litige_id           BIGINT NOT NULL REFERENCES litiges(id) ON DELETE CASCADE,
    auteur_id           BIGINT NOT NULL REFERENCES utilisateurs(id),
    url                 TEXT NOT NULL,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE livraisons (
    id                  BIGSERIAL PRIMARY KEY,
    commande_id         BIGINT NOT NULL UNIQUE REFERENCES commandes(id) ON DELETE CASCADE,
    livreur_id          BIGINT REFERENCES utilisateurs(id),
    statut              statut_livraison NOT NULL DEFAULT 'preparee',
    qr_code             VARCHAR(64) UNIQUE,
    date_prise_en_charge TIMESTAMPTZ,
    date_livraison      TIMESTAMPTZ,
    paiement_cod_confirme BOOLEAN DEFAULT FALSE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_livraisons_livreur ON livraisons(livreur_id);
CREATE INDEX idx_livraisons_statut ON livraisons(statut);


-- =====================================================================
-- 5. RÉPUTATION, ENGAGEMENT COMMUNAUTAIRE
-- =====================================================================

CREATE TABLE avis (
    id              BIGSERIAL PRIMARY KEY,
    commande_id     BIGINT NOT NULL REFERENCES commandes(id),
    auteur_id       BIGINT NOT NULL REFERENCES utilisateurs(id),
    vendeur_id      BIGINT NOT NULL REFERENCES utilisateurs(id),
    note            SMALLINT NOT NULL CHECK (note BETWEEN 1 AND 5),
    commentaire     VARCHAR(500),
    masque          BOOLEAN NOT NULL DEFAULT FALSE,   -- masqué par la modération (B5)
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (commande_id, auteur_id)
);
-- Avis possible seulement sur une commande « terminee », par son acheteur.
-- utilisateurs.note_moyenne / nb_avis sont recalculés (avis non masqués) à
-- chaque avis ou masquage, sous verrou du compte vendeur.
CREATE INDEX idx_avis_vendeur ON avis(vendeur_id, created_at DESC);

CREATE TABLE follows (
    id              BIGSERIAL PRIMARY KEY,
    suiveur_id      BIGINT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
    vendeur_id      BIGINT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT follow_unique UNIQUE (suiveur_id, vendeur_id)
);
CREATE INDEX idx_follows_vendeur ON follows(vendeur_id);

CREATE TABLE favoris (
    id              BIGSERIAL PRIMARY KEY,
    utilisateur_id  BIGINT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
    annonce_id      BIGINT NOT NULL REFERENCES annonces(id) ON DELETE CASCADE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT favori_unique UNIQUE (utilisateur_id, annonce_id)
);
CREATE INDEX idx_favoris_utilisateur ON favoris(utilisateur_id, created_at DESC);

CREATE TABLE commentaires (
    id              BIGSERIAL PRIMARY KEY,
    annonce_id      BIGINT NOT NULL REFERENCES annonces(id) ON DELETE CASCADE,
    utilisateur_id  BIGINT NOT NULL REFERENCES utilisateurs(id),
    contenu         TEXT NOT NULL,
    reponse_vendeur TEXT,
    statut          statut_commentaire NOT NULL DEFAULT 'visible',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_commentaires_annonce ON commentaires(annonce_id);

CREATE TABLE messages (
    id              BIGSERIAL PRIMARY KEY,
    expediteur_id   BIGINT NOT NULL REFERENCES utilisateurs(id),
    destinataire_id BIGINT NOT NULL REFERENCES utilisateurs(id),
    annonce_id      BIGINT REFERENCES annonces(id),
    contenu         TEXT,
    piece_jointe_url TEXT,
    lu              BOOLEAN DEFAULT FALSE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_messages_conversation ON messages(expediteur_id, destinataire_id);

CREATE TABLE badges (
    id              BIGSERIAL PRIMARY KEY,
    nom             VARCHAR(100) NOT NULL,
    description_condition TEXT,
    icone_url       TEXT
);

CREATE TABLE utilisateur_badges (
    utilisateur_id  BIGINT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
    badge_id        BIGINT NOT NULL REFERENCES badges(id) ON DELETE CASCADE,
    obtenu_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (utilisateur_id, badge_id)
);

CREATE TABLE parrainages (
    id                      BIGSERIAL PRIMARY KEY,
    parrain_id              BIGINT NOT NULL REFERENCES utilisateurs(id),
    filleul_id              BIGINT NOT NULL UNIQUE REFERENCES utilisateurs(id),
    recompense_utilisee     BOOLEAN DEFAULT FALSE,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE alertes_recherche (
    id              BIGSERIAL PRIMARY KEY,
    utilisateur_id  BIGINT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
    mots_cles       VARCHAR(200),
    categorie_id    BIGINT REFERENCES categories(id),
    ville           VARCHAR(100),
    prix_max        NUMERIC(12,2),
    est_actif       BOOLEAN DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_alertes_utilisateur ON alertes_recherche(utilisateur_id);

CREATE TABLE newsletters (
    id          BIGSERIAL PRIMARY KEY,
    sujet       VARCHAR(200) NOT NULL,
    contenu     TEXT NOT NULL,
    envoye_at   TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE newsletter_abonnements (
    utilisateur_id  BIGINT PRIMARY KEY REFERENCES utilisateurs(id) ON DELETE CASCADE,
    abonne          BOOLEAN DEFAULT TRUE,
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);


-- =====================================================================
-- 6. STATISTIQUES VENDEUR (matérialisées, recalculées périodiquement)
-- =====================================================================

CREATE TABLE statistiques_vendeur (
    vendeur_id      BIGINT PRIMARY KEY REFERENCES utilisateurs(id) ON DELETE CASCADE,
    nb_vues_total   INTEGER DEFAULT 0,
    nb_ventes_mois  INTEGER DEFAULT 0,
    ca_mois         NUMERIC(14,2) DEFAULT 0,
    taux_conversion NUMERIC(5,2) DEFAULT 0,
    derniere_maj    TIMESTAMPTZ NOT NULL DEFAULT now()
);


-- =====================================================================
-- 7. PROMOTIONS
-- =====================================================================

CREATE TABLE codes_promo (
    id              BIGSERIAL PRIMARY KEY,
    code            VARCHAR(30) UNIQUE NOT NULL,
    type            type_promo NOT NULL,
    vendeur_id      BIGINT REFERENCES utilisateurs(id),   -- NULL si promo globale (admin)
    reduction_pct   NUMERIC(5,2),
    reduction_montant BIGINT,
    date_debut      TIMESTAMPTZ NOT NULL,
    date_fin        TIMESTAMPTZ NOT NULL,
    usage_max       INTEGER,
    usage_actuel    INTEGER DEFAULT 0,
    est_actif       BOOLEAN DEFAULT TRUE
);
CREATE INDEX idx_codes_promo_vendeur ON codes_promo(vendeur_id);
ALTER TABLE commandes
    ADD CONSTRAINT commandes_code_promo_id_fk
    FOREIGN KEY (code_promo_id) REFERENCES codes_promo(id) ON DELETE SET NULL;


-- =====================================================================
-- 8. MODÉRATION & ADMINISTRATION
-- =====================================================================

CREATE TABLE signalements (
    id              BIGSERIAL PRIMARY KEY,
    type            type_signalement NOT NULL,
    cible_id        BIGINT NOT NULL,          -- id de l'annonce / utilisateur / commentaire visé
    signale_par_id  BIGINT NOT NULL REFERENCES utilisateurs(id),
    motif           VARCHAR(150) NOT NULL,
    description     TEXT,
    statut          statut_signalement NOT NULL DEFAULT 'ouvert',
    traite_par_id   BIGINT REFERENCES utilisateurs(id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    traite_at       TIMESTAMPTZ
);
CREATE INDEX idx_signalements_statut ON signalements(statut);
-- Un seul signalement ouvert par personne et par cible (B5).
CREATE UNIQUE INDEX signalement_ouvert_unique ON signalements(signale_par_id, type, cible_id)
    WHERE statut IN ('ouvert', 'en_cours');

CREATE TABLE journal_moderation (
    id              BIGSERIAL PRIMARY KEY,
    moderateur_id   BIGINT NOT NULL REFERENCES utilisateurs(id),
    action          VARCHAR(100) NOT NULL,     -- ex: 'annonce_rejetee', 'commentaire_masque'
    cible_type      VARCHAR(50) NOT NULL,
    cible_id        BIGINT NOT NULL,
    details         TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE parametres_site (
    cle             VARCHAR(100) PRIMARY KEY,
    valeur          TEXT NOT NULL,
    description     TEXT,
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Exemples : 'frais_livraison_defaut', 'cgu_url', 'mentions_legales_url'

-- =====================================================================
-- FIN DU SCRIPT
-- =====================================================================
