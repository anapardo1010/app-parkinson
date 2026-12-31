import { idDosis, uuidV5 } from '@/lib/id';
import { sha1 } from '@/lib/sha1';

jest.mock('expo-crypto', () => ({ randomUUID: () => 'x' }));

const DNS = '6ba7b810-9dad-11d1-80b4-00c04fd430c8';
const hex = (b: Uint8Array) => Buffer.from(b).toString('hex');

describe('identificadores que coinciden entre celulares (spec 005c)', () => {
  it('sha1 da lo mismo que Node con textos de cualquier largo', () => {
    const { createHash } = jest.requireActual('crypto');
    for (const n of [0, 3, 55, 56, 63, 64, 65, 200]) {
      const texto = Buffer.from('ñ'.repeat(n));
      expect(hex(sha1(new Uint8Array(texto)))).toBe(createHash('sha1').update(texto).digest('hex'));
    }
  });

  it('uuidV5 cumple el vector conocido', () => {
    expect(uuidV5('www.example.com', DNS)).toBe('2ed6657d-e927-568b-95e1-2665a8aea6a2');
  });

  it('dos celulares generan el mismo id para la misma dosis, y otro para otra hora u otro horario', () => {
    const h = '33333333-3333-4333-8333-333333333333';
    const id = idDosis(h, '2027-01-04T08:00');
    expect(idDosis(h, '2027-01-04T08:00')).toBe(id);
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(idDosis(h, '2027-01-04T14:00')).not.toBe(id);
    expect(idDosis(h.replace(/3/g, '4'), '2027-01-04T08:00')).not.toBe(id);
  });
});
