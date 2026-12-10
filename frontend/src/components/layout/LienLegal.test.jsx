// Lien légal : adresse réglée par l'admin si elle existe, sinon notre page /legal/….
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../hooks/useParametres', () => ({ useParametresPublics: vi.fn() }));
import { useParametresPublics } from '../../hooks/useParametres';
import LienLegal from './LienLegal';

const afficher = (page) => render(<MemoryRouter><LienLegal page={page}>texte</LienLegal></MemoryRouter>);

describe('LienLegal', () => {
  it('ouvre l’adresse de l’admin dans un nouvel onglet quand elle est renseignée', () => {
    useParametresPublics.mockReturnValue({ data: { cgu_url: 'https://exemple.cm/cgu.pdf', mentions_legales_url: null } });
    afficher('cgu');
    const lien = screen.getByRole('link', { name: 'texte' });
    expect(lien).toHaveAttribute('href', 'https://exemple.cm/cgu.pdf');
    expect(lien).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('garde la page /legal quand l’adresse est vide (null)', () => {
    useParametresPublics.mockReturnValue({ data: { cgu_url: 'https://exemple.cm/cgu.pdf', mentions_legales_url: null } });
    afficher('mentions-legales');
    expect(screen.getByRole('link', { name: 'texte' })).toHaveAttribute('href', '/legal/mentions-legales');
  });
});
