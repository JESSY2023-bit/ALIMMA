# ALIMMA — Guide du backend

> Document de référence pour comprendre, lancer et faire évoluer le backend
> Django d'ALIMMA. **Il est mis à jour à chaque modification du backend** :
> une PR qui change un comportement décrit ici doit aussi modifier ce fichier.
>
> Dernière mise à jour : 09/12/2026 — séquestre et reversement vendeur (B2).

## Sommaire

1. [Vue d'ensemble](#1-vue-densemble)
2. [Démarrer en local](#2-démarrer-en-local)
3. [Organisation du code](#3-organisation-du-code)
4. [Les applications métier](#4-les-applications-métier)
5. [Flux métier principaux](#5-flux-métier-principaux)
6. [Sécurité](#6-sécurité)
7. [Conventions de code](#7-conventions-de-code)
8. [Tests et qualité](#8-tests-et-qualité)
9. [Contribuer : règles pour toute personne qui touche au backend](#9-contribuer--règles-pour-toute-personne-qui-touche-au-backend)
10. [Recettes pas à pas](#10-recettes-pas-à-pas)
11. [Documents liés](#11-documents-liés)
12. [Journal des évolutions](#12-journal-des-évolutions)

---

## 1. Vue d'ensemble

ALIMMA est une marketplace C2C camerounaise dont la promesse est **« acheter en
confiance »** : paiement protégé, litige arbitré, vendeur vérifié.

| Élément | Choix |
|---|---|
| Langage | Python 3.12 |
| Framework | Django 5.1 + Django REST Framework 3.15 |
| Authentification | JWT (simplejwt) : access 30 min, refresh 7 jours avec rotation |
| Base de données | PostgreSQL 16 + PostGIS (carte) + pg_trgm (recherche floue) |
| Cache, quotas, panier | Redis |
| Tâches de fond | RQ (django-rq) + rq-scheduler, sur le même Redis (base 2) |
| Documentation API | drf-spectacular → `/v1/docs/` (Swagger) et `/v1/redoc/` |
| Médias | Disque local en dev, Cloudflare R2 / S3 en production |
| Paiement | Notch Pay (MTN MoMo, Orange Money), passerelle simulée en dev |
| Hébergement | Render (API + workers), Neon (PostgreSQL), Vercel (frontend) |

Toutes les routes de l'API sont sous **`/v1/`**. Les montants sont des
**entiers en FCFA** (pas de centimes). Le fuseau est **Africa/Douala**.

## 2. Démarrer en local

### Avec Docker (recommandé)

```bash
cp infra/.env.example infra/.env
cp backend/.env.example backend/.env      # puis adaptez les valeurs
docker compose --env-file infra/.env -f infra/docker-compose.yml up -d --build
docker compose --env-file infra/.env -f infra/docker-compose.yml exec backend python manage.py migrate
```

Services démarrés : `postgres` (PostGIS, port hôte 5433), `redis`, `backend`
(port 8000), `worker` (tâches RQ), `scheduler` (tâches planifiées), `frontend`.

- API : http://localhost:8000/v1/
- Swagger : http://localhost:8000/v1/docs/
- Admin Django : http://localhost:8000/admin/

Créer le premier administrateur : voir `DEPLOIEMENT.md`, section « Créer le
premier administrateur ».

**Données de démonstration** (présentation, tests manuels du front) :

```bash
docker compose --env-file infra/.env -f infra/docker-compose.yml exec backend python manage.py peupler_demo
```

La commande crée un administrateur, un modérateur, 3 vendeurs, 3 acheteurs,
une quinzaine d'annonces avec photos et des commandes à chaque étape (en
attente, acceptée, livrée, terminées avec avis, annulée, en litige), en passant
par les vrais services. Elle affiche les téléphones et le mot de passe commun
(aléatoire, ou `--mot-de-passe` pour le choisir). Elle refuse de tourner si la
passerelle simulée n'est pas active (donc jamais en production) et ne fait rien
si la démo existe déjà. Pour repartir de zéro : `docker compose ... down -v`.

### Lancer les tests comme la CI

```bash
cd backend
flake8
python manage.py makemigrations --check --dry-run
pytest --cov=apps --cov-fail-under=70
```

Les tests ont besoin d'un PostgreSQL **avec PostGIS** et d'un Redis (variables
`POSTGRES_*` et `REDIS_URL`). Le plus simple est d'utiliser les services du
`docker-compose`.

## 3. Organisation du code

```
backend/
├── config/                  # Configuration transverse du projet
│   ├── settings/            # base.py (commun), dev.py, prod.py
│   ├── urls.py              # /admin, /v1/schema, /v1/docs, /v1/redoc, /v1/
│   ├── api_urls.py          # Inclusion des routes de chaque app sous /v1/
│   ├── exceptions.py        # Format d'erreur public {code, message}
│   ├── throttling.py        # Quotas par IP réelle ou par utilisateur
│   ├── network.py           # ip_client() : IP réelle derrière le proxy Render
│   ├── middleware.py        # X-Request-ID ajouté à chaque requête et log
│   ├── media.py             # Images : 1600 px, vignette 400 px, WebP, sans EXIF/GPS
│   └── money.py             # fcfa() : arrondi des montants à l'entier inférieur
├── apps/
│   ├── accounts/            # Comptes, JWT, OTP SMS, profils, rôles
│   ├── catalogue/           # Catégories, annonces, images, recherche, carte
│   ├── commandes/           # Panier (gelé), commandes, cycle d'états, livraison
│   ├── paiements/           # Paiement Mobile Money : passerelles, webhooks
│   ├── litiges/             # Litiges : ouverture, réponse, arbitrage
│   ├── avis/                # Avis des acheteurs, note moyenne des vendeurs
│   ├── moderation/          # Modération des annonces, signalements
│   ├── administration/      # Gestion des utilisateurs, catégories, outils
│   └── notifications/       # SMS / e-mails asynchrones (RQ)
├── tests_integration/       # Parcours complets par l'API (pytest -m integration)
├── requirements/            # base.txt, dev.txt, prod.txt
└── conftest.py              # Fixtures pytest communes (vidage du cache)
docs/
├── BACKEND.md               # Ce guide
├── schema.sql               # Schéma SQL de référence (à jour à chaque migration)
├── openapi.yaml             # Contrat d'API de référence
├── AUTHENTIFICATION.md      # JWT, OTP, mot de passe oublié
├── DEPLOIEMENT.md           # Variables, Docker, Render, Neon, R2, Notch Pay
├── CI_CD_SETUP.md           # GitHub Actions, hooks Render / Vercel
└── PERFORMANCE_RECHERCHE.md # Index et performances de la recherche
```

Dans chaque app, on retrouve la même répartition :

| Fichier | Rôle |
|---|---|
| `models.py` | Tables. Les noms SQL (`db_table`) suivent `docs/schema.sql`. |
| `serializers.py` | Validation des entrées et format des réponses JSON. |
| `views.py` | Vues **minces** : permissions, validation, appel au service, réponse. |
| `services*.py` / `etats.py` | **Logique métier**, transactions et verrous. |
| `permissions.py` | Permissions DRF propres au domaine. |
| `urls.py` | Routes de l'app (montées sous `/v1/`). |
| `tests/` | Un fichier pytest par fonctionnalité. |
| `management/commands/` | Commandes `python manage.py …` (tâches, migrations de données). |

## 4. Les applications métier

### accounts — comptes et authentification

- Modèle `Utilisateur` (table `utilisateurs`), identifié par son **téléphone
  +237**. Rôles : `utilisateur`, `vendeur_pro`, `livreur`, `moderateur`,
  `administrateur`.
- Routes : `auth/inscription`, `auth/login`, `auth/refresh`, `auth/logout`,
  `auth/verify-otp`, `auth/renvoyer-otp`, `auth/mot-de-passe-oublie[/verifier|/reinitialiser]`,
  `utilisateurs/moi`, `utilisateurs/moi/mot-de-passe`, `utilisateurs/{id}`.
- **OTP** : code à 6 chiffres, stocké haché dans Redis, 3 essais, envoyé par
  SMS via `notifications`. Tant que le numéro n'est pas vérifié, l'utilisateur
  ne peut ni publier ni acheter (permission `TelephoneVerifie`,
  code `PHONE_NOT_VERIFIED`).
- Détails : `docs/AUTHENTIFICATION.md`.
- **Profil public et suivi** : `GET utilisateurs/{id}` (public, seulement pour
  un compte qui a au moins une annonce) donne `nb_annonces_actives`,
  `nb_abonnes` et `est_suivi` (null sans jeton). `POST/DELETE
  follows/{vendeur_id}` (`abonnements.py`, table `follows`) sont idempotents.
  Les annonces d'un vendeur : `GET annonces?vendeur_id=`.

### catalogue — annonces

- `Categorie` (arborescence parent/enfant), `Annonce`, `AnnonceImage` (1 à 8).
- **Statuts d'une annonce** : `en_attente_moderation` → `active` (après
  validation) ; `en_pause` (retirée par le vendeur) ; `reservee` (plus aucun
  exemplaire disponible, commandes en cours) ; `vendue` ; `rejetee` ; `expiree`
  (suppression logique).
- **Stock** : `quantite_disponible` (défaut 1). Voir le flux 5.1.
- Une modification du titre, de la description, du prix ou des images d'une
  annonce active la renvoie en modération. Modifier le stock ne la renvoie pas.
- Le catalogue public ne montre que les annonces `active`. La recherche utilise
  pg_trgm, la carte utilise PostGIS (`annonces/carte`, rayon ≤ 100 km).
- **Catégories publiques et contact** (`contact.py`) : `GET categories`
  (public) ; `GET annonces/{id}/contact` renvoie le téléphone du vendeur et un
  lien WhatsApp prérempli, seulement pour un compte au téléphone vérifié et une
  annonce active, limité à 30 demandes par jour (quota `contact`) pour empêcher
  la collecte des numéros. Le numéro n'apparaît jamais dans les annonces.
- **Favoris** (`favoris.py`) : `GET/POST favoris`, `DELETE favoris/{annonce_id}`.
  Ajout et retrait idempotents (204) ; seule une annonce `active` peut être
  ajoutée ; une annonce qui n'est plus en vente disparaît de la liste.

### commandes — achat direct

- **Qui peut acheter** : tout compte au téléphone vérifié, **sauf** les rôles
  `moderateur` et `administrateur` (403 `STAFF_CANNOT_ORDER`) : ils arbitrent
  les litiges et voient toutes les commandes, ils ne doivent pas être juge et partie.
- **Achat direct** : 1 commande = 1 annonce = 1 vendeur = 1 exemplaire. Le
  panier Redis existe encore mais est **gelé** (hors MVP).
- `Commande`, `HistoriqueStatutCommande` (trace immuable), `Paiement` (un par
  commande), `Livraison`, `CodePromo`, `ParametreSite`.
- **Machine d'états** dans `apps/commandes/etats.py` : la table
  `TRANSITIONS_AUTORISEES` liste qui (acheteur, vendeur, livreur, modérateur,
  système) peut faire passer une commande d'un statut à un autre. **Toute**
  modification de statut passe par `transitionner()` : verrou SQL, contrôle,
  historique, effets sur l'annonce, notifications.
- Échéances (`traiter_echeances_commandes`, toutes les 5 min) : commande non
  payée après `PAIEMENT_EXPIRATION_MINUTES` (15 min par défaut) → annulée ;
  vendeur muet après 24 h → annulée ; livrée depuis
  `SEQUESTRE_DELAI_CONFIRMATION_HEURES` (72 h) sans litige → terminée.
- `commission_alimma` : part ALIMMA calculée et **figée** à la création de la
  commande (`commandes/services.py`, `commission_alimma()`).

### paiements — Mobile Money

- `TentativePaiement` : chaque lancement (ou relance) d'un paiement, avec sa
  propre référence `ALM-<commande>-<aléa>`.
- `EvenementPaiement` : journal d'audit de **tous** les webhooks reçus, y
  compris ceux dont la signature est fausse.
- `passerelles/` : interface commune (`base.py`), `simulee.py` (dev et tests,
  aucun réseau) et `notchpay.py` (production). Voir le flux 5.2.
- `MouvementSequestre` : livre de comptes **en ajout seul** de l'argent confié
  à ALIMMA (blocage, libération, commission, reversement, remboursement).
  Toute la logique est dans `sequestre.py`. Voir le flux 5.4.
- `CompteReversement` : compte Mobile Money du vendeur, modifiable seulement
  avec un code SMS.
- Commandes : `verifier_sequestre` (contrôle de l'invariant, lecture seule) et
  `cloturer_mouvement` (clôture manuelle d'un envoi à l'issue incertaine).

### litiges — contestation d'une livraison

- `Litige` (un par commande) et `PieceLitige` (photos, 5 par personne).
- Toute la logique est dans `services.py` : `ouvrir_litige`, `repondre`,
  `trancher`. Voir le flux 5.5.
- Routes : `commandes/{id}/litige` (acheteur), `litiges`, `litiges/{id}`,
  `litiges/{id}/reponse` (vendeur), `moderation/litiges` et
  `moderation/litiges/{id}/decision` (modération).

### avis — réputation des vendeurs

- `Avis` : note 1-5 et commentaire (500 caractères), un par commande, laissé
  par l'acheteur seulement quand la commande est `terminee`.
- `services.recalculer_note` met à jour `utilisateurs.note_moyenne` et
  `nb_avis` (avis non masqués) sous verrou du compte vendeur.
- Routes : `POST avis`, `GET utilisateurs/{id}/avis` (public, paginé). Le nom
  de l'auteur est réduit au prénom + initiale.

### moderation — validation des annonces et signalements

- File `moderation/annonces` et décision `moderation/annonces/{id}/decision`
  (valider / rejeter avec motif), tracées dans le journal de modération. Le
  vendeur est notifié.
- `Signalement` (annonce, compte ou avis) : `POST signalements` (quota
  `signalement`, un seul ouvert par personne et par cible). Règles dans
  `signalements.py`.
- Décision `moderation/signalements/{id}/traiter` : `masquer` (annonce →
  `rejetee`, avis → masqué et note recalculée), `suspendre` (compte bloqué et
  sessions coupées ; jamais un compte de gestion), `classer`. La décision
  clôt tous les signalements ouverts sur la même cible.

### administration — outils administrateur

- Gestion des utilisateurs (`admin/utilisateurs`, changement de rôle,
  suspension) et des catégories (`admin/categories`).
- **Pilotage** (`pilotage.py`) : `admin/statistiques?du=&au=` (indicateurs
  agrégés en SQL, cache 60 s : commandes par statut, volume payé, commissions,
  reversements, remboursements, taux de litiges, files ouvertes) ;
  `admin/parametres` (lecture, `PATCH` limité à une liste blanche de clés
  typées, tout ou rien, chaque changement tracé `parametre_modifie`) ;
  `admin/journal` et `admin/moderateurs/{id}/journal` (paginés, filtres
  `action`, `du`, `au`). `serie_commandes` donne les commandes par jour
  pour la courbe du tableau de bord. Les montants reversés et remboursés ne comptent que
  les opérations confirmées ; `*_en_attente_fcfa` montre celles qui attendent
  le worker et la tâche de suivi (sans eux, elles restent en attente).
- **Codes promo globaux** (`promotions.py`) : `GET/POST admin/promotions`,
  `POST admin/promotions/{id}/terminer`, `DELETE admin/promotions/{id}`
  (refusé `PROMO_USED` si le code a servi : on le termine). Tout est tracé.
- Commandes : `creer_administrateur`, `compare_openapi` (écarts entre le code
  et `docs/openapi.yaml`), `peupler_demo` (données de démonstration).

### notifications — SMS et e-mails

- `notifier(utilisateur, gabarit, contexte, canaux)` crée des `Notification` et
  met l'envoi en file RQ (3 tentatives, coût enregistré).
- **Donnée secrète** (code OTP…) : la passer dans `contexte_secret=`, jamais
  dans `contexte`. Elle reste dans Redis le temps de l'envoi puis est
  effacée ; la base ne garde que `champs_secrets: [...]` pour l'audit.
- Fournisseur SMS `console` en dev (rien n'est envoyé), `http` en production.
- Gabarits courts FR / EN selon la langue de l'utilisateur.

## 5. Flux métier principaux

### 5.1 Acheter une annonce (stock)

1. L'acheteur crée une commande (`POST /v1/commandes`).
2. `creer_commande()` verrouille l'annonce (`select_for_update`), vérifie
   qu'elle est `active` avec au moins un exemplaire, retire 1 au stock. Au
   dernier exemplaire, l'annonce passe `reservee` et quitte le catalogue.
3. Annulation ou remboursement → l'exemplaire revient au stock ; une annonce
   `reservee` redevient `active`.
4. Commande terminée → l'annonce devient `vendue` **seulement** si le stock est
   à 0 et qu'aucune autre commande n'est en cours.
5. Le vendeur peut réapprovisionner (`PATCH /v1/annonces/{id}` avec
   `quantite_disponible`, 1 à 9999) : une annonce `reservee` redevient `active`.

### 5.2 Payer par Mobile Money

```
Acheteur          API ALIMMA                     Notch Pay            Téléphone
   │ POST /commandes (mobile_money)                  │                    │
   │──────────────────▶ commande « attente_paiement »│                    │
   │                   Paiement.expire_at = +15 min  │                    │
   │ POST /commandes/{id}/paiement {tel, opérateur}  │                    │
   │──────────────────▶ TentativePaiement créée      │                    │
   │                   ─ POST /payments ────────────▶│                    │
   │                   ─ POST /payments/{ref} ──────▶│── invite USSD ────▶│
   │◀── 202 {statut: en_attente, reference}          │                    │
   │ GET /commandes/{id}/paiement (toutes les 5 s)   │      code secret ◀─│
   │                   ◀── webhook signé ────────────│                    │
   │                   vérifie la signature HMAC     │                    │
   │                   ─ GET /payments/{ref} ───────▶│  (source de vérité)│
   │                   montant + devise identiques ? │                    │
   │                   → Paiement « paye »           │                    │
   │                   → commande « attente_vendeur » + SMS vendeur        │
```

Règles à retenir :

- **Le webhook n'est qu'un signal.** L'état réel est toujours relu auprès de la
  passerelle, et le montant comme la devise (`XAF`) doivent correspondre.
- **Idempotence** : un même webhook reçu deux fois n'a d'effet qu'une fois
  (contrainte unique sur `fournisseur, reference, evenement`).
- **Échec d'une tentative** : la commande reste en attente, l'acheteur peut
  relancer (nouvelle référence) jusqu'à `expire_at`.
- **Anomalies** (montant incohérent, double encaissement, paiement après
  annulation) : rien n'est confirmé, une erreur est journalisée (Sentry) et
  l'argent reçu est remboursé automatiquement par le séquestre.
- **Webhook perdu** : le `GET` de suivi relit la passerelle au plus toutes les
  15 s.
- En local, la passerelle simulée et `POST /v1/dev/paiements/{ref}/simuler`
  remplacent Notch Pay (voir `DEPLOIEMENT.md`).

### 5.3 Cycle de vie d'une commande

```
attente_paiement ──(paiement confirmé)──▶ attente_vendeur ──(vendeur)──▶ acceptee
       │                                     │                         │   │
   (échéance)                     (refus, annulation, 24 h)   (expédition) (remise)
       ▼                                     ▼                         ▼   ▼
    annulee ◀────────────────────────────────┘                   expediee → livree
                                                                            │
                                     terminee ◀──(confirmation ou 72 h)─────┤
                                                                            │
                                     litige ──(modérateur)──▶ terminee / remboursee
```

La table exacte (qui a le droit de faire quoi) est dans `etats.py`.

**Remise avec code** : à l'acceptation, un code à 4 chiffres est créé
(`commandes.code_remise`). Seul l'acheteur le voit dans l'API. À la remise de
l'article, il le donne au vendeur, qui appelle `POST commandes/{id}/remettre` ;
le bon code fait passer la commande `livree`. Après 5 codes faux, la remise est
bloquée une heure (le code n'a que 10 000 valeurs).

### 5.4 Séquestre : de l'argent de l'acheteur au vendeur

```
paiement confirmé ──▶ BLOCAGE (15 000)
                          │
     ┌────────────────────┼──────────────────────────────┐
 annulee / remboursee   litige                        terminee
     │                (rien ne bouge)          (acheteur ou 72 h ou modérateur)
     ▼                                                   ▼
REMBOURSEMENT (15 000)                      LIBERATION (15 000)
 → acheteur                                  ├─ COMMISSION (750, part ALIMMA)
                                             └─ REVERSEMENT (14 250) → vendeur
```

- Le séquestre réagit dans `transitionner()` (même transaction que le
  changement de statut) : `terminee` libère, `annulee`/`remboursee`
  rembourse. Un litige gèle l'argent : rien n'est libéré avant la décision.
- **Registre en ajout seul** : on n'efface ni ne réécrit jamais une ligne ;
  seul le suivi d'une opération en attente (statut, référence externe)
  évolue. Protégé dans `save()` **et** par un trigger PostgreSQL.
- **Jamais deux reversements** : chaque ligne n'est envoyée qu'une fois
  (compteur `tentatives` posé sous verrou avant l'appel réseau) ; réessayer,
  c'est créer une nouvelle ligne ; la base refuse deux reversements actifs
  pour une même commande.
- **Échec certain** (refus de la passerelle) : nouvel essai au passage
  suivant de `suivre_sequestre` (toutes les 10 min), alerte admin après
  `SEQUESTRE_MAX_ECHECS` échecs.
- **Issue incertaine** (coupure pendant l'envoi) : aucun renvoi automatique,
  alerte admin, clôture manuelle après vérification chez Notch Pay.
- **Compte du vendeur** : sans compte, l'argent attend (SMS d'invitation).
  Après un changement de compte (code SMS obligatoire + SMS d'alerte), les
  versements attendent `REVERSEMENT_DELAI_CHANGEMENT_COMPTE_HEURES` (24 h).
- **Commission** : pourcentage du prix après réduction (hors livraison) +
  frais de service fixes, figée à la commande. Paramètres dans
  `parametres_site` (`commission_pourcentage`, `frais_service_fcfa`).
- **Invariant**, contrôlé par `python manage.py verifier_sequestre` :
  pour une commande close, encaissé = remboursé + commission + reversé.
- Les commandes en paiement à la livraison ne passent pas par le séquestre :
  ALIMMA n'a rien encaissé.

### 5.5 Litige : de la contestation à la décision

```
livree ──(acheteur, < 72 h)──▶ litige  [litige « ouvert », argent gelé]
                                  │
                   (vendeur répond une fois, < 48 h)  → « en_examen »
                                  │
                      modérateur : POST .../decision
          ┌───────────────────────┼──────────────────────────┐
       vendeur                 partiel                    acheteur
  terminee, tout libéré   X rendu à l'acheteur,     remboursee, tout rendu
                          puis terminee : le reste
                          libéré pour le vendeur
```

- **Seule l'app `litiges` fait entrer une commande en litige ou l'en fait
  sortir** (`transitionner(..., via_litige=True)`). Ainsi la route
  `confirmer-reception` ne peut pas libérer l'argent d'une commande en litige.
- La fenêtre d'ouverture est la même que la fin automatique
  (`SEQUESTRE_DELAI_CONFIRMATION_HEURES`) ; les deux se font sous verrou de la
  commande, donc jamais en même temps.
- **Remboursement partiel** : `sequestre.rembourser_partiellement` crée le
  remboursement **avant** la fin de commande ; la libération qui suit ne
  prend que ce qui reste bloqué. Le montant doit être strictement inférieur
  au montant payé (sinon, trancher pour l'acheteur).
- Chaque décision est tracée dans `journal_moderation`
  (`litige_tranche_vendeur|acheteur|partiel`) et notifiée aux deux parties.
- Un modérateur qui est acheteur ou vendeur de la commande ne peut pas trancher.
- Paiement à la livraison : rien n'est au séquestre ; trancher pour
  l'acheteur change le statut sans remboursement, et « partiel » est refusé.

## 6. Sécurité

Ce qui est en place, et ce qu'il ne faut pas casser :

| Sujet | Mesure |
|---|---|
| Accès | JWT obligatoire par défaut ; une route publique déclare `AllowAny` **explicitement** dans le code. |
| Données d'autrui | Une ressource non visible renvoie **404** (et non 403), pour ne pas révéler son existence. |
| Concurrence | Tout changement d'un état partagé (stock, statut, paiement) se fait dans `transaction.atomic()` avec `select_for_update()`. |
| Mots de passe | bcrypt ; OTP hachés dans Redis et jamais écrits en base (contexte secret des notifications) ; refresh tokens blacklistés à la déconnexion et à la réinitialisation. |
| Abus | Quotas DRF par IP réelle (`NUM_PROXIES`) ou par compte : inscription, login, OTP, publication, paiement, signalement. |
| Webhooks | Signature HMAC vérifiée en temps constant, état relu auprès de la passerelle, journal d'audit. |
| Argent | Registre du séquestre en ajout seul (trigger SQL), un seul envoi par ligne, contraintes uniques contre les doubles reversements, invariant vérifiable en production. |
| Compte de reversement | Code SMS obligatoire (point d'entrée `verifier_second_facteur`, prêt pour US-107), SMS d'alerte, délai de 24 h avant versement, numéro toujours masqué dans l'API. |
| Rôles | Les comptes `moderateur` et `administrateur` ne peuvent pas acheter (ils arbitrent les litiges) ; un modérateur ne tranche jamais un litige où il est partie. |
| Images | `config/media.py` : 40 mégapixels maximum (bombes de décompression), orientation corrigée, réduction à 1600 px (800 px pour les profils, vignette 400 px pour les annonces), WebP qualité 80 **sans aucune métadonnée** (GPS, modèle d'appareil, XMP, ICC). Traité pendant la requête pour que l'original ne soit jamais stocké. |
| Litiges | Entrée et sortie du statut `litige` réservées à l'app `litiges` ; photos du dossier réencodées en WebP (métadonnées retirées) ; dossier invisible (404) pour les tiers. |
| Secrets | Jamais dans le dépôt : uniquement `backend/.env` (ignoré par Git) ou les variables Render. |
| Production | `DEBUG=False`, HTTPS forcé, HSTS, cookies sécurisés, passerelle simulée interdite, `DJANGO_SECRET_KEY` d'au moins 32 caractères (démarrage refusé sinon), admin Django sur un chemin configurable (`ADMIN_URL`). |
| Réponses publiques | Volumes bornés : pagination du catalogue, carte plafonnée à 200 annonces. |
| Logs | JSON avec `request_id`. Jamais de mot de passe, d'OTP, de clé d'API, ni de numéro complet. |
| Erreurs | Format public `{code, message}` ; aucun détail technique (trace, réponse fournisseur) renvoyé au client. |

## 7. Conventions de code

- **Langue** : code métier, docstrings, commentaires et messages en **français**.
- **Commentaires** : simples et utiles. Ils expliquent **pourquoi** on fait les
  choses (règle métier, risque évité), pas ce que la ligne dit déjà. Chaque
  module, classe et fonction a une docstring d'une phrase au minimum.
- **Vues minces, services épais** : la logique métier vit dans `services*.py`
  (ou `etats.py`), jamais dans les vues ni les serializers.
- **Schéma SQL** : `docs/schema.sql` est la référence. Une nouvelle table, une
  nouvelle colonne ou une nouvelle valeur d'enum = une migration Django **et**
  la mise à jour de `schema.sql`, dans le même commit. Les enums PostgreSQL
  natifs sont déclarés via des champs dédiés (`StatutCommandeField`, etc.).
- **Contrat d'API** : toute route ajoutée ou modifiée est décrite dans
  `docs/openapi.yaml`.
- **Erreurs métier** : `APIException` avec un `status_code` et un `default_code`
  explicite (ex. `PAYMENT_EXPIRED`, `INVALID_TRANSITION`). Les erreurs de
  validation deviennent automatiquement `422 VALIDATION_ERROR`.
- **Montants** : entiers FCFA ; utiliser `config.money.fcfa()` pour tout calcul.
- **Variables d'environnement** : toute nouvelle variable est ajoutée à
  `backend/.env.example` (avec un commentaire) et à `docs/DEPLOIEMENT.md`.
- **Style** : `flake8` sans erreur, lignes de 99 caractères maximum.

## 8. Tests et qualité

- pytest + pytest-django, un fichier par fonctionnalité dans `apps/<app>/tests/`.
- Couverture minimale exigée par la CI : **70 %** (actuellement ~93 %, ne pas
  la faire baisser).
- Aucun test ne doit appeler un service externe : utiliser la passerelle
  simulée, le fournisseur SMS console ou `unittest.mock`.
- La CI GitHub (`.github/workflows/ci-backend.yml`) lance : vérification des
  migrations, `flake8`, `pytest --cov`. Le déploiement Render ne part que si
  la CI est verte sur `main`.
- **Parcours complets** (`backend/tests_integration/`, marqueur `integration`) :
  inscription avec code SMS, publication et validation, achat, paiement
  simulé par webhook signé, acceptation, remise avec code, confirmation,
  reversement ; variantes annulation, refus, 24 h sans réponse, litige gagné
  par l'acheteur, litige partiel. Tout passe par l'API. Chaque scénario
  finit par `verifier_sequestre`. Ils tournent avec le reste en CI ; seuls :
  `pytest -m integration`.
- Dans ces tests, `worker()` fait le travail du worker RQ (SMS reçus dans
  une boîte de test, opérations d'argent, tâche planifiée `suivre_sequestre`)
  et le passage du temps est simulé en reculant les dates en base.

## 9. Contribuer : règles pour toute personne qui touche au backend

1. **Partez de `develop` à jour** (ou de la branche de travail en cours,
   aujourd'hui `backend-update`). Une tâche = une branche = une PR vers `develop`.
2. **Lisez avant d'écrire** : ce guide, puis les fichiers concernés. Réutilisez
   ce qui existe (`transitionner`, `notifier`, `fcfa`, `ip_client`,
   `commande_visible_pour`…) plutôt que de réécrire.
3. **Ne modifiez jamais un statut de commande à la main** (`commande.statut = …`) :
   passez par `transitionner()`.
4. **Ne touchez pas à une migration déjà poussée** : créez-en une nouvelle.
5. **Mettez à jour la documentation dans le même commit** : `schema.sql`,
   `openapi.yaml`, `.env.example`, `DEPLOIEMENT.md` si besoin, **et ce guide**
   (section concernée + journal des évolutions ci-dessous).
6. **Avant de pousser** : `flake8`, `makemigrations --check`, `pytest`. Tout
   doit être vert.
7. **Sécurité** : jamais de secret dans le code, les tests ou les logs ; pas de
   route publique sans raison écrite en commentaire ; pas de donnée d'un autre
   utilisateur sans contrôle d'accès.
8. **Message de commit** : identifiant de la tâche et résumé clair
   (ex. « B1. Paiement Mobile Money — US-033 »).

## 10. Recettes pas à pas

### Ajouter une route

1. Serializer d'entrée/sortie dans `serializers.py` (avec `component_name`).
2. Logique dans un service ; vue mince avec permissions explicites et
   `@extend_schema` (tags, réponses, `operation_id`).
3. Route dans `urls.py` de l'app.
4. Description dans `docs/openapi.yaml` ; vérifier avec
   `python manage.py compare_openapi`.
5. Tests : cas nominal, permissions, erreurs.

### Ajouter un statut de commande ou une transition

1. Valeur dans `Commande.Statut` + migration qui fait
   `ALTER TYPE statut_commande ADD VALUE …` + `schema.sql`.
2. Ligne dans `TRANSITIONS_AUTORISEES` (`etats.py`) avec les rôles autorisés.
3. Effets de bord éventuels dans `transitionner()`.
4. Tests : transition autorisée, rôle interdit, état interdit.

### Brancher un autre agrégateur de paiement

1. Créer `apps/paiements/passerelles/<nom>.py` avec une classe héritant de
   `PasserellePaiement` : encaisser (`initier_paiement`, `verifier_statut`),
   webhooks (`verifier_signature`, `lire_evenement`), séquestre
   (`initier_reversement`, `verifier_reversement`, `rembourser`,
   `verifier_remboursement`). Lever `ErreurPasserelle(..., incertaine=True)`
   dès qu'on ne sait pas si un envoi d'argent a été exécuté.
2. L'ajouter au dictionnaire `PASSERELLES` de `passerelles/__init__.py`.
3. Ajouter ses variables à `settings/base.py`, `.env.example`, `DEPLOIEMENT.md`.
4. Tests unitaires sans réseau (`mock.patch` sur la méthode HTTP).

## 11. Documents liés

- `docs/schema.sql` — schéma SQL de référence.
- `docs/openapi.yaml` — contrat d'API (Swagger en ligne : `/v1/docs/`).
- `docs/AUTHENTIFICATION.md` — JWT, OTP, mot de passe oublié.
- `docs/DEPLOIEMENT.md` — variables, Docker, Neon, Render, R2, worker, Notch Pay, rollback.
- `docs/CI_CD_SETUP.md` — pipeline GitHub Actions et hooks de déploiement.
- `docs/PERFORMANCE_RECHERCHE.md` — index et performances de la recherche.

## 12. Journal des évolutions

| Date | Tâche | Résumé |
|---|---|---|
| 10/12/2026 | Écarts front (suite) | `avis_laisse` dans la commande ; `cgu_url` et `mentions_legales_url` dans `parametres/publics` ; les 18 routes du contrat prévues pour V1.1, V1.2 ou V2 sont marquées `x-livraison` et « [Non livré — version] » dans `openapi.yaml`. |
| 10/12/2026 | Profil public vendeur | Filtre `vendeur_id` sur `GET annonces` ; suivre un vendeur (`POST/DELETE follows/{vendeur_id}`, table `follows`, idempotent) ; profil public avec `nb_annonces_actives`, `nb_abonnes` et `est_suivi` (null si anonyme). |
| 10/12/2026 | Écarts front | `GET categories` public, `GET annonces/{id}/contact` (téléphone et WhatsApp, compte vérifié, 30 par jour), `serie_commandes` dans les statistiques (courbe D-020). |
| 10/12/2026 | Promotions et montants en attente | Gestion des codes promo globaux par l'administrateur (liste, création, fin, suppression d'un code jamais utilisé) ; statistiques : reversements et remboursements en attente de confirmation. |
| 10/12/2026 | Code OTP de démo et démo hébergée | `OTP_CODE_DEMO` : code fixe quand les SMS sont simulés, exposé dans `parametres/publics` avec `mode_demo`. Nouveau `config.settings.demo` : sécurité de la production (socle `deploye.py`) avec paiements et SMS simulés ; démarrage refusé avec un fournisseur réel. La production refuse toujours la simulation et le code fixe. |
| 10/12/2026 | D4 (appui démo) | Commande `peupler_demo` : comptes, annonces avec photos, commandes à chaque étape, avis, litige et signalement, créés par les vrais services ; refusée hors passerelle simulée. |
| 10/12/2026 | D3 (appui démo) | Favoris : `GET/POST favoris`, `DELETE favoris/{annonce_id}` (table `favoris`, unique par compte et annonce). |
| 10/12/2026 | D2 (appui démo) | Pilotage admin : statistiques par période, paramètres du site modifiables et tracés, journal de modération global et par modérateur. |
| 10/12/2026 | D1 (appui démo) | Commandes avec `annonce_titre`, `annonce_vignette` et `vendeur_nom`, `GET parametres/publics` (frais et délais), connexion d'un compte suspendu : 403 `ACCOUNT_SUSPENDED` si le mot de passe est juste (401 générique sinon). |
| 10/12/2026 | B10 — US-060 | `tests_integration/test_parcours_achat.py` : parcours d'achat complet par l'API et 5 variantes (annulation, refus, 24 h, litige acheteur, litige partiel), invariant du séquestre vérifié à chaque fin. |
| 10/12/2026 | Complément A4 | Remise avec code à 4 chiffres (`POST commandes/{id}/remettre`) : prévue par A4 mais absente, elle manquait au parcours (aucune route ne menait à `livree`). |
| 10/12/2026 | B8 — US-109 | Images réduites à 1600 px (profils 800 px), vignettes 400 px exposées dans `vignettes` des annonces, WebP qualité 80, orientation corrigée, toutes les métadonnées retirées (dont le GPS), limite de 40 mégapixels. |
| 10/12/2026 | B5 — US-040, US-053 | App `avis` (note après commande terminée, moyenne recalculée sous verrou, liste publique paginée) ; signalements d'annonces, de comptes et d'avis avec quota, file de modération et décisions masquer / suspendre / classer tracées. |
| 09/12/2026 | B4 — US-123, US-124 | App `litiges` : ouverture par l'acheteur sous 72 h avec photos, réponse unique du vendeur sous 48 h, arbitrage vendeur / acheteur / partiel branché sur le séquestre (remboursement partiel), journal de modération, statut `litige` réservé à l'app. |
| 09/12/2026 | Sécurité OTP | Le code OTP n'est plus copié dans la table `notifications` (contexte secret Redis) ; migration qui efface les codes déjà stockés. |
| 09/12/2026 | B2 — US-118, US-119 | Séquestre en ajout seul (blocage, libération, commission figée, reversement, remboursement), compte de reversement protégé par code SMS, fin automatique à 72 h, remboursement automatique des anomalies B1, `verifier_sequestre` et `cloturer_mouvement`. |
| 09/12/2026 | Règle d'achat | Les comptes modérateur et administrateur ne peuvent plus passer de commande. |
| 09/12/2026 | Sécurité | Carte plafonnée à 200 résultats, longueur minimale de `DJANGO_SECRET_KEY` en production, `ADMIN_URL` configurable, `.coverage` retiré du dépôt. |
| 09/12/2026 | B1 — US-033 | App `paiements` : paiement MTN / Orange via Notch Pay, passerelle simulée, webhooks signés et idempotents, suivi du statut, échéance configurable. |
| 09/12/2026 | Stock | `Annonce.quantite_disponible` : une commande engage un exemplaire ; réservée au dernier, vendue quand tout est terminé. |
| 22/11/2026 | A5 à A7 | Montants traçables, worker RQ et notifications, OTP et mot de passe oublié. |
| — | A4 | Cycle de commande en achat direct, machine d'états, historique. |
| — | A1 à A3 | Stockage objet des médias, déploiement conditionné à la CI, quotas, HSTS, IP réelle, Sentry, logs JSON. |
