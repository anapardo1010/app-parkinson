import {
  acompanantesDe,
  avisadosDeRegistro,
  avisosPendientes,
  cambiarAvisoOff,
  contenidoCalma,
  contenidoPublicado,
  deshacerEstado,
  estadoActual,
  marcarAvisoVisto,
  prepararBase,
  registrarEstado,
  resumenOff,
} from '@/data/repositorio';
import {
  anticiparOff,
  calcularPatron,
  duracionLegible,
  minutosDesdeToma,
  offActivo,
  percentil,
} from '@/features/off/patron';
import { fechaISO, sumarDias } from '@/lib/fechas';
import type { Db } from '@/data/db/tipos';
import { crearDbPrueba } from './dbPrueba';
import { crearDbDemo } from './dbDemo';

jest.mock('expo-crypto', () => {
  const nodeCrypto = jest.requireActual('crypto');
  return {
    randomUUID: () => nodeCrypto.randomUUID(),
    CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
    digestStringAsync: async (_alg: string, texto: string) => nodeCrypto.createHash('sha256').update(texto).digest('hex'),
  };
});

describe('patrón de off (funciones puras)', () => {
  const tomas = ['2026-10-20T08:00', '2026-10-20T14:00', '2026-10-20T20:00'];

  it('mide desde la última toma anterior al off', () => {
    expect(minutosDesdeToma('2026-10-20T11:00', tomas)).toBe(180);
    expect(minutosDesdeToma('2026-10-20T14:00', tomas)).toBe(0);
    expect(minutosDesdeToma('2026-10-20T17:10', tomas)).toBe(190);
  });

  it('ignora un off sin toma en las 6 horas previas', () => {
    expect(minutosDesdeToma('2026-10-20T07:00', tomas)).toBeNull();
    expect(minutosDesdeToma('2026-10-21T03:00', tomas)).toBeNull();
  });

  it('calcula mediana y rango intercuartil', () => {
    expect(percentil([10, 20, 30, 40], 0.5)).toBe(25);
    const offs = ['11:00', '11:10', '10:50', '17:00', '17:20'].map((h) => `2026-10-20T${h}`);
    const patron = calcularPatron(offs, tomas);
    expect(patron).toMatchObject({ muestras: 5, mediana: 180, p25: 180, p75: 190 });
  });

  it('no muestra patrón con menos de 5 off', () => {
    expect(calcularPatron(['2026-10-20T11:00', '2026-10-20T17:00'], tomas)).toBeNull();
  });

  it('el off activo es el último cambio, aunque lleguen desordenados', () => {
    expect(offActivo([])).toBeNull();
    expect(
      offActivo([
        { id: 'b', estado: 'on', ocurridoEn: '2026-10-20T11:40' },
        { id: 'c', estado: 'off', ocurridoEn: '2026-10-20T17:00' },
        { id: 'a', estado: 'off', ocurridoEn: '2026-10-20T11:00' },
      ])?.id,
    ).toBe('c');
  });

  it('anticipa el off según la última toma y deja de avisar cuando pasa', () => {
    const patron = { muestras: 5, mediana: 180, p25: 170, p75: 195, minutos: [] };
    expect(anticiparOff(patron, '2026-10-20T14:00', '2026-10-20T15:00')).toEqual({ horaProbable: '2026-10-20T17:00', momento: 'antes' });
    expect(anticiparOff(patron, '2026-10-20T14:00', '2026-10-20T16:40')?.momento).toBe('cerca');
    expect(anticiparOff(patron, '2026-10-20T14:00', '2026-10-20T17:30')).toBeNull();
    expect(anticiparOff(null, '2026-10-20T14:00', '2026-10-20T15:00')).toBeNull();
  });

  it('escribe duraciones en palabras simples', () => {
    expect(duracionLegible(185)).toBe('3 h 5 min');
    expect(duracionLegible(180)).toBe('3 h');
    expect(duracionLegible(45)).toBe('45 min');
  });
});

