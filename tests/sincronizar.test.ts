import type { CuentaNube } from '@/data/nube/cuenta';
import { recordatoriosAlDia, sincronizar } from '@/data/nube/sincronizar';
import type { NubeDatos } from '@/data/nube/datos';
import {
  acompanantesDe, agregarCita, agregarPrescripcion, catalogoMedicamentos, guardarTelefono, citasProximas, contextoDeUsuario, deshacerRegistro, dosisEnRango, entrarConCuenta, prepararBase, registrarEstado, registrarToma,
  quitarRechazados, reintentarFallidos, resumenCola, retirarAcompanante, vaciarDatos,
} from '@/data/repositorio';
import type { Db } from '@/data/db/tipos';
import { fechaISO, sumarDias } from '@/lib/fechas';
import { crearDbPrueba } from './dbPrueba';
import { ANA, cuentaDeAna, cuentaDeLuis, LUIS, PACIENTE, VINCULO } from './personasPrueba';
import { crearServidor, Servidor } from './servidorEnMemoria';

jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('crypto').randomUUID() }));

const rango = [fechaISO(new Date()), fechaISO(sumarDias(new Date(), 3))] as const;
const n = async (db: Db, tabla: string) => (await db.primero<{ n: number }>(`SELECT COUNT(*) AS n FROM ${tabla}`))!.n;
const receta = { medicamentoId: 'med-levodopa', cantidad: 1, unidad: 'tableta', horas: ['23:58', '23:59'] };

async function celular(cuenta = cuentaDeAna()) {
  const db = await crearDbPrueba();
  await prepararBase(db);
  await entrarConCuenta(db, cuenta);
  return db;
}
const dosisDe = async (db: Db, yo: string) => dosisEnRango(db, yo, PACIENTE, ...rango);

