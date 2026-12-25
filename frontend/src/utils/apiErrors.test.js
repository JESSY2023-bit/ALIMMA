// Lecture des erreurs {code, message, details} renvoyées par l'API.
import { apiCode, apiMessage, applyApiFieldErrors, fieldError, MESSAGE_RESEAU } from './apiErrors';

const erreur = (status, data) => ({ response: { status, data } });

describe('apiErrors', () => {
  it('renvoie le message métier et le code', () => {
    const e = erreur(409, { code: 'CONFLICT', message: 'Annonce indisponible.' });
    expect(apiMessage(e)).toBe('Annonce indisponible.');
    expect(apiCode(e)).toBe('CONFLICT');
  });

  it('remplace une erreur réseau ou 5xx par un message neutre', () => {
    expect(apiMessage(new Error('Network Error'))).toBe(MESSAGE_RESEAU);
    expect(apiMessage(erreur(500, { message: 'Traceback…' }))).toBe(MESSAGE_RESEAU);
    expect(apiCode(new Error('x'))).toBeNull();
  });

  it('lit les erreurs par champ d’une 422 (liste ou chaîne)', () => {
    const e = erreur(422, { code: 'VALIDATION_ERROR', message: 'Invalide', details: { repere: ['Trop long.'], ville: 'Requis.' } });
    expect(fieldError(e, 'repere')).toBe('Trop long.');
    expect(fieldError(e, 'ville')).toBe('Requis.');
    expect(fieldError(e, 'quartier')).toBeUndefined();
  });

  it('applique les erreurs au formulaire avec renommage des champs', () => {
    const setError = vi.fn();
    const setFocus = vi.fn();
    const e = erreur(422, { details: { code_parrainage_utilise: ['Code inconnu.'], non_field_errors: ['x'] } });
    expect(applyApiFieldErrors(e, setError, setFocus, { code_parrainage_utilise: 'codeParrainage' })).toBe(true);
    expect(setError).toHaveBeenCalledWith('codeParrainage', { type: 'server', message: 'Code inconnu.' });
    expect(setFocus).toHaveBeenCalledWith('codeParrainage');
    expect(applyApiFieldErrors(erreur(400, {}), setError, setFocus)).toBe(false);
  });
});
