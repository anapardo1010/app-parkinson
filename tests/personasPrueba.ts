import type { CuentaNube } from '@/data/nube/cuenta';
import type { Db } from '@/data/db/tipos';

/** Personas ficticias con ids de verdad (uuid) para las pruebas de sincronización (spec 005c). */
export const ANA = '11111111-1111-4111-8111-111111111111';
export const LUIS = '22222222-2222-4222-8222-222222222222';
export const PACIENTE = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const VINCULO = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

/** La cuenta de Ana, que tiene Parkinson. */
export const cuentaDeAna = (): CuentaNube => ({
  usuario: { id: ANA, nombre: 'Ana', correo: 'ana@ejemplo.test' },
  pacientePropio: { id: PACIENTE, nombre_preferido: 'Ana' }, vinculos: [], consentimientos: [],
});

/** Deja a Luis como acompañante en el celular de Ana, como si ya hubiera llegado en la bajada. */
export async function conLuis(db: Db) {
  await db.correr("INSERT INTO usuario (id, nombre) VALUES (?, 'Luis')", [LUIS]);
  await db.correr(
    "INSERT INTO vinculo_acompanante (id, paciente_id, usuario_id, permiso_codigo, estado_vinculo) VALUES (?, ?, ?, 'ver_registrar', 'activo')",
    [VINCULO, PACIENTE, LUIS],
  );
}

export const cuentaDeLuis = (permiso: 'ver_registrar' | 'solo_ver' = 'ver_registrar'): CuentaNube => ({
  usuario: { id: LUIS, nombre: 'Luis', correo: 'luis@ejemplo.test' }, pacientePropio: null, consentimientos: [],
  vinculos: [{ id: VINCULO, paciente_id: PACIENTE, nombre_preferido: 'Ana', permiso_codigo: permiso, parentesco_codigo: null, estado_vinculo: 'activo' }],
});