describe('sincronizar (spec 005c)', () => {
  let s: Servidor;
  let ana: Db;
  let luis: Db;
  let nubeAna: NubeDatos;
  let nubeLuis: NubeDatos;
  beforeEach(async () => {
    s = crearServidor();
    ana = await celular();
    luis = await celular(cuentaDeLuis());
    nubeAna = s.conectar(ANA);
    nubeLuis = s.conectar(LUIS);
  });

  it('sin conexión se registra y se ve al instante; al volver se sube en orden', async () => {
    s.sinRed = true;
    await agregarPrescripcion(ana, ANA, PACIENTE, receta);
    const [dosis] = await dosisDe(ana, ANA);
    await registrarToma(ana, ANA, dosis.id, 'tomada');
    expect((await dosisDe(ana, ANA))[0].estado).toBe('tomada');
    expect((await sincronizar(ana, nubeAna, ANA)).estado).toBe('sin_internet');
    expect(await resumenCola(ana)).toMatchObject({ pendientes: 2, fallidos: 0 });
    s.sinRed = false;
    expect((await sincronizar(ana, nubeAna, ANA)).estado).toBe('ok');
    expect(Array.from(new Set(s.envios))).toEqual(['insertar prescripcion', 'insertar horario_toma', 'insertar dosis_programada', 'insertar registro_toma']);
    const r = await resumenCola(ana);
    expect(r).toMatchObject({ pendientes: 0, fallidos: 0, masAntiguo: null });
    expect(r.ultima).toMatch(/Z$/);
  });

  it('el teléfono que escribe Ana llega al celular de Luis, para llamarle desde un aviso (spec 015)', async () => {
    await guardarTelefono(ana, ANA, '222 123 4567');
    expect((await sincronizar(ana, nubeAna, ANA)).estado).toBe('ok');
    expect(s.tablas.usuario.find((u) => u.id === ANA)?.telefono).toBe('2221234567');
    expect((await sincronizar(luis, nubeLuis, LUIS)).estado).toBe('ok');
    const telefono = async (db: Db) => (await db.primero<{ telefono: string | null }>('SELECT telefono FROM usuario WHERE id = ?', [ANA]))?.telefono;
    expect(await telefono(luis)).toBe('2221234567');
    // Si Ana lo borra, también se borra en el celular de Luis.
    await guardarTelefono(ana, ANA, '');
    await sincronizar(ana, nubeAna, ANA);
    await sincronizar(luis, nubeLuis, LUIS);
    expect(await telefono(luis)).toBeNull();
  });

  it('si la nube todavía no sabe dar el teléfono, lo demás se sincroniza igual', async () => {
    s.sinTelefono = true;
    expect((await sincronizar(luis, nubeLuis, LUIS)).estado).toBe('ok');
  });

  it('si se pierde la respuesta, se reenvía sin duplicar ni avisar un error', async () => {
    await agregarPrescripcion(ana, ANA, PACIENTE, receta);
    s.perderRespuesta = true;
    expect((await sincronizar(ana, nubeAna, ANA)).estado).toBe('sin_internet');
    expect(await ana.primero('SELECT intentos, ultimo_error FROM cola_envio WHERE id = 1')).toEqual({ intentos: 1, ultimo_error: 'se perdió la respuesta' });
    expect((await sincronizar(ana, nubeAna, ANA)).estado).toBe('ok');
    expect(s.tablas.prescripcion).toHaveLength(1);
    expect(await resumenCola(ana)).toMatchObject({ pendientes: 0, fallidos: 0 });
    // Y otra vez todo, como si la app no recordara haberlo enviado.
    await ana.correr('UPDATE cola_envio SET enviado_en = NULL');
    await sincronizar(ana, nubeAna, ANA);
    expect(s.tablas.prescripcion).toHaveLength(1);
    expect(s.tablas.horario_toma).toHaveLength(2);
  });

  it('el acompañante registra desde su celular y Ana lo ve como observado, con su nombre', async () => {
    await agregarPrescripcion(ana, ANA, PACIENTE, receta);
    await sincronizar(ana, nubeAna, ANA);
    const r = await sincronizar(luis, nubeLuis, LUIS);
    expect(r).toMatchObject({ estado: 'ok', huboCambios: true, horariosDe: [PACIENTE] });
    const deLuis = await dosisDe(luis, LUIS);
    expect(deLuis.map((d) => d.id)).toEqual((await dosisDe(ana, ANA)).map((d) => d.id));
    await registrarToma(luis, LUIS, deLuis[0].id, 'tomada');
    await sincronizar(luis, nubeLuis, LUIS);
    expect(await sincronizar(ana, nubeAna, ANA)).toMatchObject({ estado: 'ok', horariosDe: [] });
    expect((await dosisDe(ana, ANA))[0]).toMatchObject({ estado: 'tomada', registradoPor: 'Luis', fuente: 'observado' });
  });

  it('dos celulares sin conexión generan las mismas dosis y no se duplican', async () => {
    await agregarPrescripcion(ana, ANA, PACIENTE, receta);
    await sincronizar(ana, nubeAna, ANA);
    const otro = await celular();
    await sincronizar(otro, s.conectar(ANA), ANA);
    expect((await dosisDe(otro, ANA)).map((d) => d.id)).toEqual((await dosisDe(ana, ANA)).map((d) => d.id));
    expect(s.tablas.dosis_programada).toHaveLength(await n(ana, 'dosis_programada'));
  });

  it('un rechazo por permiso marca el renglón, el resto sigue y se puede reintentar', async () => {
    await agregarPrescripcion(ana, ANA, PACIENTE, receta);
    await sincronizar(ana, nubeAna, ANA);
    await sincronizar(luis, nubeLuis, LUIS);
    const [dosis] = await dosisDe(luis, LUIS);
    const toma = await registrarToma(luis, LUIS, dosis.id, 'tomada');
    s.cambiar('vinculo_acompanante', VINCULO, { permiso_codigo: 'solo_ver' });
    // Algo propio, que sí se acepta, detrás de lo rechazado.
    await luis.correr("INSERT INTO cola_envio (usuario_id, paciente_id, tabla, registro_id, operacion, carga, creado_en) VALUES (?, ?, 'cita', 'cita-1', 'insertar', '{\"id\":\"cita-1\"}', 'x')", [LUIS, PACIENTE]);
    const insertar = nubeLuis.insertar;
    nubeLuis.insertar = async (tabla, fila) => (tabla === 'cita' ? undefined : insertar(tabla, fila));
    expect((await sincronizar(luis, nubeLuis, LUIS)).estado).toBe('ok');
    expect(await luis.primero('SELECT ultimo_error, enviado_en FROM cola_envio WHERE registro_id = ?', [toma])).toEqual({ ultimo_error: '42501', enviado_en: null });
    expect((await luis.primero<{ enviado_en: string }>("SELECT enviado_en FROM cola_envio WHERE registro_id = 'cita-1'"))!.enviado_en).not.toBeNull();
    expect(await resumenCola(luis)).toMatchObject({ pendientes: 0, fallidos: 1 });
    s.cambiar('vinculo_acompanante', VINCULO, { permiso_codigo: 'ver_registrar' });
    await reintentarFallidos(luis);
    await sincronizar(luis, nubeLuis, LUIS);
    expect(await resumenCola(luis)).toMatchObject({ pendientes: 0, fallidos: 0 });
    expect(s.tablas.registro_toma).toHaveLength(1);
  });

  it('quitar un registro rechazado lo descarta sin borrarlo: no se ve, no se cuenta ni se reintenta', async () => {
    await agregarPrescripcion(ana, ANA, PACIENTE, receta);
    await sincronizar(ana, nubeAna, ANA);
    await sincronizar(luis, nubeLuis, LUIS);
    const [dosis] = await dosisDe(luis, LUIS);
    s.cambiar('vinculo_acompanante', VINCULO, { permiso_codigo: 'solo_ver' });
    const toma = (await registrarToma(luis, LUIS, dosis.id, 'tomada')) as string;
    await sincronizar(luis, nubeLuis, LUIS);
    expect(await resumenCola(luis)).toMatchObject({ fallidos: 1 });
    expect(await quitarRechazados(luis, LUIS)).toEqual({ horariosDe: [] });
    expect(await resumenCola(luis)).toMatchObject({ pendientes: 0, fallidos: 0 });
    expect((await dosisDe(luis, LUIS))[0]).toMatchObject({ id: dosis.id, estado: null });
    // Sigue en el celular, marcado.
    expect((await luis.primero<{ eliminado_en: string }>('SELECT eliminado_en FROM registro_toma WHERE id = ?', [toma]))!.eliminado_en).not.toBeNull();
    expect((await luis.primero<{ descartado_en: string }>('SELECT descartado_en FROM cola_envio WHERE registro_id = ?', [toma]))!.descartado_en).toMatch(/Z$/);
    // Aunque recupere el permiso, no se envía.
    s.cambiar('vinculo_acompanante', VINCULO, { permiso_codigo: 'ver_registrar' });
    await reintentarFallidos(luis);
    await sincronizar(luis, nubeLuis, LUIS);
    expect(s.tablas.registro_toma ?? []).toHaveLength(0);
    expect((await dosisDe(luis, LUIS))[0].estado).toBeNull();
  });

  const aspirina = { otro: { nombre: 'Aspirina', presentacion: '100 mg' }, cantidad: 1, unidad: 'tableta', horas: ['23:59'] };

  it('un medicamento propio se agrega sin internet, sube antes que su prescripción y llega al acompañante (spec 022)', async () => {
    s.sinRed = true;
    await agregarPrescripcion(ana, ANA, PACIENTE, aspirina);
    await agregarCita(ana, ANA, PACIENTE, { especialidad: null, especialidadOtra: 'Cardiología', fechaHora: '2030-01-04T10:00', medico: null, lugar: null });
    expect((await sincronizar(ana, nubeAna, ANA)).estado).toBe('sin_internet');
    // Para la persona son dos registros: el medicamento y la cita.
    expect(await resumenCola(ana)).toMatchObject({ pendientes: 2, fallidos: 0 });
    s.sinRed = false;
    expect((await sincronizar(ana, nubeAna, ANA)).estado).toBe('ok');
    expect(s.envios.slice(0, 2)).toEqual(['insertar medicamento', 'insertar prescripcion']);
    expect(s.tablas.medicamento).toMatchObject([{ paciente_id: PACIENTE, nombre_generico: 'Aspirina', es_parkinson: false }]);
    expect(await sincronizar(luis, nubeLuis, LUIS)).toMatchObject({ estado: 'ok', horariosDe: [PACIENTE] });
    expect((await dosisDe(luis, LUIS))[0]).toMatchObject({ medicamento: 'Aspirina', presentacion: '100 mg', esParkinson: 0 });
    expect((await catalogoMedicamentos(luis, LUIS, PACIENTE)).filter((m) => m.propio)).toHaveLength(1);
    expect((await citasProximas(luis, LUIS, PACIENTE))[0].especialidad).toBe('Cardiología');
  });

  it('si la nube no acepta un medicamento propio, se quita con su prescripción, horarios y dosis (spec 022)', async () => {
    await sincronizar(luis, nubeLuis, LUIS);
    s.cambiar('vinculo_acompanante', VINCULO, { permiso_codigo: 'solo_ver' });
    await agregarPrescripcion(luis, LUIS, PACIENTE, aspirina);
    await sincronizar(luis, nubeLuis, LUIS);
    expect(await quitarRechazados(luis, LUIS)).toEqual({ horariosDe: [PACIENTE] });
    expect(await resumenCola(luis)).toMatchObject({ pendientes: 0, fallidos: 0 });
    expect(await dosisDe(luis, LUIS)).toEqual([]);
    expect((await catalogoMedicamentos(luis, LUIS, PACIENTE)).filter((m) => m.propio)).toEqual([]);
  });

  it('quitar un medicamento rechazado quita también sus horarios y dosis, y pide reprogramar', async () => {
    await sincronizar(luis, nubeLuis, LUIS);
    await agregarPrescripcion(luis, LUIS, PACIENTE, receta);
    s.cambiar('vinculo_acompanante', VINCULO, { permiso_codigo: 'solo_ver' });
    await sincronizar(luis, nubeLuis, LUIS);
    expect(await dosisDe(luis, LUIS)).not.toHaveLength(0);
    expect(await quitarRechazados(luis, LUIS)).toEqual({ horariosDe: [PACIENTE] });
    expect(await dosisDe(luis, LUIS)).toHaveLength(0);
    expect(await resumenCola(luis)).toMatchObject({ pendientes: 0, fallidos: 0 });
    expect(await n(luis, 'prescripcion')).toBe(1);
  });

  it('quitar un cambio rechazado conserva el registro que sí está en la nube', async () => {
    await agregarPrescripcion(ana, ANA, PACIENTE, receta);
    const [dosis] = await dosisDe(ana, ANA);
    await registrarToma(ana, ANA, dosis.id, 'tomada');
    await sincronizar(ana, nubeAna, ANA);
    await sincronizar(luis, nubeLuis, LUIS);
    await deshacerRegistro(luis, LUIS, dosis.id);
    s.cambiar('vinculo_acompanante', VINCULO, { permiso_codigo: 'solo_ver' });
    await sincronizar(luis, nubeLuis, LUIS);
    await quitarRechazados(luis, LUIS);
    expect(await resumenCola(luis)).toMatchObject({ fallidos: 0 });
    expect((await dosisDe(luis, LUIS))[0].estado).toBe('tomada');
  });

  it('un cambio que la nube no aceptó (0 filas) queda como fallido y vuelve el valor de la nube', async () => {
    await agregarPrescripcion(ana, ANA, PACIENTE, receta);
    const [dosis] = await dosisDe(ana, ANA);
    await registrarToma(ana, ANA, dosis.id, 'tomada');
    await sincronizar(ana, nubeAna, ANA);
    await sincronizar(luis, nubeLuis, LUIS);
    await deshacerRegistro(luis, LUIS, dosis.id);
    s.cambiar('vinculo_acompanante', VINCULO, { permiso_codigo: 'solo_ver' });
    await sincronizar(luis, nubeLuis, LUIS);
    expect(await resumenCola(luis)).toMatchObject({ fallidos: 1 });
    expect((await dosisDe(luis, LUIS))[0].estado).toBe('tomada');
  });

  it('si lo retiraron y volvió a entrar antes de sincronizar, igual se vacía y se le avisa', async () => {
    await agregarPrescripcion(ana, ANA, PACIENTE, receta);
    await sincronizar(ana, nubeAna, ANA);
    await sincronizar(luis, nubeLuis, LUIS);
    s.cambiar('vinculo_acompanante', VINCULO, { estado_vinculo: 'retirado' });
    await entrarConCuenta(luis, await nubeLuis.cuenta(LUIS) as CuentaNube);
    expect((await sincronizar(luis, nubeLuis, LUIS)).retirados).toEqual([{ pacienteId: PACIENTE, nombre: 'Ana' }]);
    for (const t of ['paciente', 'prescripcion', 'dosis_programada']) expect([t, await n(luis, t)]).toEqual([t, 0]);
  });

  it('si la bajada se corta después de los horarios, la siguiente vuelta todavía pide reprogramar', async () => {
    await agregarPrescripcion(ana, ANA, PACIENTE, receta);
    await sincronizar(ana, nubeAna, ANA);
    s.alPedir = async (que) => {
      s.sinRed = que === 'pagina cita';
    };
    expect((await sincronizar(luis, nubeLuis, LUIS)).estado).toBe('sin_internet');
    s.alPedir = async () => {};
    s.sinRed = false;
    expect((await sincronizar(luis, nubeLuis, LUIS)).horariosDe).toEqual([PACIENTE]);
    // Sigue pendiente hasta que el celular confirma que ya los programó.
    expect((await sincronizar(luis, nubeLuis, LUIS)).horariosDe).toEqual([PACIENTE]);
    await recordatoriosAlDia(luis, PACIENTE);
    expect((await sincronizar(luis, nubeLuis, LUIS)).horariosDe).toEqual([]);
  });

  it('si solo se rechazó una parte de un registro, no dice que todo está guardado', async () => {
    await ana.correr("INSERT INTO cola_envio (usuario_id, tabla, registro_id, operacion, carga, creado_en, fallido_en) VALUES (?, 'horario_toma', 'h', 'insertar', '{}', 'x', 'x')", [ANA]);
    expect(await resumenCola(ana)).toMatchObject({ fallidos: 1 });
  });

  it('lo que registró otra cuenta en este celular no se sube a nombre de quien entró', async () => {
    await ana.correr("INSERT INTO cola_envio (usuario_id, paciente_id, tabla, registro_id, operacion, carga, creado_en) VALUES (?, ?, 'cita', 'x', 'insertar', '{}', 'x')", [LUIS, PACIENTE]);
    await sincronizar(ana, nubeAna, ANA);
    expect(s.envios).toEqual([]);
  });

  it('la bajada no pisa un cambio local que todavía no se sube', async () => {
    await agregarPrescripcion(ana, ANA, PACIENTE, receta);
    const [dosis] = await dosisDe(ana, ANA);
    await registrarToma(ana, ANA, dosis.id, 'tomada');
    await sincronizar(ana, nubeAna, ANA);
    // Mientras baja, la persona deshace el registro.
    s.cambiar('registro_toma', String(s.tablas.registro_toma[0].id), {});
    s.alPedir = async (que) => {
      if (que !== 'pagina registro_toma') return;
      s.alPedir = async () => {};
      await deshacerRegistro(ana, ANA, dosis.id);
    };
    await sincronizar(ana, nubeAna, ANA);
    expect((await dosisDe(ana, ANA))[0].estado).toBeNull();
    await sincronizar(ana, nubeAna, ANA);
    expect(s.tablas.registro_toma[0].eliminado_en).not.toBeNull();
  });

  it('Ana ve y retira a quien se unió desde otro celular; el celular de él se vacía', async () => {
    await agregarPrescripcion(ana, ANA, PACIENTE, receta);
    await sincronizar(ana, nubeAna, ANA);
    await sincronizar(luis, nubeLuis, LUIS);
    expect(await n(luis, 'prescripcion')).toBe(1);
    expect((await acompanantesDe(ana, ANA, PACIENTE)).map((a) => a.nombre)).toEqual(['Luis']);
    await retirarAcompanante(ana, ANA, PACIENTE, VINCULO);
    await sincronizar(ana, nubeAna, ANA);
    expect(s.tablas.vinculo_acompanante[0].estado_vinculo).toBe('retirado');
    const r = await sincronizar(luis, nubeLuis, LUIS);
    expect(r).toMatchObject({ estado: 'ok', retirados: [{ pacienteId: PACIENTE, nombre: 'Ana' }] });
    for (const t of ['paciente', 'prescripcion', 'horario_toma', 'dosis_programada', 'cola_envio']) expect([t, await n(luis, t)]).toEqual([t, 0]);
    expect((await contextoDeUsuario(luis, LUIS)).pacientes).toEqual([]);
  });

  it('con la cuenta bloqueada deja de sincronizar y vacía el celular', async () => {
    await agregarPrescripcion(ana, ANA, PACIENTE, receta);
    s.bloqueadas.add(ANA);
    expect((await sincronizar(ana, nubeAna, ANA)).estado).toBe('bloqueada');
    expect(s.envios).toEqual([]);
    for (const t of ['usuario', 'paciente', 'prescripcion', 'cola_envio']) expect([t, await n(ana, t)]).toEqual([t, 0]);
  });

  it('sin sesión vigente (o de otra cuenta) no sube ni marca nada', async () => {
    await agregarPrescripcion(ana, ANA, PACIENTE, receta);
    expect((await sincronizar(ana, s.conectar(ANA, { sesion: null }), ANA)).estado).toBe('sin_sesion');
    expect((await sincronizar(ana, s.conectar(LUIS), ANA)).estado).toBe('sin_sesion');
    expect(s.envios).toEqual([]);
    expect(await resumenCola(ana)).toMatchObject({ pendientes: 1, fallidos: 0 });
  });

  it('cerrar sesión a medio camino: nada se escribe después de vaciar', async () => {
    await agregarPrescripcion(ana, ANA, PACIENTE, receta);
    await sincronizar(ana, nubeAna, ANA);
    const otro = await celular();
    let dentro = true;
    s.alPedir = async (que) => {
      if (que !== 'pagina horario_toma' || !dentro) return;
      dentro = false;
      await vaciarDatos(otro);
    };
    expect((await sincronizar(otro, s.conectar(ANA), ANA, { seguir: () => dentro })).estado).toBe('cancelada');
    for (const t of ['usuario', 'paciente', 'prescripcion', 'horario_toma', 'estado_sincronizacion']) expect([t, await n(otro, t)]).toEqual([t, 0]);
  });

  it('un off de Ana le llega a Luis como aviso', async () => {
    await sincronizar(ana, nubeAna, ANA);
    await ana.correr('UPDATE vinculo_acompanante SET avisar_off = 1');
    await registrarEstado(ana, ANA, PACIENTE, 'off');
    await sincronizar(ana, nubeAna, ANA);
    await sincronizar(luis, nubeLuis, LUIS);
    expect(await n(luis, 'aviso_acompanante')).toBe(1);
  });

  it('un renglón enviado hace más de 7 días se borra de la cola', async () => {
    await agregarPrescripcion(ana, ANA, PACIENTE, receta);
    await sincronizar(ana, nubeAna, ANA);
    await ana.correr("UPDATE cola_envio SET enviado_en = '2020-01-01T00:00:00.000Z' WHERE id = 1");
    await sincronizar(ana, nubeAna, ANA);
    expect(await ana.primero('SELECT id FROM cola_envio WHERE id = 1')).toBeNull();
  });
});
