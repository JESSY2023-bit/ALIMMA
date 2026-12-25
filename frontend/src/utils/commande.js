// Article d'une commande à afficher. Depuis D1, la commande porte elle-même
// `annonce_titre`, `annonce_vignette` (ou null) et `vendeur_nom`, lus à la
// volée par le backend : ils restent visibles quand l'annonce est réservée ou
// vendue (GET /annonces/{id} répond alors 404 à l'acheteur).
export const articleCommande = (commande) => ({
  titre: commande?.annonce_titre || `Annonce n° ${commande?.annonce_id ?? ''}`,
  vignette: commande?.annonce_vignette || null,
  vendeur_nom: commande?.vendeur_nom || '',
});
