import { aFecha, fechaHoraISO, fechaISO } from '@/lib/fechas';
import type { Db } from '../db/tipos';
import { DEMO } from './demo';
import { crearAzar, insertar } from './utilidades';

/**
 * Estado off (spec 009) de las personas ficticias. Solo para pruebas.
 * El catálogo de estado motor y el contenido de calma están en base.ts.
 *  - María eligió que Juan reciba sus avisos; Laura no.
 *  - Off de María en sus 30 días: suelen llegar entre 2 h 45 min y 3 h 25 min después de las tomas
 *    de la mañana y de la tarde, para que en la demo se vea un patrón.
 */
export async function sembrarEstadoOff(db: Db, hoy = new Date()) {
  const azar = crearAzar(7);

  await db.correr("UPDATE vinculo_acompanante SET avisar_off = 1 WHERE id = 'vin-juan'");

  // Off después de las tomas de levodopa de las 8:00 y las 14:00 que se registraron como tomadas.
  const tomas = await db.todos<{ hora_real: string }>(
    `SELECT r.hora_real FROM registro_toma r
       JOIN dosis_programada d ON d.id = r.dosis_programada_id
       JOIN horario_toma h ON h.id = d.horario_toma_id
      WHERE r.paciente_id = ? AND h.prescripcion_id = 'presc-levodopa' AND h.hora IN ('08:00', '14:00')
        AND r.estado_toma_codigo IN ('tomada', 'tarde') AND r.hora_real IS NOT NULL AND r.eliminado_en IS NULL
      ORDER BY r.hora_real`,
    [DEMO.paciente],
  );
  const ahora = hoy.getTime();
  for (const [n, t] of tomas.entries()) {
    if (azar() >= 0.5) continue;
    const inicio = new Date(aFecha(t.hora_real).getTime() + Math.round(165 + azar() * 40) * 60000);
    const fin = new Date(inicio.getTime() + Math.round(35 + azar() * 40) * 60000);
    if (fin.getTime() > ahora - 10 * 60000) continue; // en la demo nadie empieza en off
    const quien = azar() < 0.15 ? DEMO.juan : DEMO.maria;
    const fuente = quien === DEMO.maria ? 'paciente' : 'observado';
    const off = `est-off-${n}`;
    await insertar(db, 'registro_estado', {
      id: off, paciente_id: DEMO.paciente, estado_motor_codigo: 'off', ocurrido_en: fechaHoraISO(inicio), registrado_por: quien, fuente,
    });
    await insertar(db, 'registro_estado', {
      id: `est-on-${n}`, paciente_id: DEMO.paciente, estado_motor_codigo: 'on', ocurrido_en: fechaHoraISO(fin), registrado_por: quien, fuente,
    });
    if (quien === DEMO.maria) {
      await insertar(db, 'aviso_acompanante', {
        id: `avi-${n}`, paciente_id: DEMO.paciente, usuario_id: DEMO.juan, registro_estado_id: off,
        enviado_en: fechaHoraISO(inicio), visto_en: fechaHoraISO(new Date(inicio.getTime() + 5 * 60000)),
      });
    }
  }
}
