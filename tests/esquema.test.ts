import { readFileSync } from 'fs';
import { CATALOGOS, ESQUEMA_V1, ESQUEMA_V3, TABLAS } from '@/data/esquema';

/** Copia de los textos del esquema tomada antes de dividir esquema.ts (spec 011). No debe cambiar. */
const original = (archivo: string) => readFileSync(`${__dirname}/esquema-original/${archivo}`, 'utf8');

describe('esquema', () => {
  it('ESQUEMA_V1 es idéntico al original, carácter por carácter', () => {
    expect(ESQUEMA_V1).toBe(original('v1.sql'));
  });

  it('ESQUEMA_V3 es idéntico al original, carácter por carácter', () => {
    expect(ESQUEMA_V3).toBe(original('v3.sql'));
  });

  it('conserva las 24 tablas y los 12 catálogos', () => {
    expect(TABLAS).toHaveLength(24);
    expect(CATALOGOS).toHaveLength(12);
  });
});
