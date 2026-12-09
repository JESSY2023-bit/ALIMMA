// Préparation commune des tests : matchers DOM (toBeInTheDocument…) et nettoyage
// du stockage entre deux tests, pour qu'aucun jeton ne fuie d'un test à l'autre.
import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
});
