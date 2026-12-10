# ALIMMA — Guide du frontend

> Document de référence pour comprendre, lancer et faire évoluer le frontend
> React d'ALIMMA. **Il est mis à jour à chaque modification du frontend** :
> une PR qui change un comportement décrit ici doit aussi modifier ce fichier.
>
> Dernière mise à jour : 10/12/2026 — avis déjà laissé et liens légaux réglables.

## Sommaire

1. [Vue d'ensemble](#1-vue-densemble)
2. [Démarrer en local](#2-démarrer-en-local)
3. [Organisation du code](#3-organisation-du-code)
4. [Conventions de code](#4-conventions-de-code)
5. [Sécurité](#5-sécurité)
6. [Tests et qualité](#6-tests-et-qualité)
7. [Contribuer](#7-contribuer)
8. [Documents liés](#8-documents-liés)
9. [Journal des évolutions](#9-journal-des-évolutions)

---

## 1. Vue d'ensemble

Le frontend est l'application web de la marketplace (acheteurs, vendeurs,
modérateurs, administrateurs). Il consomme l'API Django décrite dans
`docs/openapi.yaml` et suit les maquettes MVP v2 (design system « D-0xx »).

| Élément | Choix |
|---|---|
| Langage | JavaScript (ES modules), JSX |
| Framework | React 19 + React Router 7 |
| Données serveur | TanStack Query 5 (cache, requêtes, mutations) |
| Formulaires | react-hook-form + zod |
| Appels HTTP | axios (`src/services/api.js`) |
| Styles | CSS du design system (`src/index.css`, jetons `--violet-*`, `--or-*`) + Tailwind 4 |
| Outillage | Vite 8, ESLint 10, Vitest 4 + Testing Library |
| Hébergement | Vercel (frontend), Render (API) |

> Le cahier des charges cite Redux Toolkit : le code utilise TanStack Query pour
> l'état serveur et un contexte React pour la session. Il n'y a pas d'état
> global client qui justifierait Redux à ce stade.

## 2. Démarrer en local

### Avec Docker (tout le projet)

Voir `docs/BACKEND.md` §2 : `docker compose … up` démarre aussi le service
`frontend` (port 5173), qui relaie `/v1` vers le service `backend`.

### Sans Docker (frontend seul)

```bash
cd frontend
cp .env.example .env.local      # adaptez VITE_API_PROXY_TARGET si besoin
npm ci
npm run dev                     # http://localhost:5173
```

Le backend doit tourner sur `http://localhost:8000` (ou l'adresse indiquée
dans `VITE_API_PROXY_TARGET`).

### Variables d'environnement

| Variable | Rôle | Exemple |
|---|---|---|
| `VITE_API_URL` | URL de base de l'API, utilisée par axios. | `/v1` en local, `https://alimma.onrender.com/v1` en production |
| `VITE_API_PROXY_TARGET` | Cible du proxy Vite (dev uniquement) pour `/v1` et `/media`. | `http://localhost:8000` |

Toute variable `VITE_*` est **lisible par n'importe quel visiteur** (elle est
copiée dans le JavaScript livré) : n'y mettez jamais de secret.

### Commandes

| Commande | Effet |
|---|---|
| `npm run dev` | Serveur de développement avec rechargement à chaud. |
| `npm run lint` | ESLint (0 erreur exigé). |
| `npm test` | Tests Vitest (une fois). `npm run test:watch` pour le mode continu. |
| `npm run check:imports` | Vérifie la casse exacte des imports (build Linux). |
| `npm run build` | Build de production dans `dist/`. |

## 3. Organisation du code

```
frontend/
├── .env.example            # Variables VITE_* documentées
├── scripts/
│   └── check-import-case.mjs  # Contrôle de la casse des imports
├── vite.config.js          # Plugins, proxy /v1 et /media, config des tests
├── eslint.config.js
└── src/
    ├── main.jsx            # Point d'entrée : QueryClient, AuthProvider, App
    ├── App.jsx             # Toutes les routes
    ├── config/             # Constantes : rôles, navigation, back-office
    ├── contexts/           # AuthContext (session courante)
    ├── services/           # Appels HTTP, un fichier par domaine de l'API
    ├── hooks/              # Hooks TanStack Query qui enveloppent les services
    ├── schemas/            # Schémas zod des formulaires et des réponses
    ├── pages/              # Un écran = une page (pages/admin pour le back-office)
    ├── layouts/            # Cadres de page (site, authentification, tunnel, admin)
    ├── components/         # ui/ (design system), layout/, annonce/, admin/…
    ├── utils/              # Formatage (FCFA, dates, téléphone), erreurs d'API
    ├── styles/             # CSS spécifiques (tunnel, back-office, aide et pages légales)
    └── test/               # Préparation des tests et tests transverses
```

Chaîne d'un appel : **page** → **hook** (`useQuery` / `useMutation`) →
**service** (fonction qui appelle `api`) → **`api.js`** (axios, jeton,
rafraîchissement). Une page n'appelle jamais `api` directement.

| Domaine | Service | Hooks |
|---|---|---|
| Authentification, profil | `services/auth.js` | `useAuth.js`, `usePasswordReset.js`, `useProfile.js` |
| Annonces, catégories | `services/annonceService.js` | `useAnnonces.js`, `useAnnonceDetail.js`, `useAnnonceMutations.js`, `useCategories.js` |
| Commandes (achat direct) | `services/commandeService.js` | `useCommandes.js` |
| Paiement Mobile Money | `services/paiements.js` | `useCommandes.js` (`useStatutPaiement`, `usePayerCommande`, `useSimulerPaiement`) |
| Vendeur (reversements) | `services/vendeur.js` | `useVendeur.js` |
| Litiges, arbitrage | `services/litiges.js` | `useLitiges.js` |
| Avis, signalements | `services/social.js` | `useSocial.js` |
| Back-office | `services/admin.js` | `useAdmin.js` |

**Erreurs d'API** : le backend renvoie `{code, message, details}`.
`utils/apiErrors.js` les lit : `apiMessage(err)` pour un message affichable,
`apiCode(err)` pour un code métier (`CONFLICT`, `PHONE_NOT_VERIFIED`…),
`fieldError(err, champ)` et `applyApiFieldErrors()` pour les erreurs par champ
d'un 422.

**Statuts** : les libellés, icônes et couleurs des statuts (annonce, commande,
litige, reversement) sont dans `config/statuts.js` et s'affichent avec
`<StatusBadge type statut />`. Un statut inconnu s'affiche tel quel.

**Achat direct** : pas de panier au MVP (gelé côté backend). Une commande
porte sur une seule annonce : fiche → `/commander/:annonceId` (Remise,
Paiement, Récapitulatif) → écran d'attente Mobile Money
`/commandes/:id/paiement`, ou suivi `/commandes/:id` pour le paiement à la
livraison.

**Démo locale** : `npm run dev -- --mode demo` lit `.env.demo.local`
(non versionné) : `VITE_API_PROXY_TARGET` vers une copie du backend et
`VITE_PAIEMENT_SIMULE=true` pour afficher les boutons « Succès / Échec /
Expiration » de l'écran de paiement.

**Images** : `vignette(annonce)` (`utils/image.js`) donne l'image de 400 px
pour les listes et les cartes ; la galerie de la fiche utilise `images`
(1 600 px max).

## 4. Conventions de code

- **Langue** : interface, commentaires et messages en **français**.
- **Commentaires** : simples ; ils expliquent **pourquoi** (règle métier,
  piège évité), pas ce que la ligne dit déjà. Pas de code laissé en
  commentaire : Git garde l'historique.
- **Noms de champs** : ceux de `docs/openapi.yaml`, tels quels (`montant_total`,
  `mode_remise`…). Pas de renommage côté front sans raison.
- **Montants** : entiers en FCFA, affichés avec `formatFcfa()` (espace
  insécable, « FCFA » après le montant).
- **Imports** : la casse du chemin doit être celle du fichier (contrôlé par un
  test).
- **Pas de `console.log`** (règle ESLint) : seuls `console.warn` et
  `console.error` sont permis.
- **Responsive** : chaque écran doit marcher de **320 px** (petit téléphone) à
  1440 px et plus. Largeurs vérifiées : 320, 360, 390, 430 (téléphones), 768
  (tablette), 1024, 1280, 1440 (ordinateur). Règles :
  - pas de grille en colonnes fixes dans un `style={{…}}` : une classe CSS
    avec un `@media` (exemple : `pub-*` dans `styles/achat.css`) ;
  - un bloc qui vit dans une colonne étroite réagit à **sa** largeur
    (`container-type` + `@container`, exemple : la bannière d'accueil) ;
  - aucun débordement horizontal, aucun texte coupé (prix, boutons, listes) ;
  - cibles tactiles d'au moins 44 px de haut, texte d'au moins 12 px ;
  - un bouton pleine largeur peut passer sur deux lignes (`.ui-btn--full`).

## 5. Sécurité

| Sujet | Mesure |
|---|---|
| Secrets | Aucun secret dans le frontend : tout ce qui est livré au navigateur est public. Les variables `VITE_*` ne contiennent que des URL. |
| Jetons JWT | Stockés dans `localStorage` (`access_token`, `refresh_token`) et envoyés en `Authorization: Bearer`. Voir la limite ci-dessous. |
| Rafraîchissement | Sur un 401, `api.js` appelle `/auth/refresh` une seule fois, partagé par les requêtes concurrentes. Les routes d'authentification (login, inscription, OTP…) ne déclenchent jamais de rafraîchissement. |
| Session expirée | Si le rafraîchissement échoue, `api.js` efface les jetons et émet l'événement `alimma:session-expiree`. `AuthContext` déconnecte l'utilisateur et affiche l'écran « Session expirée » (D-113), sans rechargement brutal de la page. |
| XSS | React échappe tout texte affiché. **Interdit** : `dangerouslySetInnerHTML` avec une donnée venant de l'API ou d'un utilisateur. Les URL d'images passent par `fixImageUrl()`. |
| Données personnelles | Aucune donnée saisie (mot de passe, téléphone, code) n'est écrite dans la console. |

**Limite connue (jetons dans `localStorage`)** : un script injecté (XSS) pourrait
lire les jetons. La parade complète est un refresh token en cookie `HttpOnly`,
qui demande une évolution du backend : elle est notée pour l'après-MVP.
En attendant, la défense repose sur l'absence de XSS (règles ci-dessus) et sur
la durée courte de l'access token (30 min).

## 6. Tests et qualité

- **Vitest + Testing Library**, environnement `jsdom`. Préparation commune :
  `src/test/setup.js` (matchers DOM, nettoyage du stockage entre deux tests).
- Un fichier de test à côté du code testé (`phone.js` → `phone.test.js`), ou
  dans `src/test/` pour les tests transverses.
- Aucun test n'appelle le vrai backend : on simule axios ou les services.
- La CI GitHub (`.github/workflows/ci-frontend.yml`) lance `npm run lint`,
  `npm test` et `npm run build` sous Linux.

## 7. Contribuer

1. Partez de la branche de travail du frontend (aujourd'hui `front-update`).
2. Lisez ce guide, puis les fichiers concernés. Réutilisez les composants de
   `components/ui` et les utilitaires de `utils/`.
3. Un nouvel appel d'API = une fonction dans `services/`, un hook dans
   `hooks/`, les noms de champs d'`openapi.yaml`.
4. Avant de pousser : `npm run lint`, `npm test`, `npm run build`.
5. Mettez à jour ce guide (section concernée + journal) dans le même commit.

## 8. Documents liés

- `docs/BACKEND.md` — guide du backend (flux métier, sécurité).
- `docs/openapi.yaml` (branche `backend-update`) — contrat d'API.
- `docs/AUTHENTIFICATION.md` — JWT, OTP, mot de passe oublié.
- `docs/FRONTEND_ECARTS.md` — écrans des maquettes sans route backend, et ce que fait le front.
- Maquettes MVP v2 (PDF « ALIMMA_Maquettes_MVP_v2 ») — écrans D-0xx.

## 9. Journal des évolutions

| Date | Tâche | Résumé |
|---|---|---|
| 10/12/2026 | Avis déjà laissé, liens légaux réglables | Backend fusionné. Commande terminée : formulaire de notation seulement si `avis_laisse` est faux, sinon « Vous avez noté ce vendeur » avec lien vers son profil ; raccourci « Noter » dans « Mes commandes » (ouvre le formulaire, `#noter`). Liens CGU et mentions légales (pied de page, inscription, tunnel) : `components/layout/LienLegal.jsx` ouvre `cgu_url` / `mentions_legales_url` de `GET /parametres/publics` quand l'admin les a renseignés, sinon nos pages `/legal/…`. Règle : les opérations de l'openapi marquées `x-livraison` « (non livré) » sont hors MVP et ignorées par le front. Test `LienLegal.test.jsx`. |
| 10/12/2026 | Profil vendeur complet (D-015) | Backend fusionné (`vendeur_id` sur `GET /annonces`, `nb_annonces_actives`, `nb_abonnes`, `est_suivi` dans le profil public, `POST/DELETE /follows/{id}`). Profil : compteurs annonces / abonnés / avis, bouton « Suivre » ⇄ « Abonné » (mis à jour tout de suite, annulé si le serveur refuse ; visiteur → connexion ; caché sur son propre profil), grille des annonces actives page par page (« Voir plus d'annonces »), avis en colonne à droite sur ordinateur, état « aucune annonce en ligne ». Le profil est mis en cache par compte connecté (`est_suivi` en dépend). Annonces du vendeur lues sans le repli 422 de `fetchAnnonces` (il aurait montré toutes les annonces). Suivi testé sur la démo (suivi, rechargement, désabonnement). |
| 10/12/2026 | Avis sur le vendeur (D-070) | Formulaire de notation d'une commande terminée aligné sur la maquette : « Notez votre achat auprès de … », mot sous les étoiles (« Excellent »…), champ « Commentaire » étiqueté avec compteur sur 500, lien « Voir le profil du vendeur » après publication ; le profil public est rafraîchi (note et liste). Parcours testé de bout en bout sur la démo : avis publié sur la commande 1, visible sur `/vendeurs/1`. Le service des avis de `services/social.js` est réutilisé par le profil (doublon retiré). D-062 (modération des commentaires publics) et D-118 (export comptable) non construits : routes absentes du backend (FRONTEND_ECARTS). |
| 10/12/2026 | Profil public vendeur (D-015) | Page `/vendeurs/:id` (`pages/ProfilVendeur.jsx`, `services/vendeurs.js`, `hooks/useProfilVendeur.js`, `styles/vendeur.css`) : identité, note, « Membre depuis », avis des acheteurs page par page (`GET /utilisateurs/{id}` et `/utilisateurs/{id}/avis`), « Signaler ce vendeur » (`SignalerAnnonce` accepte maintenant `type="utilisateur"`). Compte sans annonce (404) : écran « Ce profil n'est pas encore visible » de la maquette. Lien « Voir le profil et les avis » sur la carte vendeur de la fiche annonce. Pas encore affichés, faute de route : annonces du vendeur, « Suivre », ventes et abonnés (FRONTEND_ECARTS). Correctif : le panneau d'achat n'est plus « collant », il recouvrait la carte vendeur en défilant. Test `pages/ProfilVendeur.test.jsx`. |
| 10/12/2026 | Mot de passe oublié (D-013) | Route `/mot-de-passe-oublie` ajoutée (les liens de la connexion et de l'inscription menaient à la 404) ; la page importait deux schémas inexistants et n'avait donc jamais fonctionné : `forgotPhoneSchema` et `newPasswordSchema` ajoutés dans `schemas/authSchema.js`, avec les règles du serveur (8 caractères, pas que des chiffres ; mot de passe trop courant → message du serveur sous le champ). Règle « différent de l'ancien » retirée (le serveur ne la vérifie pas), branche 404 « numéro inconnu » retirée (le serveur répond pareil, pour ne rien révéler) ; 429 expliqué ; jeton expiré → retour à l'étape du code. Jauge de force : « Faible » pour un mot de passe que des chiffres (le serveur le refuse). Parcours testé de bout en bout dans le navigateur. Test `passwordStrengthUtils.test.js`. |
| 10/12/2026 | Accueil (D-030), aide (D-116), pages légales (D-100), liens morts | Accueil réécrit sur la maquette MVP : plus de ventes flash à faux compte à rebours, d'enchères, de parrainage, de boutiques Pro fictives ni de « vendeur vérifié » ; carte « À la une » (1re catégorie de l'API), carte « Votre code, votre garantie », réassurance (paiement protégé, à la livraison, code de remise, litige), bandeaux « Vendez en 2 minutes » et « Ouvrez un litige sous N h » ; filtres rapides envoyés à l'API (`categorie_id`, `etat=neuf`) — le filtre catégorie donnait toujours une liste vide. Centre d'aide `/aide` (`pages/Aide.jsx`) : rubriques, « Comment ça marche » (J'achète / Je vends), 5 réflexes, FAQ avec recherche sans accents, délais lus dans `GET /parametres/publics`. Pages légales `/legal/cgu`, `cgv`, `confidentialite`, `mentions-legales` (`pages/Legal.jsx`, textes en projet dans `config/legal.js`) ; `/cgu`, `/confidentialite`, `/mentions-legales` redirigées. En-tête, pied de page et menu du compte : liens vers des pages inexistantes retirés (messages, alertes, parrainage, avis reçus) ; bouton « Suivre » du vendeur retiré (état non exposé par l'API). Styles `styles/aide.css`. Test `pages/Aide.test.jsx`. |
| 10/12/2026 | Contact vendeur, catégories publiques, courbe des commandes | Fiche annonce : « Contacter le vendeur » (`ContactVendeur.jsx`) demande `GET /annonces/{id}/contact` au clic seulement, puis affiche le numéro, « Appeler » (`tel:`) et « WhatsApp » (message prérempli) ; visiteur → connexion puis retour ; refus 403/404/429 expliqués ; masqué pour le vendeur. Site public : catégories lues sur `GET /v1/categories`. Tableau de bord : histogramme des commandes par jour (`serie_commandes`, jusqu'à 92 barres, lisible à 320 px). `formatTelephone()` dans `utils/phone.js`. Tests : `ContactVendeur.test.jsx`, `phone.test.js`. |
| 10/12/2026 | Comptes admin complets et annonce indisponible | Back-office « Utilisateurs » : toutes les pages de l'API sont lues (avant : 20 premiers comptes seulement), test `services/admin.test.js`. Fiche annonce et tunnel d'achat : écran commun `AnnonceIndisponible` — « Cette annonce n'est plus disponible » (404 : réservée, vendue ou retirée ; le tunnel renvoyait à l'accueil sans rien dire) ou « Impossible de charger l'annonce » avec « Réessayer » (réseau). Dates du formulaire de promotion et du journal l'une sous l'autre sous 440 px (l'année était coupée). |
| 10/12/2026 | Revue responsive (téléphone, tablette, ordinateur) | Tous les écrans mesurés à 8 largeurs (320 → 1440 px) avec les 4 rôles : débordement, texte coupé, champs trop étroits, cibles tactiles. Corrigé : page « Publier / Modifier une annonce » (colonnes fixes, champ prix de 28 px sur téléphone) ; bannière d'accueil (champ de recherche écrasé, et la recherche ne faisait rien : elle mène maintenant à `/recherche`) ; en-tête (icône « Mes commandes » seule sur une ligne sous 1024 px) ; cartes d'annonce (prix coupé, lieu sous le bouton d'achat) ; tri des résultats illisible à 320 px ; bouton « Payer … » coupé ; dates du journal trop étroites ; liens « retour » et fil d'Ariane trop petits au doigt ; badges sous 12 px. |
| 10/12/2026 | Promotions globales et montants en attente | Écran « Promotions » sur `/admin/promotions` : liste, création (plafond d'utilisations facultatif, erreurs du serveur sous le champ), « Terminer », suppression ; un code déjà utilisé (409 `PROMO_USED`) ne se supprime pas, le dialogue propose alors de le terminer. Données fictives du back-office supprimées (`adminMock.js`, flags `MOCK`). Tableau de bord : remboursements et reversements « en attente » à côté des montants confirmés. Menu d'actions des cartes mobiles au-dessus du bouton collant (il était masqué). Démo locale : services `worker` et `scheduler` nécessaires pour confirmer remboursements et reversements. |
| 10/12/2026 | Back-office sur vraies données (D2) | Tableau de bord sur `GET /admin/statistiques` (période 7 j / 30 j / 12 mois / tout ; état de la plateforme, commandes par statut, argent, files à traiter) ; paramètres du site sur `GET/PATCH /admin/parametres` (seuls les champs modifiés sont envoyés, erreur du serveur sous le champ) ; journal sur `GET /admin/journal` filtrable par compte, période et action. Les listes paginées `{count, results}` sont lues (la page « Utilisateurs » était vide). Les promotions restaient fictives (branchées ensuite). |
| 10/12/2026 | Code SMS de démo | Quand le backend simule les SMS, le code fixe (`otp_code_demo`) est rappelé au-dessus des cases (`components/auth/CodeDemo.jsx`) : inscription, connexion, mot de passe oublié, compte de reversement. Bandeau « Démo » sur la démo hébergée (`mode_demo`, `components/layout/BandeauDemo.jsx`). Inscription puis connexion automatique testées de bout en bout dans le navigateur. Backend local : `OTP_CODE_DEMO=000000` avec `SMS_PROVIDER=console`. Outil de développement TanStack Query (icône ronde en bas à droite) masqué en démo. |
| 10/12/2026 | Signaler une annonce (B5) | Lien « Signaler cette annonce » sur la fiche (`components/annonce/SignalerAnnonce.jsx`) : motifs proposés, précisions facultatives, envoi dans la file des modérateurs ; caché au vendeur ; un visiteur passe par la connexion. Fiche annonce sur une seule colonne en mobile (elle débordait de l'écran). |
| 10/12/2026 | Favoris (D3) | Cœur des cartes et de la fiche annonce branché sur l'API (`components/annonce/BoutonFavori.jsx`, `hooks/useFavoris.js`) : mise à jour immédiate, annulée si le serveur refuse ; un visiteur passe par la connexion ; page « Mes favoris » (`/favoris`). |
| 10/12/2026 | Lot 5 — connexion et lot D1 | Vérification du téléphone par code SMS juste après l'inscription, puis connexion automatique (`components/auth/VerificationTelephone.jsx`) ; même étape quand un téléphone non vérifié se connecte ; message « compte suspendu » (403 `ACCOUNT_SUSPENDED`, D-069) et bandeau « session expirée » (D-113) ; retour à la page demandée après connexion ; frais de livraison, total et délais du tunnel lus dans `GET /parametres/publics` (`hooks/useParametres.js`) ; titre, vignette et vendeur d'une commande lus dans la commande (D1), aperçu mémorisé supprimé. |
| 10/12/2026 | Lot 4 — modération | Back-office ouvert aux modérateurs (navigation filtrée par rôle, écrans d'administration réservés) ; arbitrage des litiges en trois colonnes (D-119) ; file des signalements avec masquer / suspendre / classer (B5) ; accueil du modérateur sur les litiges. |
| 10/12/2026 | Lot 3 — paiement, suivi, vendeur, litiges | Écran d'attente Mobile Money (D-055) : suivi toutes les 5 s, compte à rebours, relance, simulation en démo ; suivi de commande avec code de remise (D-121) ; litige (D-119) et avis (B5) ; « Mes ventes » (D-110) et reversements avec compte Mobile Money ; une requête coupée ne déconnecte plus au démarrage ; aperçu de l'article mémorisé à l'achat (remplacé par D1 au lot 5). Testé dans le navigateur contre une copie locale du backend. |
| 10/12/2026 | Lot 2 — couche API et achat direct | Un service et des hooks par domaine de l'API ; erreurs `{code, message, details}` ; session expirée par événement ; panier retiré, tunnel d'achat direct `/commander/:annonceId` branché sur `POST /commandes` puis `POST /commandes/{id}/paiement` ; « Mes commandes » et suivi branchés sur l'API ; statuts centralisés ; vignettes 400 px (B8). |
| 10/12/2026 | Lot 1 — correctifs front1 | URL de l'API dans `VITE_API_URL` ; suppression du code mort commenté et d'un fichier contenant un mot de passe ; `console.log` exposant les saisies retirés ; ESLint sans erreur ; Vitest + Testing Library ; test de casse des imports ; page d'accueil par rôle centralisée (`config/roles.js`). |
