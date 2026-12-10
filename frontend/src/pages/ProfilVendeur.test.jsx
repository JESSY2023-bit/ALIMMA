// Profil public vendeur : profil, annonces, avis, « Suivre », et profil pas encore visible (404).
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('../services/vendeurs', () => ({ fetchProfilPublic: vi.fn(), fetchAnnoncesVendeur: vi.fn(), suivreVendeur: vi.fn(), nePlusSuivreVendeur: vi.fn() }));
vi.mock('../hooks/useAuthContext', () => ({ useAuthContext: vi.fn() }));
vi.mock('../components/home/AnnonceCard', () => ({ default: ({ annonce }) => <p>{annonce.titre}</p> }));
vi.mock('../services/social', () => ({ avisVendeur: vi.fn() }));
vi.mock('../components/annonce/SignalerAnnonce', () => ({ default: () => null }));
import { fetchAnnoncesVendeur, fetchProfilPublic, suivreVendeur } from '../services/vendeurs';
import { useAuthContext } from '../hooks/useAuthContext';
import { ToastProvider } from '../components/ui';
import { avisVendeur as fetchAvisVendeur } from '../services/social';
import ProfilVendeur from './ProfilVendeur';

const afficher = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <ToastProvider>
      <MemoryRouter initialEntries={['/vendeurs/7']}>
        <Routes><Route path="/vendeurs/:id" element={<ProfilVendeur />} /></Routes>
      </MemoryRouter>
    </ToastProvider>
  </QueryClientProvider>,
);

describe('ProfilVendeur', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthContext.mockReturnValue({ user: { id: 2 }, isAuthenticated: true });
    fetchAnnoncesVendeur.mockResolvedValue({ data: [{ id: 4, titre: 'Infinix Hot 30' }], pagination: { page: 1, total_pages: 1 } });
  });

  it('affiche le vendeur, sa note et ses avis', async () => {
    fetchProfilPublic.mockResolvedValue({ id: 7, nom: 'Awa Vendeuse', photo_url: null, note_moyenne: '4.5', nb_avis: 2, date_inscription: '2024-06-02T10:00:00Z', nb_annonces_actives: 1, nb_abonnes: 3, est_suivi: false });
    fetchAvisVendeur.mockResolvedValue({ count: 1, next: null, results: [{ id: 1, vendeur_id: 7, note: 5, commentaire: 'Très sérieuse', auteur_nom: 'Jean M.', created_at: '2026-12-01T10:00:00Z' }] });
    afficher();
    expect(await screen.findByRole('heading', { level: 1, name: 'Awa Vendeuse' })).toBeInTheDocument();
    expect(screen.getByText(/membre depuis juin 2024/i)).toBeInTheDocument();
    expect(await screen.findByText('Très sérieuse')).toBeInTheDocument();
    expect(fetchAvisVendeur).toHaveBeenCalledWith('7', 1);
    expect(await screen.findByText('Infinix Hot 30')).toBeInTheDocument();
    expect(fetchAnnoncesVendeur).toHaveBeenCalledWith('7', 1);
  });

  it('« Suivre » passe à « Abonné » tout de suite et compte un abonné de plus', async () => {
    fetchProfilPublic.mockResolvedValue({ id: 7, nom: 'Awa', note_moyenne: '0', nb_avis: 0, date_inscription: '2024-06-02T10:00:00Z', nb_annonces_actives: 1, nb_abonnes: 3, est_suivi: false });
    fetchAvisVendeur.mockResolvedValue({ count: 0, next: null, results: [] });
    suivreVendeur.mockReturnValue(new Promise(() => {}));
    afficher();
    await userEvent.click(await screen.findByRole('button', { name: /suivre/i }));
    expect(suivreVendeur).toHaveBeenCalledWith(7);
    expect(await screen.findByRole('button', { name: /abonné/i })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('4')).toBeInTheDocument();
  });

  it('explique qu’un compte sans annonce n’a pas encore de profil visible', async () => {
    fetchProfilPublic.mockRejectedValue({ response: { status: 404 } });
    fetchAvisVendeur.mockResolvedValue({ count: 0, next: null, results: [] });
    afficher();
    expect(await screen.findByRole('heading', { name: /pas encore visible/i })).toBeInTheDocument();
  });
});
