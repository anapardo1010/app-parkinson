import { buscarCuenta, canjearCodigo, crearCuenta, crearInvitacionNube, MENSAJES_CANJE, retirarVinculoNube } from '@/data/nube/cuenta';
import { ErrorNube } from '@/data/nube/errores';
import { CONSENTIMIENTO_INVESTIGACION_ACTIVO } from '@/config/investigacion';
import { contextoDeUsuario, estadoConsentimiento, guardarCuentaLocal, prepararBase } from '@/data/repositorio';
import type { Db } from '@/data/db/tipos';
import { crearDbPrueba } from './dbPrueba';
import { crearNubeSimulada } from './nubeSimulada';

jest.mock('expo-crypto', () => {
  const nodeCrypto = jest.requireActual('crypto');
  return {
    randomUUID: () => nodeCrypto.randomUUID(),
    CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
    digestStringAsync: async (_alg: string, texto: string) => nodeCrypto.createHash('sha256').update(texto).digest('hex'),
  };
});

const ANA = '11111111-1111-4111-8111-111111111111';
const LUIS = '22222222-2222-4222-8222-222222222222';
const ACEPTADO = '2026-12-31T16:00:00.000Z';
const datosAna = { authId: ANA, correo: 'ana@ejemplo.test', nombre: 'Ana', rol: 'paciente' as const, aviso: true, investigacion: false, aceptadoEn: ACEPTADO };

describe('cuenta en la nube', () => {
  it('sin fila en usuario la cuenta está a medias: buscarCuenta da null', async () => {
    const { cliente } = crearNubeSimulada();
    expect(await buscarCuenta(cliente, ANA)).toBeNull();
  });

  it('crear la cuenta de una persona con Parkinson crea usuario, paciente y el consentimiento del aviso', async () => {
    const { cliente, tablas } = crearNubeSimulada();
    const cuenta = await crearCuenta(cliente, datosAna);
    expect(tablas.usuario).toEqual([{ id: ANA, nombre: 'Ana', correo: 'ana@ejemplo.test' }]);
    expect(tablas.paciente).toHaveLength(1);
    expect(tablas.paciente[0]).toMatchObject({ usuario_id: ANA, nombre_preferido: 'Ana' });
    expect(tablas.consentimiento.map((c) => [c.tipo_consentimiento_codigo, c.documento_legal_id, c.otorgado, c.registrado_en, c.paciente_id])).toEqual([
      ['aviso_privacidad', 'doc-aviso-v1', true, ACEPTADO, null],
    ]);
    expect(cuenta.pacientePropio?.nombre_preferido).toBe('Ana');
    expect(cuenta.consentimientos).toHaveLength(1);
  });

  it('mientras el consentimiento de investigación está apagado, no se guarda aunque llegue en true (fase B del 013)', async () => {
    expect(CONSENTIMIENTO_INVESTIGACION_ACTIVO).toBe(false);
    const { cliente, tablas } = crearNubeSimulada();
    await crearCuenta(cliente, { ...datosAna, investigacion: true });
    expect(tablas.consentimiento.map((c) => c.tipo_consentimiento_codigo)).toEqual(['aviso_privacidad']);
  });

  it('al encenderlo, la persona con Parkinson guarda su decisión de investigación ligada a su paciente', async () => {
    const { cliente, tablas } = crearNubeSimulada();
    await crearCuenta(cliente, { ...datosAna, investigacion: true }, { investigacion: true });
    expect(tablas.consentimiento.map((c) => [c.tipo_consentimiento_codigo, c.documento_legal_id, c.otorgado])).toEqual([
      ['aviso_privacidad', 'doc-aviso-v1', true],
      ['investigacion', 'doc-investigacion-v1', true],
    ]);
    expect(tablas.consentimiento[1].paciente_id).toBe(tablas.paciente[0].id);
  });

  it('un acompañante no crea paciente ni consentimiento de investigación', async () => {
    const { cliente, tablas } = crearNubeSimulada();
    await crearCuenta(cliente, { ...datosAna, authId: LUIS, nombre: 'Luis', rol: 'acompanante', investigacion: true });
    expect(tablas.paciente ?? []).toHaveLength(0);
    expect(tablas.consentimiento.map((c) => c.tipo_consentimiento_codigo)).toEqual(['aviso_privacidad']);
  });

  it('repetir crearCuenta (se perdió la respuesta) no duplica usuario ni paciente', async () => {
    const { cliente, tablas } = crearNubeSimulada();
    await crearCuenta(cliente, datosAna);
    await crearCuenta(cliente, datosAna);
    expect(tablas.usuario).toHaveLength(1);
    expect(tablas.paciente).toHaveLength(1);
  });

  it('sin internet, buscarCuenta lanza ErrorNube sin_internet', async () => {
    const { cliente, fallarCon } = crearNubeSimulada();
    fallarCon({ name: 'AuthRetryableFetchError' });
    await expect(buscarCuenta(cliente, ANA)).rejects.toEqual(new ErrorNube('sin_internet'));
  });
});

