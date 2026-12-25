// Règles d'achat direct : les mêmes que le backend, vérifiées avant l'appel.
import { raisonBlocageAchat } from './achat';
import { numeroCommande } from './checkout';

const annonce = { id: 7, statut: 'active', quantite_disponible: 1, vendeur_id: 2 };

describe('raisonBlocageAchat', () => {
  it('laisse acheter un visiteur ou un utilisateur', () => {
    expect(raisonBlocageAchat(annonce, null, false)).toBeNull();
    expect(raisonBlocageAchat(annonce, { id: 3 }, true)).toBeNull();
  });

  it('bloque une annonce réservée, épuisée ou la sienne', () => {
    expect(raisonBlocageAchat({ ...annonce, statut: 'reservee' }, { id: 3 }, true)).toMatch(/plus disponible/);
    expect(raisonBlocageAchat({ ...annonce, quantite_disponible: 0 }, { id: 3 }, true)).toMatch(/exemplaire/);
    expect(raisonBlocageAchat(annonce, { id: 2 }, true)).toMatch(/votre annonce/);
  });

  it('bloque les modérateurs et administrateurs', () => {
    expect(raisonBlocageAchat(annonce, { id: 9 }, false)).toMatch(/modérateur/);
  });
});

describe('numeroCommande', () => {
  it('dérive ALM-AAAA-NNNNN de l’id et de la date', () => {
    expect(numeroCommande({ id: 42, created_at: '2026-12-10T10:00:00Z' })).toBe('ALM-2026-00042');
  });
});
