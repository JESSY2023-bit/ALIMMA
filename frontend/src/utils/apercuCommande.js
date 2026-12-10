// Aperçu de l'article d'une commande (titre, vignette, vendeur), mémorisé au
// moment de l'achat. Pourquoi : une fois réservée ou vendue, l'annonce n'est
// plus lisible par l'acheteur (GET /annonces/{id} → 404) et la commande ne
// renvoie que `annonce_id`. Écart noté dans docs/FRONTEND_ECARTS.md.
const CLE = 'alimma_apercus_commandes';
const MAX = 50; // on garde les 50 dernières commandes, pas plus

const lire = () => {
  try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch { return {}; }
};

export function memoriserApercu(commandeId, annonce, vignetteUrl) {
  const tous = lire();
  tous[commandeId] = { titre: annonce.titre, vignette: vignetteUrl, vendeur_nom: annonce.vendeur_nom, t: Date.now() };
  const gardes = Object.entries(tous).sort((a, b) => b[1].t - a[1].t).slice(0, MAX);
  try { localStorage.setItem(CLE, JSON.stringify(Object.fromEntries(gardes))); } catch { /* stockage plein */ }
}

export const apercuCommande = (commandeId) => lire()[commandeId] ?? null;

/**
 * Article d'une commande à afficher : champs de l'API (D1 : annonce_titre,
 * annonce_vignette, vendeur_nom) en priorité, puis annonce lue, puis aperçu mémorisé.
 */
export function articleCommande(commande, annonceLue) {
  const apercu = apercuCommande(commande?.id);
  return {
    titre: commande?.annonce_titre || annonceLue?.titre || apercu?.titre || `Annonce n° ${commande?.annonce_id ?? ''}`,
    vignette: commande?.annonce_vignette || annonceLue?.vignettes?.[0] || annonceLue?.images?.[0] || apercu?.vignette || null,
    vendeur_nom: commande?.vendeur_nom || annonceLue?.vendeur_nom || apercu?.vendeur_nom || '',
  };
}
