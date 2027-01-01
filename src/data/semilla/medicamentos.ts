/**
 * Catálogo general de medicamentos para el Parkinson que se usan en México (spec 022).
 *
 * PROVISIONAL: falta que lo revise un especialista. Solo sirve para que la persona encuentre el que ya le recetaron;
 * la app no recomienda medicamentos ni dosis.
 *
 * Fuentes (consultadas el 31 de diciembre de 2026):
 *  - CNIS: Compendio Nacional de Insumos para la Salud 2025, grupo 14 Neurología (DOF, 26 de abril de 2025).
 *  - LMR: Listado de Medicamentos de Referencia 2025/02 de COFEPRIS (15 de diciembre de 2025).
 *    https://www.gob.mx/cms/uploads/attachment/file/1059456/LMR_2025-02_Diciembre_2025R.pdf
 *  - LMR 2019: Listado 2019/01 de COFEPRIS; Sinemet ya no aparece en el de 2025.
 *    https://www.gob.mx/cms/uploads/attachment/file/441323/Listado_de_medicamentos_de_Referencia_.pdf
 *  - Modificaciones 2016 de COFEPRIS, para Comtan.
 *    https://www.gob.mx/cms/uploads/attachment/file/181788/Modificaciones_2016.pdf
 *  - "Por confirmar": presentación que ya traía la app o que solo aparece en un directorio (Vademecum México).
 *
 * No se incluyen los inyectables (apomorfina, biperideno, amantadina): los aplica personal de salud.
 *
 * El nombre comercial es el de referencia; hay genéricos con la misma sal. Cada presentación es un renglón.
 * Los mismos datos están en supabase/migrations/0005_medicamentos_propios.sql (lo comprueba tests/medicamentos.test.ts).
 * Para cambiarlos: una migración nueva y otra versión local del esquema.
 */
export type MedicamentoSemilla = [id: string, generico: string, comercial: string | null, presentacion: string];

export const MEDICAMENTOS: MedicamentoSemilla[] = [
  // Levodopa y sus combinaciones
  ['med-levodopa', 'Levodopa / Carbidopa', null, '100/25 mg'], // por confirmar
  ['med-levodopa-carbidopa-250-25', 'Levodopa / Carbidopa', 'Sinemet', '250/25 mg'], // CNIS 040.000.2654.00 · LMR 2019, 82297 SSA
  ['med-levodopa-carbidopa-lp-200-50', 'Levodopa / Carbidopa', null, '200/50 mg, liberación prolongada'], // CNIS 040.000.2657.00
  ['med-levodopa-benserazida-100-25', 'Levodopa / Benserazida', 'Madopar', '100/25 mg'], // LMR, 82544 SSA
  // CNIS 010.000.2655.00 (50/12.5/200) · LMR, 499M2004 SSA
  ['med-levodopa-carbidopa-entacapona-50', 'Levodopa / Carbidopa / Entacapona', 'Stalevo', '50/12.5/200 mg'],
  ['med-levodopa-carbidopa-entacapona-75', 'Levodopa / Carbidopa / Entacapona', 'Stalevo', '75/18.75/200 mg'],
  ['med-levodopa-carbidopa-entacapona-100', 'Levodopa / Carbidopa / Entacapona', 'Stalevo', '100/25/200 mg'],
  ['med-levodopa-carbidopa-entacapona-125', 'Levodopa / Carbidopa / Entacapona', 'Stalevo', '125/31.25/200 mg'],
  ['med-levodopa-carbidopa-entacapona-150', 'Levodopa / Carbidopa / Entacapona', 'Stalevo', '150/37.5/200 mg'],
  ['med-levodopa-carbidopa-entacapona-200', 'Levodopa / Carbidopa / Entacapona', 'Stalevo', '200/50/200 mg'],
  ['med-entacapona', 'Entacapona', 'Comtan', '200 mg'], // Modificaciones 2016, 131M99 SSA

  // Agonistas de la dopamina
  ['med-pramipexol-0-125', 'Pramipexol', 'Sifrol', '0.125 mg'], // LMR, 062M99 SSA
  ['med-pramipexol', 'Pramipexol', 'Sifrol', '0.25 mg'], // LMR, 062M99 SSA
  ['med-pramipexol-0-5', 'Pramipexol', 'Sifrol', '0.5 mg'], // CNIS 010.000.2649.00 · LMR, 062M99 SSA
  ['med-pramipexol-1', 'Pramipexol', 'Sifrol', '1 mg'], // CNIS 010.000.2650.00 · LMR, 062M99 SSA
  // LMR, 037M2010 SSA
  ['med-pramipexol-lp-0-375', 'Pramipexol', 'Sifrol ER', '0.375 mg, liberación prolongada'],
  ['med-pramipexol-lp-0-75', 'Pramipexol', 'Sifrol ER', '0.75 mg, liberación prolongada'],
  ['med-pramipexol-lp-1-5', 'Pramipexol', 'Sifrol ER', '1.5 mg, liberación prolongada'],
  ['med-pramipexol-lp-3', 'Pramipexol', 'Sifrol ER', '3 mg, liberación prolongada'],
  ['med-pramipexol-lp-4-5', 'Pramipexol', 'Sifrol ER', '4.5 mg, liberación prolongada'],
  ['med-ropinirol-0-5', 'Ropinirol', 'Requip', '0.5 mg'], // por confirmar: Vademecum México, 009M2008 SSA
  ['med-ropinirol', 'Ropinirol', null, '1 mg'], // por confirmar
  ['med-ropinirol-5', 'Ropinirol', 'Requip', '5 mg'], // por confirmar: Vademecum México
  // CNIS 010.000.2640 a 2643 · LMR, 249M2009 SSA
  ['med-rotigotina-2', 'Rotigotina', 'Nubrenza', 'Parche de 2 mg en 24 horas'],
  ['med-rotigotina-4', 'Rotigotina', 'Nubrenza', 'Parche de 4 mg en 24 horas'],
  ['med-rotigotina-6', 'Rotigotina', 'Nubrenza', 'Parche de 6 mg en 24 horas'],
  ['med-rotigotina-8', 'Rotigotina', 'Nubrenza', 'Parche de 8 mg en 24 horas'],

  // Inhibidores de la MAO-B
  ['med-rasagilina', 'Rasagilina', 'Azilect', '1 mg'], // CNIS 010.000.5665.00 · LMR, 156M2006 SSA
  ['med-selegilina-5', 'Selegilina', 'Niar', '5 mg'], // CNIS 010.000.6115.00 · LMR, 052M96 SSA
  ['med-safinamida-50', 'Safinamida', 'Xadago', '50 mg'], // por confirmar: Vademecum México, 179M2026 SSA
  ['med-safinamida-100', 'Safinamida', 'Xadago', '100 mg'], // por confirmar: Vademecum México

  // Otros
  ['med-amantadina', 'Amantadina', 'PK-Merz', '100 mg'], // LMR, 027M2002 SSA
  ['med-biperideno-2', 'Biperideno', 'Akineton', '2 mg'], // CNIS 040.000.2652.00 · LMR, 47958 SSA
  ['med-biperideno-lp-4', 'Biperideno', 'Akineton Retard', '4 mg, liberación prolongada'], // LMR, 74405 SSA
  ['med-trihexifenidilo-5', 'Trihexifenidilo', 'Hipokinon', '5 mg'], // CNIS 040.000.2651.00 · LMR, 88043 SSA
];
