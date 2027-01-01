import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { AccesoDenegado } from '@/features/permisos/permisos';
import { enlaceLlamar, enlaceMapa, textoVerificado } from '@/features/directorio/enlaces';
import { ErrorDatos } from '@/data/nube/datos';
import { sincronizar } from '@/data/nube/sincronizar';
import {
  contactosDirectorio, deshacerReporte, entrarConCuenta, estadoInicialDirectorio, estadosDirectorio, prepararBase, reportarContacto, resumenCola, sugerirContacto,
} from '@/data/repositorio';
import { CONTACTOS } from '@/data/semilla/directorio';
import type { Db } from '@/data/db/tipos';
import { crearDbPrueba } from './dbPrueba';
import { ANA, cuentaDeAna, LUIS, PACIENTE } from './personasPrueba';
import { crearServidor, Servidor } from './servidorEnMemoria';

jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('crypto').randomUUID() }));

const DEL_EQUIPO = ['Casa del Abue', 'Hospital Ángeles Puebla', 'Hospital Puebla', 'CHRISTUS MUGUERZA Hospital UPAEP', 'Clínica Médica UPAEP'];
const COLUMNAS = 'id, categoria_codigo, nombre, descripcion, telefono, horario, estado_codigo, sitio_web, direccion, verificado_en, estado_publicacion';

