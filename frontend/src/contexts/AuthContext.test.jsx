// Démarrage de la session : une requête coupée ne doit pas déconnecter.
import { render, screen, waitFor } from '@testing-library/react';
import { AuthProvider } from './AuthContext';
import { useAuthContext } from '../hooks/useAuthContext';
import * as auth from '../services/auth';

function Etat() {
  const { user, isLoading } = useAuthContext();
  return <p>{isLoading ? 'chargement' : user ? `connecté:${user.nom}` : 'anonyme'}</p>;
}

describe('AuthContext au démarrage', () => {
  beforeEach(() => localStorage.setItem('access_token', 'jeton'));
  afterEach(() => vi.restoreAllMocks());

  it('charge le profil quand un jeton existe', async () => {
    vi.spyOn(auth, 'monProfil').mockResolvedValue({ id: 1, nom: 'Paul' });
    render(<AuthProvider><Etat /></AuthProvider>);
    expect(await screen.findByText('connecté:Paul')).toBeInTheDocument();
  });

  it('garde les jetons si la requête est coupée (pas de réponse)', async () => {
    vi.spyOn(auth, 'monProfil').mockRejectedValue(new Error('aborted'));
    render(<AuthProvider><Etat /></AuthProvider>);
    await waitFor(() => expect(screen.getByText('anonyme')).toBeInTheDocument());
    expect(localStorage.getItem('access_token')).toBe('jeton');
  });

  it('efface les jetons sur un 401', async () => {
    vi.spyOn(auth, 'monProfil').mockRejectedValue({ response: { status: 401 } });
    render(<AuthProvider><Etat /></AuthProvider>);
    await waitFor(() => expect(screen.getByText('anonyme')).toBeInTheDocument());
    expect(localStorage.getItem('access_token')).toBeNull();
  });
});