describe('invitaciones en la nube', () => {
  it('crearInvitacionNube muestra el código en dos grupos de 3', async () => {
    const { cliente, rpc } = crearNubeSimulada();
    rpc.mockResolvedValueOnce({ data: [{ codigo: 'ABC234', expira_en: '2027-01-02T16:00:00+00:00' }], error: null });
    expect(await crearInvitacionNube(cliente, 'pac-1', 'ver_registrar')).toEqual({ codigo: 'ABC 234', expira: '2027-01-02T16:00:00+00:00' });
    expect(rpc).toHaveBeenCalledWith('crear_invitacion', { paciente_id: 'pac-1', permiso: 'ver_registrar' });
  });

  it('canjear un código vencido devuelve codigo_vencido con mensaje', async () => {
    const { cliente, rpc } = crearNubeSimulada();
    rpc.mockResolvedValueOnce({ data: [{ resultado: 'codigo_vencido', paciente_id: null, vinculo_id: null }], error: null });
    expect(await canjearCodigo(cliente, 'abc 234')).toEqual({ resultado: 'codigo_vencido', pacienteId: null });
    expect(rpc).toHaveBeenCalledWith('canjear_invitacion', { codigo: 'ABC234' });
    expect(MENSAJES_CANJE.codigo_vencido).toMatch(/venció/);
  });

  it('canjear sin internet devuelve sin_internet', async () => {
    const { cliente, rpc } = crearNubeSimulada();
    rpc.mockRejectedValueOnce(new TypeError('Network request failed'));
    expect((await canjearCodigo(cliente, 'ABC234')).resultado).toBe('sin_internet');
  });
});

