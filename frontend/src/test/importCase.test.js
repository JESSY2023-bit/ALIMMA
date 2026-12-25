// Garde-fou contre les builds cassés sous Linux par la casse des imports.
import { describe, expect, it } from 'vitest';
import { findBrokenImports } from '../../scripts/check-import-case.mjs';

describe('casse des imports', () => {
  it('chaque import relatif pointe vers un fichier qui existe avec la même casse', () => {
    expect(findBrokenImports(process.cwd())).toEqual([]);
  });
});
