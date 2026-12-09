// Règles d'achat partagées par la fiche annonce et le tunnel de commande.

/**
 * Raison pour laquelle l'utilisateur ne peut pas acheter, ou null s'il le peut.
 * Ces règles reprennent celles du backend, pour éviter un aller-retour voué à l'échec.
 */
export function raisonBlocageAchat(annonce, user, peutAcheter) {
  if (annonce.statut && annonce.statut !== 'active') return 'Cette annonce n’est plus disponible à l’achat.';
  if (Number(annonce.quantite_disponible ?? 1) < 1) return 'Plus aucun exemplaire disponible.';
  if (user && user.id === annonce.vendeur_id) return 'C’est votre annonce : vous ne pouvez pas l’acheter.';
  if (user && !peutAcheter) return 'Les comptes modérateur et administrateur ne peuvent pas acheter : ils arbitrent les litiges.';
  return null;
}
