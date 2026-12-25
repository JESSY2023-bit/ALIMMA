import { describe, expect, it } from 'vitest';
import { articleCommande } from './commande';

describe('articleCommande', () => {
  it('lit le titre, la vignette et le vendeur fournis par la commande (D1)', () => {
    expect(articleCommande({ annonce_id: 3, annonce_titre: 'Galaxy A54', annonce_vignette: '/m/v.jpg', vendeur_nom: 'Awa' }))
      .toEqual({ titre: 'Galaxy A54', vignette: '/m/v.jpg', vendeur_nom: 'Awa' });
  });
  it('se replie sur le numéro d’annonce sans titre', () => {
    expect(articleCommande({ annonce_id: 3, annonce_vignette: null })).toEqual({ titre: 'Annonce n° 3', vignette: null, vendeur_nom: '' });
  });
});
