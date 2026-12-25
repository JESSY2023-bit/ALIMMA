import { describe, expect, it } from 'vitest';
import { digitsOf, formatTelephone, maskPhone, normalizeIdentifier, toE164 } from './phone';

describe('numéros camerounais', () => {
  it('retire indicatif, espaces et tirets', () => {
    expect(digitsOf('+237 670-12 34 56')).toBe('670123456');
  });
  it('produit le format +237 attendu par l’API', () => {
    expect(toE164('670 12 34 56')).toBe('+237670123456');
  });
  it('garde un e-mail tel quel (en minuscules) comme identifiant', () => {
    expect(normalizeIdentifier(' Alice@Example.CM ')).toBe('alice@example.cm');
    expect(normalizeIdentifier('670123456')).toBe('+237670123456');
  });
  it('masque le numéro et refuse ce qui n’en est pas un', () => {
    expect(maskPhone('+237670123456')).toBe('+237 6•• •• 34 56');
    expect(maskPhone('123')).toBeNull();
  });
});

describe("formatTelephone", () => {
  it("groupe un numéro camerounais par deux chiffres", () => {
    expect(formatTelephone("+237670123456")).toBe("+237 6 70 12 34 56");
    expect(formatTelephone("670123456")).toBe("+237 6 70 12 34 56");
  });
  it("rend tel quel un numéro d'un autre format", () => {
    expect(formatTelephone("+33612345678")).toBe("+33612345678");
  });
});
