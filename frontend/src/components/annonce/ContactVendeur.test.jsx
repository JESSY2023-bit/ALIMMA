// « Contacter le vendeur » : numéro demandé seulement au clic, refus expliqués.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('../../hooks/useAuthContext', () => ({ useAuthContext: vi.fn() }));
vi.mock('../../services/annonceService', () => ({ fetchContactVendeur: vi.fn() }));
import { useAuthContext } from '../../hooks/useAuthContext';
import { fetchContactVendeur } from '../../services/annonceService';
import ContactVendeur from './ContactVendeur';

const annonce = { id: 4, vendeur_id: 1, statut: 'active' };
const afficher = () => render(
  <MemoryRouter initialEntries={['/annonces/4']}>
    <Routes>
      <Route path="/annonces/4" element={<ContactVendeur annonce={annonce} />} />
      <Route path="/login" element={<p>page de connexion</p>} />
    </Routes>
  </MemoryRouter>,
);

describe('ContactVendeur', () => {
  beforeEach(() => { vi.clearAllMocks(); useAuthContext.mockReturnValue({ user: { id: 2 } }); });

  it("ne demande rien au serveur avant le clic, puis affiche le numéro et WhatsApp", async () => {
    fetchContactVendeur.mockResolvedValue({ vendeur_nom: 'Awa', telephone: '+237670000101', whatsapp_url: 'https://wa.me/237670000101?text=Bonjour' });
    afficher();
    expect(fetchContactVendeur).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: /contacter le vendeur/i }));
    expect(await screen.findByText('+237 6 70 00 01 01')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /whatsapp/i })).toHaveAttribute('href', 'https://wa.me/237670000101?text=Bonjour');
    expect(screen.getByRole('link', { name: /appeler/i })).toHaveAttribute('href', 'tel:+237670000101');
  });

  it.each([
    [403, /vérifiez d’abord votre numéro/i],
    [404, /n’est plus en vente/i],
    [429, /réessayez demain/i],
  ])('explique un refus %i', async (status, message) => {
    fetchContactVendeur.mockRejectedValue({ response: { status, data: {} } });
    afficher();
    await userEvent.click(screen.getByRole('button', { name: /contacter le vendeur/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
  });

  it('envoie un visiteur vers la connexion sans appeler le serveur', async () => {
    useAuthContext.mockReturnValue({ user: null });
    afficher();
    await userEvent.click(screen.getByRole('button', { name: /contacter le vendeur/i }));
    expect(await screen.findByText('page de connexion')).toBeInTheDocument();
    expect(fetchContactVendeur).not.toHaveBeenCalled();
  });

  it("n'apparaît pas pour le vendeur de l'annonce", () => {
    useAuthContext.mockReturnValue({ user: { id: 1 } });
    afficher();
    expect(screen.queryByRole('button', { name: /contacter/i })).not.toBeInTheDocument();
  });
});