describe('copia local de la cuenta', () => {
  let db: Db;
  beforeEach(async () => {
    db = await crearDbPrueba();
    await prepararBase(db);
  });

  it('la persona con Parkinson entra con su propio paciente y su aviso aceptado', async () => {
    const { cliente } = crearNubeSimulada();
    const cuenta = await crearCuenta(cliente, datosAna);
    await guardarCuentaLocal(db, cuenta);
    await guardarCuentaLocal(db, cuenta); // repetirla no duplica
    const ctx = await contextoDeUsuario(db, ANA);
    expect(ctx.nombre).toBe('Ana');
    expect(ctx.pacientes).toEqual([expect.objectContaining({ rol: 'paciente', nombre: 'Ana', puedeAdministrar: true })]);
    expect((await db.todos('SELECT id FROM usuario'))).toHaveLength(1);
    expect((await db.todos('SELECT id FROM consentimiento'))).toHaveLength(1);
    expect((await estadoConsentimiento(db, ANA)).aviso).toBe(true);
  });

  it('el acompañante ve a quien acompaña con su permiso', async () => {
    const { cliente } = crearNubeSimulada({
      usuario: [{ id: LUIS, nombre: 'Luis', correo: 'luis@ejemplo.test' }],
      paciente: [{ id: 'pac-ana', usuario_id: ANA, nombre_preferido: 'Ana', eliminado_en: null }],
      vinculo_acompanante: [
        { id: 'vin-1', paciente_id: 'pac-ana', usuario_id: LUIS, permiso_codigo: 'ver_registrar', parentesco_codigo: null, estado_vinculo: 'activo', eliminado_en: null },
        { id: 'vin-0', paciente_id: 'pac-ana', usuario_id: LUIS, permiso_codigo: 'solo_ver', parentesco_codigo: null, estado_vinculo: 'retirado', eliminado_en: null },
      ],
    });
    const cuenta = (await buscarCuenta(cliente, LUIS))!;
    expect(cuenta.pacientePropio).toBeNull();
    expect(cuenta.vinculos.map((v) => v.estado_vinculo).sort()).toEqual(['activo', 'retirado']);
    await guardarCuentaLocal(db, cuenta);
    const ctx = await contextoDeUsuario(db, LUIS);
    expect(ctx.pacientes).toEqual([expect.objectContaining({ pacienteId: 'pac-ana', rol: 'acompanante', nombre: 'Ana', puedeRegistrar: true, puedeAdministrar: false })]);
  });

  it('en un celular compartido, la paciente entra después de su acompañante y ve su propio paciente (revisión I-4)', async () => {
    await guardarCuentaLocal(db, {
      usuario: { id: LUIS, nombre: 'Luis', correo: null }, pacientePropio: null, consentimientos: [],
      vinculos: [{ id: 'vin-1', paciente_id: 'pac-ana', nombre_preferido: 'Ana', permiso_codigo: 'ver_registrar', parentesco_codigo: null, estado_vinculo: 'activo' }],
    });
    await guardarCuentaLocal(db, {
      usuario: { id: ANA, nombre: 'Ana', correo: null }, pacientePropio: { id: 'pac-ana', nombre_preferido: 'Ana' }, consentimientos: [], vinculos: [],
    });
    const ctx = await contextoDeUsuario(db, ANA);
    expect(ctx.pacientes).toEqual([expect.objectContaining({ pacienteId: 'pac-ana', rol: 'paciente', puedeAdministrar: true })]);
  });

  it('volver a entrar no devuelve el acceso a un acompañante que la paciente retiró en este celular (revisión I-5)', async () => {
    const luis = {
      usuario: { id: LUIS, nombre: 'Luis', correo: null }, pacientePropio: null, consentimientos: [],
      vinculos: [{ id: 'vin-1', paciente_id: 'pac-ana', nombre_preferido: 'Ana', permiso_codigo: 'ver_registrar', parentesco_codigo: null, estado_vinculo: 'activo' }],
    };
    await guardarCuentaLocal(db, luis);
    await db.correr("UPDATE vinculo_acompanante SET estado_vinculo = 'retirado' WHERE id = 'vin-1'");
    await guardarCuentaLocal(db, luis);
    expect((await contextoDeUsuario(db, LUIS)).pacientes).toHaveLength(0);
  });

  it('si la nube dice que el vínculo se retiró, el acompañante deja de ver a la persona (revisión I-5)', async () => {
    const vinculo = { id: 'vin-1', paciente_id: 'pac-ana', nombre_preferido: 'Ana', permiso_codigo: 'ver_registrar', parentesco_codigo: null, estado_vinculo: 'activo' };
    const luis = { usuario: { id: LUIS, nombre: 'Luis', correo: null }, pacientePropio: null, consentimientos: [], vinculos: [vinculo] };
    await guardarCuentaLocal(db, luis);
    await guardarCuentaLocal(db, { ...luis, vinculos: [{ ...vinculo, nombre_preferido: '', estado_vinculo: 'retirado' }] });
    expect((await contextoDeUsuario(db, LUIS)).pacientes).toHaveLength(0);
  });
});

describe('vínculos retirados en la nube (revisión I-5)', () => {
  it('buscarCuenta incluye los vínculos retirados aunque ya no se vea al paciente', async () => {
    const { cliente } = crearNubeSimulada({
      usuario: [{ id: LUIS, nombre: 'Luis', correo: null }],
      vinculo_acompanante: [{ id: 'vin-1', paciente_id: 'pac-ana', usuario_id: LUIS, permiso_codigo: 'ver_registrar', parentesco_codigo: null, estado_vinculo: 'retirado', eliminado_en: null }],
    });
    const cuenta = (await buscarCuenta(cliente, LUIS))!;
    expect(cuenta.vinculos).toEqual([expect.objectContaining({ id: 'vin-1', estado_vinculo: 'retirado' })]);
  });

  it('retirarVinculoNube marca el vínculo como retirado en la nube', async () => {
    const { cliente } = crearNubeSimulada();
    const llamadas: unknown[] = [];
    (cliente as unknown as { from: unknown }).from = () => ({
      update: (cambio: unknown) => ({ eq: async (col: string, v: unknown) => (llamadas.push([cambio, col, v]), { error: null }) }),
    });
    await retirarVinculoNube(cliente, 'vin-1');
    expect(llamadas).toEqual([[{ estado_vinculo: 'retirado' }, 'id', 'vin-1']]);
  });
});
