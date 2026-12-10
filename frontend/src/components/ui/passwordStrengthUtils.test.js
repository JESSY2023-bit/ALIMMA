// Jauge de force : cohérente avec les règles du serveur.
import { getPasswordScore } from './passwordStrengthUtils';

describe('getPasswordScore', () => {
  it('note « faible » ce que le serveur refuse', () => {
    expect(getPasswordScore('12345678')).toBe(1);
    expect(getPasswordScore('abc1')).toBe(1);
  });
  it('note « correct » puis « solide »', () => {
    expect(getPasswordScore('soleil2026')).toBe(2);
    expect(getPasswordScore('Soleil-2026')).toBe(3);
  });
});
