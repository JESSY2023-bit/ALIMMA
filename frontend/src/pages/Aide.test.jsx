// Centre d'aide et pages légales : délais réels de l'API, recherche, adresse inconnue.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('../hooks/useParametres', () => ({ useParametresPublics: vi.fn() }));
import { useParametresPublics } from '../hooks/useParametres';
import Aide from './Aide';
import Legal from './Legal';

const afficher = (url) => render(
  <MemoryRouter initialEntries={[url]}>
    <Routes>
      <Route path="/aide" element={<Aide />} />
      <Route path="/legal/:page" element={<Legal />} />
    </Routes>
  </MemoryRouter>,
);

describe('Aide', () => {
  beforeEach(() => useParametresPublics.mockReturnValue({ data: { delai_confirmation_heures: 96, delai_reponse_litige_heures: 48 } }));

  it('affiche les délais renvoyés par l’API, pas des valeurs écrites en dur', () => {
    afficher('/aide');
    expect(screen.getByText(/automatiquement 96 h après la remise/)).toBeInTheDocument();
  });

  it('filtre les questions par la recherche, sans tenir compte des accents', async () => {
    afficher('/aide');
    await userEvent.type(screen.getByRole('searchbox'), 'oublie');
    const questions = screen.getAllByRole('heading', { level: 3 }).filter((h) => h.closest('.aide__question'));
    expect(questions.map((h) => h.textContent)).toEqual([expect.stringMatching(/oublié mon mot de passe/)]);
  });
});

describe('Legal', () => {
  beforeEach(() => useParametresPublics.mockReturnValue({ data: undefined }));

  it('montre le bandeau « projet » et les délais par défaut', () => {
    afficher('/legal/cgu');
    expect(screen.getByRole('heading', { level: 1, name: /conditions générales d’utilisation/i })).toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent(/validation juridique/);
    expect(screen.getByText(/dans les 72 h qui suivent la remise/)).toBeInTheDocument();
  });

  it('renvoie une page inconnue vers les CGU', () => {
    afficher('/legal/nimporte-quoi');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/utilisation/);
  });
});