describe('estado off en la base de datos', () => {
  let db: Db;
  const desde = fechaISO(sumarDias(new Date(), -29));
  const hasta = fechaISO(sumarDias(new Date(), 1));

  beforeEach(async () => {
    db = await crearDbDemo();
  });

  it('la semilla de María deja un patrón de unas 3 horas y nadie empieza en off', async () => {
    const r = await resumenOff(db, 'usr-maria', 'pac-maria', desde, hasta);
    expect(r.offs.length).toBeGreaterThanOrEqual(10);
    expect(r.patron).not.toBeNull();
    expect(r.patron!.mediana).toBeGreaterThan(140);
    expect(r.patron!.mediana).toBeLessThan(220);
    expect(await estadoActual(db, 'usr-maria', 'pac-maria')).toBeNull();
  });

  it('un off de María avisa a Juan (elegido) y no a Laura', async () => {
    const { id, avisados } = await registrarEstado(db, 'usr-maria', 'pac-maria', 'off');
    expect(avisados).toEqual(['Juan López']);
    expect(await avisadosDeRegistro(db, 'usr-maria', id)).toEqual(['Juan López']);
    const [aviso] = await avisosPendientes(db, 'usr-juan');
    expect(aviso).toMatchObject({ registroId: id, paciente: 'María', sigueEnOff: true });
    expect(await avisosPendientes(db, 'usr-laura')).toHaveLength(0);
    expect((await estadoActual(db, 'usr-laura', 'pac-maria'))?.id).toBe(id);
  });

  it('quien registra no se avisa a sí mismo y queda como observado', async () => {
    const { id, avisados } = await registrarEstado(db, 'usr-juan', 'pac-maria', 'off');
    expect(avisados).toEqual([]);
    expect(await avisosPendientes(db, 'usr-juan')).toHaveLength(0);
    expect((await estadoActual(db, 'usr-maria', 'pac-maria'))).toMatchObject({ id, fuente: 'observado' });
  });

  it('un acompañante de solo lectura no puede registrar un off', async () => {
    await expect(registrarEstado(db, 'usr-laura', 'pac-maria', 'off')).rejects.toThrow('No tiene permiso');
  });

  it('"ya me siento mejor" termina el off y el aviso lo refleja', async () => {
    await registrarEstado(db, 'usr-maria', 'pac-maria', 'off');
    await registrarEstado(db, 'usr-maria', 'pac-maria', 'on');
    expect(await estadoActual(db, 'usr-maria', 'pac-maria')).toBeNull();
    const [aviso] = await avisosPendientes(db, 'usr-juan');
    expect(aviso.sigueEnOff).toBe(false);
    await marcarAvisoVisto(db, 'usr-juan', aviso.id);
    expect(await avisosPendientes(db, 'usr-juan')).toHaveLength(0);
  });

  it('deshacer un off lo marca como eliminado y retira sus avisos, sin borrar', async () => {
    const { id } = await registrarEstado(db, 'usr-maria', 'pac-maria', 'off');
    await deshacerEstado(db, 'usr-maria', id);
    expect(await estadoActual(db, 'usr-maria', 'pac-maria')).toBeNull();
    expect(await avisosPendientes(db, 'usr-juan')).toHaveLength(0);
    const fila = await db.primero<{ eliminado_en: string | null }>('SELECT eliminado_en FROM registro_estado WHERE id = ?', [id]);
    expect(fila?.eliminado_en).not.toBeNull();
  });

  it('solo el paciente elige a quién avisar', async () => {
    await expect(cambiarAvisoOff(db, 'usr-juan', 'pac-maria', 'vin-laura', true)).rejects.toThrow('No tiene permiso');
    await cambiarAvisoOff(db, 'usr-maria', 'pac-maria', 'vin-laura', true);
    const lista = await acompanantesDe(db, 'usr-maria', 'pac-maria');
    expect(lista.filter((a) => a.avisarOff).map((a) => a.nombre)).toEqual(['Juan López', 'Laura López']);
    const { avisados } = await registrarEstado(db, 'usr-maria', 'pac-maria', 'off');
    expect(avisados).toEqual(['Juan López', 'Laura López']);
  });

  it('un acompañante retirado deja de ver sus avisos', async () => {
    await cambiarAvisoOff(db, 'usr-maria', 'pac-maria', 'vin-laura', true);
    await registrarEstado(db, 'usr-maria', 'pac-maria', 'off');
    await db.correr("UPDATE vinculo_acompanante SET estado_vinculo = 'retirado' WHERE id = 'vin-laura'");
    expect(await avisosPendientes(db, 'usr-laura')).toHaveLength(0);
  });

  it('el contenido de calma empieza por lo que no usa las manos y no aparece en Aprende', async () => {
    const calma = await contenidoCalma(db);
    expect(calma[0].tipo).toBe('respiracion');
    expect(calma.map((c) => c.tipo)).toContain('juego');
    const aprende = (await contenidoPublicado(db)).filter((c) => ['video', 'articulo', 'novedad'].includes(c.tipo));
    expect(aprende.some((c) => c.id.startsWith('calma-'))).toBe(false);
  });
});

describe('migración de una base que ya existía (versión 2)', () => {
  it('agrega el estado off sin perder datos ni sembrar personas nuevas', async () => {
    const db = await crearDbDemo();
    // Simula una base de antes: sin las tablas nuevas y en versión 2.
    await db.ejecutar('DROP TABLE aviso_acompanante; DROP TABLE registro_estado; DROP TABLE estado_motor;');
    await db.ejecutar('ALTER TABLE vinculo_acompanante DROP COLUMN avisar_off');
    await db.ejecutar('PRAGMA user_version = 2');
    const tomas = (await db.primero<{ n: number }>('SELECT COUNT(*) AS n FROM registro_toma'))!.n;
    const usuarios = (await db.primero<{ n: number }>('SELECT COUNT(*) AS n FROM usuario'))!.n;
    await prepararBase(db);
    const version = await db.primero<{ user_version: number }>('PRAGMA user_version');
    expect(version?.user_version).toBe(6);
    expect((await db.primero<{ n: number }>('SELECT COUNT(*) AS n FROM registro_toma'))!.n).toBe(tomas);
    expect((await db.primero<{ n: number }>('SELECT COUNT(*) AS n FROM usuario'))!.n).toBe(usuarios);
    expect(await resumenOff(db, 'usr-maria', 'pac-maria', fechaISO(sumarDias(new Date(), -29)), fechaISO(sumarDias(new Date(), 1)))).toBeTruthy();
  });
});
