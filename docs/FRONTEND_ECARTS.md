# ALIMMA — Écarts entre les maquettes MVP et l'API

Ce fichier liste les écrans ou éléments des maquettes MVP
(`ALIMMA_Maquettes_MVP_v2.pdf`) que le frontend ne peut pas brancher sur une
route réelle du backend (`docs/openapi.yaml`, branche `backend-update`).
Règle : le front n'invente aucune route. Il affiche un état neutre, ou il code
contre le contrat prévu quand celui-ci est écrit.

Mis à jour le 10/12/2026 (backend jusqu'aux écarts front, commit 5e1fb43).

## Résolus

| Écart | Résolution |
|---|---|
| Aucune route ne faisait passer une commande à `livree` (code de remise D-121). | Backend 6b664a5 : `POST /v1/commandes/{id}/remettre {code_remise}` ; `code_remise` visible par l'acheteur seul. Branché dans le suivi de commande. |
| Titre et vignette dans une commande (D-053, D-110). | D1 : `annonce_titre`, `annonce_vignette`, `vendeur_nom` dans `Commande` (`utils/commande.js`). L'aperçu mémorisé à l'achat est supprimé. |
| Frais de livraison avant commande (D-051). | D1 : `GET /v1/parametres/publics` ; le tunnel affiche les frais, le total et les délais (paiement, réponse du vendeur). |
| Favoris (D-051). | D3 : `GET/POST /v1/favoris`, `DELETE /v1/favoris/{annonce_id}` ; cœur des cartes et de la fiche, page « Mes favoris ». |
| Code SMS impossible à lire en démo (D-013). | d966ae2 : `OTP_CODE_DEMO` (SMS simulés seulement) et `otp_code_demo` / `mode_demo` dans `GET /parametres/publics` ; le front affiche « Mode démo : code … » sous les cases et un bandeau « Démo ». |
| Tableau de bord, paramètres, journal admin (D-022 à D-025). | D2 : `GET /v1/admin/statistiques`, `GET/PATCH /v1/admin/parametres`, `GET /v1/admin/journal` et `/v1/admin/moderateurs/{id}/journal` ; écrans réécrits sur ces routes, données fictives retirées. |
| Promotions globales (D-117). | a513f8a : `GET/POST /v1/admin/promotions`, `POST …/{id}/terminer`, `DELETE …/{id}` (409 `PROMO_USED` → proposer « Terminer ») ; écran branché, plus aucune donnée fictive dans le back-office. |
| Remboursements et reversements à 0 au tableau de bord. | Montants confirmés par la tâche planifiée `suivre_sequestre` : la démo locale doit lancer `worker` et `scheduler`. a513f8a ajoute `rembourse_en_attente_fcfa` et `reverse_en_attente_fcfa`, affichés à côté. |
| Liste des utilisateurs limitée à 20 (D-021). | `GET /v1/admin/utilisateurs` est paginé (`page`, `next`) : le back-office lit toutes les pages, jusqu'à 1 000 comptes (au-delà, passer à une pagination côté serveur). |
| Code promo en double : message Django par défaut. | cf8d677 : 422 `details.code = ["Ce code existe déjà."]`, sans tenir compte de la casse ; affiché sous le champ « Code ». |
| Catégories publiques (D-026). | 5e1fb43 : `GET /v1/categories`, sans connexion ; le site public ne passe plus par la route admin. |
| Contact vendeur (D-032). | 5e1fb43 : `GET /v1/annonces/{id}/contact` → `{vendeur_nom, telephone, whatsapp_url}`, appelée seulement au clic sur « Contacter le vendeur » (401 → connexion, 403/404/429 expliqués). Masqué pour le vendeur de l'annonce. |
| Courbe des commandes (D-020). | 5e1fb43 : `serie_commandes` dans `GET /v1/admin/statistiques` (un point par jour, 92 jours au plus) ; histogramme au tableau de bord. |
| Compte suspendu (D-069). | D1 : 403 `ACCOUNT_SUSPENDED` quand le mot de passe est juste ; message dédié sur la page de connexion. |

## Reportés après le financement

Acompte, vérification vendeur (KYC), preuve d'achat, consentement CGU horodaté, TVA : décision du 10/12/2026, ne pas y toucher avant le financement.

## Non bloquants

| Sujet | Maquette | Situation | Ce que fait le front |
|---|---|---|---|
| Acompte du paiement à la livraison | D-051 | Pas d'acompte côté backend. | Le paiement à la livraison est intégral, en espèces. |
| Vérification vendeur (KYC) | D-120 | Pas de route. | Badge « vérifié » non affiché. |
| Preuve d'achat | D-122 | Pas de route. | Non affichée. |
| Consentement CGU horodaté | D-123 | Pas de route. | Simple lien vers les CGU dans le tunnel. |
| TVA | — | Hors MVP. | Non affichée. |
| Suivre un vendeur | D-031 | `POST/DELETE /v1/follows/{vendeur_id}` existent, mais aucune route ne dit si l'on suit déjà ce vendeur. | Bouton « Suivre » retiré de la carte vendeur (il ne faisait rien). À rebrancher quand l'API exposera l'état (ex. `est_suivi` dans le profil public). |
| Contact du support | D-116 | Pas de route d'assistance ni de numéro officiel. | Centre d'aide sans formulaire : il renvoie vers « Mes commandes » (suivi et litige). |
| Liens des CGU et mentions légales | D-100 | `cgu_url` et `mentions_legales_url` existent dans les paramètres admin mais sont vides et non publics. | Textes en projet dans `config/legal.js`, pages `/legal/:page`, bandeau « en cours de validation juridique ». Informations de société marquées « à compléter ». |
| Annonces d'un vendeur, compteurs | D-015 | `GET /v1/annonces` n'a pas de filtre `vendeur_id` ; `ProfilPublic` n'a ni nombre d'annonces, de ventes ni d'abonnés. Demandé au backend le 10/12/2026. | Le profil public montre identité, note et avis, sans la grille d'annonces ni les compteurs. |
| Export comptable | D-118 | `GET /v1/vendeur/commandes/export` est décrit dans l'openapi (tag « Vendeur Pro ») mais n'existe pas dans le backend (404). La maquette prévoit aussi Excel et une génération suivie (`EXPORT_FAILED`), absents du contrat. | Écran non construit pour ne pas montrer un bouton qui échoue. À faire quand la route sera livrée (CSV d'abord). |
| Commentaires publics et leur modération | D-062 (D-071 en [V1.2]) | `GET/POST /v1/annonces/{id}/commentaires` et `/v1/moderation/commentaires/{id}` sont décrits dans l'openapi mais absents du backend (404). Les questions publiques sont [V1.2] dans la maquette. | Ni commentaires sur la fiche annonce ni écran de modération. Les avis (D-070) et les signalements couvrent le MVP. |
| Avis déjà laissé | D-070 | La commande ne dit pas si l'acheteur a déjà noté le vendeur. | Le formulaire s'affiche sur toute commande terminée ; un 409 `REVIEW_EXISTS` est traité comme « merci, avis déjà publié ». Suggestion : `avis_laisse` (bool) dans `Commande`. |
