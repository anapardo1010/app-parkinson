/** Búsqueda de medicamentos (spec 022). Funciones puras: no tocan la base de datos. */

export type MedicamentoCatalogo = {
  id: string;
  nombre: string;
  comercial: string | null;
  presentacion: string | null;
  /** Lo escribió esta persona; no es del catálogo general. */
  propio: boolean;
};

/** Sin acentos, mayúsculas ni signos que separan: "Levodopa/Carbidopá 25mg" → "levodopa carbidopa 25 mg". */
export const normalizar = (t: string) =>
  t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[/,()+-]/g, ' ').replace(/(\d)([a-z])/g, '$1 $2').replace(/\s+/g, ' ').trim();

/** Palabras de enlace: "levodopa con carbidopa". */
const ENLACE = ['con', 'y', 'de'];

/** Los que contienen todas las palabras escritas, en el nombre genérico, el comercial o la presentación. */
export function buscarMedicamentos(lista: MedicamentoCatalogo[], texto: string): MedicamentoCatalogo[] {
  const palabras = normalizar(texto).split(' ').filter((p) => p && !ENLACE.includes(p));
  if (!palabras.length) return [];
  return lista.filter((m) => {
    const donde = normalizar([m.nombre, m.comercial, m.presentacion].filter(Boolean).join(' '));
    return palabras.every((p) => donde.includes(p));
  });
}

type Escrito = { nombre: string; presentacion: string | null };
const compacto = (t: string | null) => normalizar(t ?? '').replace(/ /g, '');

/** Mismo nombre (o su marca) y misma presentación. Con otra presentación es otro: no se le muestra una que no toma. */
export const mismoMedicamento = (a: Escrito & { comercial?: string | null }, b: Escrito) =>
  [a.nombre, a.comercial ?? a.nombre].some((n) => compacto(n) === compacto(b.nombre)) && compacto(a.presentacion) === compacto(b.presentacion);
