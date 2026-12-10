# ALIMMA — Écarts entre les maquettes MVP et l'API

Ce fichier liste les écrans ou éléments des maquettes MVP
(`ALIMMA_Maquettes_MVP_v2.pdf`) que le frontend ne peut pas brancher sur une
route réelle du backend (`docs/openapi.yaml`, branche `backend-update`).
Règle : le front n'invente aucune route. Il affiche un état neutre, ou il code
contre le contrat prévu quand celui-ci est écrit.

Mis à jour le 10/12/2026 (backend jusqu'à B8, commit 877dc34).

## Résolus

| Écart | Résolution |
|---|---|
| Aucune route ne faisait passer une commande à `livree` (code de remise D-121). | Backend 6b664a5 : `POST /v1/commandes/{id}/remettre {code_remise}` ; `code_remise` visible par l'acheteur seul. Branché dans le suivi de commande. |

## Non bloquants

| Sujet | Maquette | Situation | Ce que fait le front |
|---|---|---|---|
| Titre et vignette dans une commande | D-053, D-110 | `Commande` ne renvoie que `annonce_id`, et une annonce réservée répond 404 à l'acheteur. Prévu en D1 : `annonce_titre`, `annonce_vignette`, `vendeur_nom`. | Champs D1 lus en priorité ; en attendant, aperçu mémorisé à l'achat (`utils/apercuCommande.js`). |
| Frais de livraison avant commande | D-051 | Paramètre du site, sans route publique. | Le tunnel affiche « calculés à la commande » ; le vrai montant apparaît dans le suivi. |
| Acompte du paiement à la livraison | D-051 | Pas d'acompte côté backend. | Le paiement à la livraison est intégral, en espèces. |
| Catégories publiques | D-026 | Lues via `GET /v1/admin/categories` (déclarée publique). | Utilisée telle quelle. |
| Contact vendeur (téléphone, WhatsApp) | D-032 | Non exposé. | Pas de bouton de contact. |
| Vérification vendeur (KYC) | D-120 | Pas de route. | Badge « vérifié » non affiché. |
| Preuve d'achat | D-122 | Pas de route. | Non affichée. |
| Consentement CGU horodaté | D-123 | Pas de route. | Simple lien vers les CGU dans le tunnel. |
| Favoris | D-051 (p. 50-51) | Pas de route. | Le cœur reste local, sans enregistrement. |
| Tableau de bord, paramètres, journal admin | D-022 à D-025 | Pas de route. | Écrans du back-office sur données de démonstration (`adminMock`). |
| Compte suspendu | D-069 | Login renvoie le même 401 générique qu'un mauvais mot de passe. | Message générique ; pas d'écran « suspendu » dédié. |
| TVA | — | Hors MVP. | Non affichée. |
