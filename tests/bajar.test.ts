import { bajarPaciente } from '@/data/nube/bajar';
import { TABLAS_PACIENTE, TABLAS_REFERENCIA } from '@/data/nube/tablas';
import { agregarPrescripcion, dosisEnRango, entrarConCuenta, prepararBase, registrarToma } from '@/data/repositorio';
import type { Db } from '@/data/db/tipos';
import { fechaISO, sumarDias } from '@/lib/fechas';
import { crearDbPrueba } from './dbPrueba';
import { ANA, cuentaDeAna, PACIENTE } from './personasPrueba';
import { crearServidor } from './servidorEnMemoria';

jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('crypto').randomUUID() }));

const rango = [fechaISO(new Date()), fechaISO(sumarDias(new Date(), 3))] as const;
const cita = (i: number, extra = {}) => ({
  id: `cita-${String(i).padStart(4, '0')}`, paciente_id: PACIENTE, especialidad_codigo: 'neurologia', medico: null, lugar: null,
  fecha_hora: '2030-01-01T10:00', recordatorio_minutos: null, notas: null, registrado_por: ANA, ...extra,
});

describe('bajar (spec 005c)', () => {
  let db: Db;
  let s: ReturnType<typeof crearServidor>;
  const siempre = () => true;
  beforeEach(async () => {
    db = await crearDbPrueba();
    await prepararBase(db);
    await entrarConCuenta(db, cuentaDeAna());
    s = crearServidor();
  });

  it('todas las columnas que se bajan existen en el celular', async () => {
    for (const t of [...TABLAS_REFERENCIA, ...TABLAS_PACIENTE]) {
      const locales = (await db.todos<{ name: string }>(`PRAGMA table_info(${t.tabla})`)).map((c) => c.name);
      expect(locales).toEqual(expect.arrayContaining(t.columnas.split(', ')));
    }
  });

  it('trae más de una página y después solo lo nuevo', async () => {
    for (let i = 0; i < 1203; i++) s.poner('cita', cita(i));
    const nube = s.conectar(ANA);
    const espia = jest.spyOn(nube, 'pagina');
    const pasos: string[] = [];
    await bajarPaciente(db, nube, PACIENTE, siempre, (a) => pasos.push(a.nombre));
    expect(await db.primero('SELECT COUNT(*) AS n FROM cita')).toEqual({ n: 1203 });
    expect(espia.mock.calls.filter(([t]) => t === 'cita')).toHaveLength(3);
    expect(pasos).toHaveLength(TABLAS_PACIENTE.length);
    // Muy después: ya no entra en el traslape de 10 segundos.
    for (const c of s.tablas.cita) c.actualizado_en = String(c.actualizado_en).replace(/^\d{4}/, '2020');
    s.poner('cita', cita(5000));
    expect((await bajarPaciente(db, nube, PACIENTE, siempre)).filas).toBeLessThan(10);
    expect(await db.primero('SELECT COUNT(*) AS n FROM cita')).toEqual({ n: 1204 });
  });

  it('las marcas de la nube quedan en hora local, sin zona', async () => {
    s.poner('cita', cita(1, { creado_en: '2027-01-04T15:00:00.123456+00:00' }));
    await bajarPaciente(db, s.conectar(ANA), PACIENTE, siempre);
    const d = new Date('2027-01-04T15:00:00Z');
    const { creado_en } = (await db.primero<{ creado_en: string }>('SELECT creado_en FROM cita'))!;
    expect(creado_en).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/);
    expect(new Date(creado_en).getTime()).toBe(d.getTime());
  });

  it('un autor sin nombre (cuenta bloqueada) aparece como "Acompañante"', async () => {
    s.poner('cita', cita(1, { registrado_por: 'sin-nombre' }));
    await bajarPaciente(db, s.conectar(ANA), PACIENTE, siempre);
    expect(await db.primero("SELECT nombre FROM usuario WHERE id = 'sin-nombre'")).toEqual({ nombre: 'Acompañante' });
  });

  it('una fila que este celular todavía no puede guardar no detiene a las demás y se vuelve a pedir', async () => {
    s.poner('cita', cita(1, { especialidad_codigo: 'nueva' }));
    s.poner('cita', cita(2));
    const nube = s.conectar(ANA);
    await bajarPaciente(db, nube, PACIENTE, siempre);
    expect(await db.todos('SELECT id FROM cita')).toEqual([{ id: 'cita-0002' }]);
    await db.correr("INSERT INTO especialidad (codigo, etiqueta) VALUES ('nueva', 'Nueva')");
    await bajarPaciente(db, nube, PACIENTE, siempre);
    expect(await db.primero('SELECT COUNT(*) AS n FROM cita')).toEqual({ n: 2 });
  });

  it('si la nube cambió el id de una dosis, el celular lo adopta con sus registros y su cola', async () => {
    await agregarPrescripcion(db, ANA, PACIENTE, { medicamentoId: 'med-levodopa', cantidad: 1, unidad: 'tableta', horas: ['23:59'] });
    const [dosis] = await dosisEnRango(db, ANA, PACIENTE, ...rango);
    await registrarToma(db, ANA, dosis.id, 'tomada');
    const { horario_toma_id } = (await db.primero<{ horario_toma_id: string }>('SELECT horario_toma_id FROM dosis_programada'))!;
    s.poner('dosis_programada', { id: 'dosis-al-azar', paciente_id: PACIENTE, horario_toma_id, fecha_hora_programada: dosis.programada });
    await bajarPaciente(db, s.conectar(ANA), PACIENTE, siempre);
    expect((await dosisEnRango(db, ANA, PACIENTE, ...rango))[0]).toMatchObject({ id: 'dosis-al-azar', estado: 'tomada' });
    const { carga } = (await db.primero<{ carga: string }>("SELECT carga FROM cola_envio WHERE tabla = 'registro_toma'"))!;
    expect(JSON.parse(carga).dosis_programada_id).toBe('dosis-al-azar');
  });
});
