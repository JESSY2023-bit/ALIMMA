// Profil public vendeur : profil + avis, et profil pas encore visible (404).
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('../services/vendeurs', () => ({ fetchProfilPublic: vi.fn() }));
vi.mock('../services/social', () => ({ avisVendeur: vi.fn() }));
vi.mock('../components/annonce/SignalerAnnonce', () => ({ default: () => null }));
import { fetchProfilPublic } from '../services/vendeurs';
import { avisVendeur as fetchAvisVendeur } from '../services/social';
import ProfilVendeur from './ProfilVendeur';

const afficher = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={['/vendeurs/7']}>
      <Routes><Route path="/vendeurs/:id" element={<ProfilVendeur />} /></Routes>
    </MemoryRouter>
  </QueryClientProvider>,
);

describe('ProfilVendeur', () => {
  beforeEach(() => vi.clearAllMocks());

  it('affiche le vendeur, sa note et ses avis', async () => {
    fetchProfilPublic.mockResolvedValue({ id: 7, nom: 'Awa Vendeuse', photo_url: null, note_moyenne: '4.5', nb_avis: 2, date_inscription: '2024-06-02T10:00:00Z' });
    fetchAvisVendeur.mockResolvedValue({ count: 1, next: null, results: [{ id: 1, vendeur_id: 7, note: 5, commentaire: 'Très sérieuse', auteur_nom: 'Jean M.', created_at: '2026-12-01T10:00:00Z' }] });
    afficher();
    expect(await screen.findByRole('heading', { level: 1, name: 'Awa Vendeuse' })).toBeInTheDocument();
    expect(screen.getByText(/membre depuis juin 2024/i)).toBeInTheDocument();
    expect(await screen.findByText('Très sérieuse')).toBeInTheDocument();
    expect(fetchAvisVendeur).toHaveBeenCalledWith('7', 1);
  });

  it('explique qu’un compte sans annonce n’a pas encore de profil visible', async () => {
    fetchProfilPublic.mockRejectedValue({ response: { status: 404 } });
    fetchAvisVendeur.mockResolvedValue({ count: 0, next: null, results: [] });
    afficher();
    expect(await screen.findByRole('heading', { name: /pas encore visible/i })).toBeInTheDocument();
  });
});