describe('directorio (spec 014)', () => {
  let db: Db;
  let s: Servidor;
  beforeEach(async () => {
    db = await crearDbPrueba();
    await prepararBase(db);
    await entrarConCuenta(db, cuentaDeAna());
    s = crearServidor();
  });
  const sincroniza = () => sincronizar(db, s.conectar(ANA), ANA);
  const enNube = (c: (typeof CONTACTOS)[number], cambios = {}) => ({ ...c, ...cambios });

  it('solo muestra los publicados: los 5 del equipo, sin fecha de verificación inventada', async () => {
    const contactos = await contactosDirectorio(db, 'PUE');
    expect(contactos.map((c) => c.nombre).sort()).toEqual([...DEL_EQUIPO].sort());
    expect(contactos.every((c) => c.verificado_en === null)).toBe(true);
    expect(CONTACTOS.filter((c) => c.estado_publicacion === 'revisado')).toHaveLength(10);
    expect(await contactosDirectorio(db, 'JAL')).toEqual([]);
  });

  it('cada contacto de la semilla tiene su fuente en fuentes.md', () => {
    const fuentes = readFileSync(join(__dirname, '../specs/014-directorio/fuentes.md'), 'utf8');
    for (const c of CONTACTOS) {
      const seccion = fuentes.split(/^### /m).find((x) => x.includes(`\`${c.id}\``));
      expect([c.id, seccion && /https:\/\//.test(seccion)]).toEqual([c.id, true]);
      if (c.telefono) expect(seccion).toContain(c.telefono);
      if (c.direccion) expect(seccion).toContain(c.direccion);
    }
  });

  it('las migraciones de Supabase dejan los mismos contactos que la semilla', async () => {
    const nube = await crearDbPrueba();
    await prepararBase(nube);
    await nube.ejecutar('DELETE FROM contacto_directorio');
    const carpeta = join(__dirname, '../supabase/migrations');
    for (const archivo of readdirSync(carpeta).sort()) {
      const sql = readFileSync(join(carpeta, archivo), 'utf8');
      for (const [sentencia] of sql.matchAll(/^(insert into|update) public\.contacto_directorio\b[^;]*;/gm)) await nube.ejecutar(sentencia.replace('public.', ''));
    }
    const leer = (d: Db) => d.todos(`SELECT ${COLUMNAS} FROM contacto_directorio WHERE eliminado_en IS NULL ORDER BY id`);
    expect(await leer(nube)).toEqual(await leer(db));
  });

  it('los estados empiezan con Puebla y sigue el resto en orden', async () => {
    const estados = await estadosDirectorio(db);
    expect(estados).toHaveLength(32);
    expect(estados.slice(0, 3).map((e) => e.etiqueta)).toEqual(['Puebla', 'Aguascalientes', 'Baja California']);
  });

  it('empieza en el estado del perfil, o en Puebla si no hay, y solo para quien puede verlo', async () => {
    expect(await estadoInicialDirectorio(db, ANA, PACIENTE)).toBe('PUE');
    await db.correr("UPDATE paciente SET estado_codigo = 'JAL' WHERE id = ?", [PACIENTE]);
    expect(await estadoInicialDirectorio(db, ANA, PACIENTE)).toBe('JAL');
    await expect(estadoInicialDirectorio(db, 'otra-persona', PACIENTE)).rejects.toThrow(AccesoDenegado);
  });

  it('un contacto nuevo, corregido o retirado en la nube llega al celular', async () => {
    const [primero, segundo] = CONTACTOS.filter((c) => c.estado_publicacion === 'publicado');
    const revisado = CONTACTOS.find((c) => c.estado_publicacion === 'revisado')!;
    s.poner('contacto_directorio', enNube(primero, { telefono: '222 000 0000', verificado_en: '2027-01-12' }));
    s.poner('contacto_directorio', enNube(segundo, { eliminado_en: '2027-01-12T15:00:00+00:00' }));
    s.poner('contacto_directorio', enNube(revisado, { estado_publicacion: 'publicado' }));
    s.poner('contacto_directorio', enNube(primero, { id: 'dir-nuevo', nombre: 'Lugar nuevo' }));
    expect((await sincroniza()).estado).toBe('ok');
    const contactos = await contactosDirectorio(db, 'PUE');
    expect(contactos.find((c) => c.id === primero.id)).toMatchObject({ telefono: '222 000 0000', verificado_en: '2027-01-12' });
    const ids = contactos.map((c) => c.id);
    expect(ids).not.toContain(segundo.id);
    expect(ids).toEqual(expect.arrayContaining([revisado.id, 'dir-nuevo']));
  });

  it('si la nube no puede dar el directorio, los datos de salud bajan igual', async () => {
    s.poner('cita', {
      id: 'cita-1', paciente_id: PACIENTE, especialidad_codigo: 'neurologia', medico: null, lugar: null, fecha_hora: '2030-01-01T10:00',
      recordatorio_minutos: null, notas: null, registrado_por: ANA,
    });
    s.alPedir = async (que) => {
      if (que === 'pagina contacto_directorio') throw new ErrorDatos('rechazo', '42703 column does not exist');
    };
    expect((await sincroniza()).estado).toBe('ok');
    expect(await db.todos('SELECT id FROM cita')).toEqual([{ id: 'cita-1' }]);
    expect(await contactosDirectorio(db, 'PUE')).toHaveLength(5);
  });

  it('un reporte se guarda sin conexión, con o sin comentario, y sube al reconectar a nombre de quien lo hizo', async () => {
    s.sinRed = true;
    await reportarContacto(db, ANA, CONTACTOS[0].id, '  El número ya no existe  ');
    await reportarContacto(db, ANA, CONTACTOS[1].id, '   ');
    await sincroniza();
    expect((await resumenCola(db)).pendientes).toBe(2);
    s.sinRed = false;
    expect((await sincroniza()).estado).toBe('ok');
    expect(s.tablas.reporte_contacto).toMatchObject([
      { contacto_id: CONTACTOS[0].id, usuario_id: ANA, comentario: 'El número ya no existe' },
      { contacto_id: CONTACTOS[1].id, usuario_id: ANA, comentario: null },
    ]);
    expect(await resumenCola(db)).toMatchObject({ pendientes: 0, fallidos: 0 });
  });

  it('se puede sugerir un lugar en un estado sin contactos, y hace falta escribir cuál', async () => {
    await sugerirContacto(db, ANA, 'JAL', 'Hospital Civil');
    await expect(sugerirContacto(db, ANA, 'JAL', '  ')).rejects.toThrow();
    await sincroniza();
    expect(s.tablas.reporte_contacto).toMatchObject([{ contacto_id: null, estado_codigo: 'JAL', comentario: 'Hospital Civil' }]);
  });

  it('un reporte se deshace sin borrarlo, también en la nube, y solo por su autor', async () => {
    const id = await reportarContacto(db, ANA, CONTACTOS[0].id, '');
    await sincroniza();
    await expect(deshacerReporte(db, LUIS, id)).rejects.toThrow();
    await deshacerReporte(db, ANA, id);
    expect((await sincroniza()).estado).toBe('ok');
    expect(s.tablas.reporte_contacto[0].eliminado_en).toBeTruthy();
    expect((await db.primero<{ eliminado_en: string }>('SELECT eliminado_en FROM reporte_contacto'))?.eliminado_en).toBeTruthy();
    expect((await resumenCola(db)).fallidos).toBe(0);
  });
});

describe('enlaces del directorio (spec 014)', () => {
  it('llama al número sin espacios ni extensión', () => {
    expect(enlaceLlamar('222 242 2515')).toBe('tel:2222422515');
    expect(enlaceLlamar('222 309 9435, ext. 7794')).toBe('tel:2223099435');
    expect(enlaceLlamar('911')).toBe('tel:911');
  });

  it('abre el mapa de cada sistema con nombre y dirección', () => {
    const q = 'Hospital%20Puebla%2C%20Calle%201%20%26%202';
    expect(enlaceMapa('Hospital Puebla', 'Calle 1 & 2', 'android')).toBe(`geo:0,0?q=${q}`);
    expect(enlaceMapa('Hospital Puebla', 'Calle 1 & 2', 'ios')).toBe(`https://maps.apple.com/?q=${q}`);
    expect(enlaceMapa('Hospital Puebla', 'Calle 1 & 2', 'web')).toBe(`https://www.google.com/maps/search/?api=1&query=${q}`);
  });

  it('dice cuándo se verificó, o que falta', () => {
    expect(textoVerificado('2027-01-12')).toBe('Verificado el 12 de enero de 2027');
    expect(textoVerificado(null)).toBe('Falta confirmar por teléfono');
  });
});
