import { buscarMedicamentos, mismoMedicamento } from '@/features/tratamiento/buscar';
import { MEDICAMENTOS } from '@/data/semilla/medicamentos';

const lista = MEDICAMENTOS.map(([id, nombre, comercial, presentacion]) => ({ id, nombre, comercial, presentacion, propio: false }));
const ids = (texto: string) => buscarMedicamentos(lista, texto).map((m) => m.id);

describe('buscar un medicamento (spec 022)', () => {
  it('"sinemet", "levodopa" y "LEVODOPA" encuentran la levodopa con carbidopa', () => {
    for (const t of ['sinemet', 'levodopa', 'LEVODOPA', ' Levodópa ']) expect(ids(t)).toContain('med-levodopa-carbidopa-250-25');
    expect(ids('LEVODOPA')).toEqual(ids('levodopa'));
  });

  it('varias palabras acotan, en cualquier orden y con la presentación', () => {
    expect(ids('250 levodopa')).toEqual(['med-levodopa-carbidopa-250-25']);
    expect(ids('sifrol prolongada 1.5')).toEqual(['med-pramipexol-lp-1-5']);
    expect(ids('levodopa/carbidopa')).toContain('med-levodopa');
  });

  it('encuentra aunque se escriba junto, con "+" o con palabras de enlace', () => {
    expect(ids('pramipexol 0.5mg')).toEqual(['med-pramipexol-0-5']);
    for (const t of ['levodopa con carbidopa', 'levodopa+carbidopa', 'levodopa y carbidopa']) expect(ids(t)).toEqual(ids('levodopa carbidopa'));
  });

  it('"aspirina" no está en el catálogo, y sin texto no hay resultados', () => {
    expect(ids('aspirina')).toEqual([]);
    for (const t of ['', '   ', '/']) expect(ids(t)).toEqual([]);
  });

  it('es el mismo medicamento si coinciden nombre y presentación, sin contar acentos, mayúsculas ni espacios', () => {
    const a = { nombre: 'Ácido fólico', presentacion: '5 mg' };
    expect(mismoMedicamento(a, { nombre: ' acido  FOLICO ', presentacion: '5mg' })).toBe(true);
    expect(mismoMedicamento(a, { nombre: 'Ácido fólico', presentacion: '0.4 mg' })).toBe(false);
    expect(mismoMedicamento(a, { nombre: 'Ácido fólico', presentacion: null })).toBe(false);
    expect(mismoMedicamento({ nombre: 'A', presentacion: '1.5 mg' }, { nombre: 'A', presentacion: '15 mg' })).toBe(false);
  });
});
