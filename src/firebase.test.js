import { describe, it, expect } from 'vitest';
import { parseFirebaseConfig, formatAuthError } from './firebase.js';

describe('parseFirebaseConfig', () => {
  it('parses strict JSON configuration', () => {
    const raw = JSON.stringify({
      apiKey: 'AIzaTestKey123',
      authDomain: 'alerta-vertidos.firebaseapp.com',
      projectId: 'alerta-vertidos',
      storageBucket: 'alerta-vertidos.firebasestorage.app'
    });
    const parsed = parseFirebaseConfig(raw);
    expect(parsed).toEqual({
      apiKey: 'AIzaTestKey123',
      authDomain: 'alerta-vertidos.firebaseapp.com',
      projectId: 'alerta-vertidos',
      storageBucket: 'alerta-vertidos.firebasestorage.app'
    });
  });

  it('parses JS object literal with unquoted keys and trailing commas', () => {
    const raw = `{apiKey: "AIzaTestKey123", authDomain: "alerta-vertidos.firebaseapp.com", projectId: "alerta-vertidos", storageBucket: "alerta-vertidos.firebasestorage.app",}`;
    const parsed = parseFirebaseConfig(raw);
    expect(parsed).toEqual({
      apiKey: 'AIzaTestKey123',
      authDomain: 'alerta-vertidos.firebaseapp.com',
      projectId: 'alerta-vertidos',
      storageBucket: 'alerta-vertidos.firebasestorage.app'
    });
  });

  it('returns null for invalid or incomplete configs', () => {
    expect(parseFirebaseConfig('')).toBeNull();
    expect(parseFirebaseConfig(null)).toBeNull();
    expect(parseFirebaseConfig('not-json')).toBeNull();
    expect(parseFirebaseConfig('{"projectId":"alerta-vertidos"}')).toBeNull();
    expect(parseFirebaseConfig('{"apiKey":"abc"}')).toBeNull();
  });
});

describe('formatAuthError', () => {
  it('maps known Firebase error codes to Spanish messages', () => {
    expect(formatAuthError({ code: 'auth/operation-not-allowed' })).toContain('no está activado');
    expect(formatAuthError({ code: 'auth/popup-blocked' })).toContain('ventana emergente');
    expect(formatAuthError({ code: 'auth/unauthorized-domain' })).toContain('Dominio no autorizado');
  });

  it('falls back to error message or generic text', () => {
    expect(formatAuthError({ message: 'Fallo custom' })).toBe('Fallo custom');
    expect(formatAuthError({})).toBe('Ha ocurrido un error inesperado.');
  });
});
