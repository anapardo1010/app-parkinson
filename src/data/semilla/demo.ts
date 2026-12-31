import { idInstrumento, idOpcion, idPregunta, puntajeSimple } from '@/features/cuestionarios/definicion';
import { aFecha, fechaHoraISO, fechaISO, sumarDias } from '@/lib/fechas';
import type { Db, Valor } from '../db/tipos';
import { sembrarDatosBase } from './base';
import { sembrarEstadoOff } from './off';
import { crearAzar, insertar } from './utilidades';

/**
 * DATOS FICTICIOS. Ningún dato corresponde a una persona real.
 * Desde el spec 005b la app ya no los siembra: solo existen para las pruebas.
 */

/* ---------- Personas, tratamiento y registros ficticios ---------- */

export const DEMO = {
  maria: 'usr-maria',
  juan: 'usr-juan',
  laura: 'usr-laura',
  paciente: 'pac-maria',
  /** Persona que estrena la app: sin tratamiento, citas ni consentimientos. */
  rosa: 'usr-rosa',
  pacienteNuevo: 'pac-rosa',
} as const;

const HORARIOS: { prescripcion: string; horas: string[] }[] = [
  { prescripcion: 'presc-levodopa', horas: ['08:00', '14:00', '20:00'] },
  { prescripcion: 'presc-pramipexol', horas: ['08:00', '20:00'] },
  { prescripcion: 'presc-rasagilina', horas: ['08:00'] },
];

export async function sembrarDatosDemo(db: Db, hoy = new Date()) {
  const azar = crearAzar(42);
  const hace = (dias: number) => sumarDias(hoy, -dias);

  await sembrarDatosBase(db, hoy);

  // Personas
  await insertar(db, 'usuario', { id: DEMO.maria, auth_id: 'demo-maria', nombre: 'María López', correo: 'maria@ejemplo.demo' });
  await insertar(db, 'usuario', { id: DEMO.juan, auth_id: 'demo-juan', nombre: 'Juan López', correo: 'juan@ejemplo.demo' });
  await insertar(db, 'usuario', { id: DEMO.laura, auth_id: 'demo-laura', nombre: 'Laura López', correo: 'laura@ejemplo.demo' });
  await insertar(db, 'paciente', {
    id: DEMO.paciente,
    usuario_id: DEMO.maria,
    nombre_preferido: 'María',
    anio_nacimiento: 1956,
    sexo: 'F',
    estado_codigo: 'CDMX',
    anio_diagnostico: 2021,
  });
  await insertar(db, 'vinculo_acompanante', {
    id: 'vin-juan', paciente_id: DEMO.paciente, usuario_id: DEMO.juan,
    parentesco_codigo: 'hijo', permiso_codigo: 'ver_registrar', estado_vinculo: 'activo',
  });
  await insertar(db, 'vinculo_acompanante', {
    id: 'vin-laura', paciente_id: DEMO.paciente, usuario_id: DEMO.laura,
    parentesco_codigo: 'hija', permiso_codigo: 'solo_ver', estado_vinculo: 'activo',
  });

  // Prescripciones y horarios
  const inicio = fechaISO(hace(90));
  for (const { prescripcion, horas } of HORARIOS) {
    await insertar(db, 'prescripcion', {
      id: prescripcion,
      paciente_id: DEMO.paciente,
      medicamento_id: prescripcion.replace('presc-', 'med-'),
      dosis_cantidad: 1,
      unidad_codigo: 'tableta',
      fecha_inicio: inicio,
      registrado_por: DEMO.maria,
    });
    for (const hora of horas) {
      await insertar(db, 'horario_toma', {
        id: `hor-${prescripcion.replace('presc-', '')}-${hora.replace(':', '')}`,
        paciente_id: DEMO.paciente,
        prescripcion_id: prescripcion,
        hora,
      });
    }
  }

  // Dosis y registros de los últimos 30 días (más lo que va de hoy)
  const ahora = fechaHoraISO(hoy);
  for (let d = 30; d >= 0; d--) {
    const dia = fechaISO(hace(d));
    for (const { prescripcion, horas } of HORARIOS) {
      for (const hora of horas) {
        const horarioId = `hor-${prescripcion.replace('presc-', '')}-${hora.replace(':', '')}`;
        const programada = `${dia}T${hora}`;
        const dosisId = `dos-${horarioId}-${dia}`;
        await insertar(db, 'dosis_programada', {
          id: dosisId, paciente_id: DEMO.paciente, horario_toma_id: horarioId, fecha_hora_programada: programada,
        });
        if (programada > ahora) continue;
        // Las dosis de la última hora quedan pendientes para poder registrarlas en la demo.
        const base = aFecha(programada);
        if (d === 0 && hoy.getTime() - base.getTime() < 60 * 60000) continue;

        const r = azar();
        const quien = azar() < 0.2 ? DEMO.juan : DEMO.maria;
        const fuente = quien === DEMO.maria ? 'paciente' : 'observado';
        const minutos = (m: number) => fechaHoraISO(new Date(base.getTime() + m * 60000));
        let fila: Record<string, Valor> | null = null;
        if (r < 0.92) fila = { estado_toma_codigo: 'tomada', hora_real: minutos(Math.round(azar() * 30 - 10)) };
        else if (r < 0.955) fila = { estado_toma_codigo: 'tarde', hora_real: minutos(45 + Math.round(azar() * 75)) };
        else if (r < 0.99) {
          const m = azar();
          const motivo = m < 0.6 ? 'olvido' : m < 0.8 ? 'efectos' : m < 0.9 ? 'se_acabo' : 'otro';
          fila = { estado_toma_codigo: 'no_tomada', motivo_omision_codigo: motivo, hora_real: null };
        }
        if (fila) {
          await insertar(db, 'registro_toma', {
            id: `reg-${dosisId}`, paciente_id: DEMO.paciente, dosis_programada_id: dosisId,
            registrado_por: quien, fuente, ...fila,
          });
        }
      }
    }
  }

  // Ánimo diario: tendencia que mejora en las últimas dos semanas
  const animo = idInstrumento('animo-diario', 1);
  for (let d = 30; d >= 1; d--) {
    if (azar() < 0.1) continue;
    const tendencia = d > 14 ? 3 : 3.6 + (14 - d) * 0.04;
    const valor = Math.max(1, Math.min(5, Math.round(tendencia + (azar() - 0.5) * 1.6)));
    const aplicacionId = `apl-animo-${d}`;
    const momento = `${fechaISO(hace(d))}T21:00`;
    await insertar(db, 'aplicacion', {
      id: aplicacionId, instrumento_id: animo, paciente_id: DEMO.paciente,
      registrado_por: DEMO.maria, fuente: 'paciente', completado_en: momento, puntaje: valor,
    });
    await insertar(db, 'respuesta', {
      id: `${aplicacionId}-r1`, paciente_id: DEMO.paciente, aplicacion_id: aplicacionId,
      pregunta_id: idPregunta(animo, 1), valor_numerico: valor,
    });
  }

  // Síntomas semanales (provisional)
  const sintomas = idInstrumento('sintomas-semanal', 1);
  for (const [n, d] of [28, 21, 14, 7].entries()) {
    const aplicacionId = `apl-sintomas-${d}`;
    const valores = [2, 2, 1 + (n < 2 ? 1 : 0), 1].map((v) => Math.max(0, v - (azar() < 0.3 ? 1 : 0)));
    await insertar(db, 'aplicacion', {
      id: aplicacionId, instrumento_id: sintomas, paciente_id: DEMO.paciente,
      registrado_por: n % 2 ? DEMO.juan : DEMO.maria, fuente: n % 2 ? 'observado' : 'paciente',
      completado_en: `${fechaISO(hace(d))}T18:00`, puntaje: puntajeSimple(valores),
    });
    for (const [i, v] of valores.entries()) {
      await insertar(db, 'respuesta', {
        id: `${aplicacionId}-r${i + 1}`, paciente_id: DEMO.paciente, aplicacion_id: aplicacionId,
        pregunta_id: idPregunta(sintomas, i + 1), valor_numerico: v,
      });
    }
    const caida = idPregunta(sintomas, 5);
    await insertar(db, 'respuesta', {
      id: `${aplicacionId}-r5`, paciente_id: DEMO.paciente, aplicacion_id: aplicacionId,
      pregunta_id: caida, opcion_id: idOpcion(caida, 1), valor_numerico: 0,
    });
  }

  // Citas
  await insertar(db, 'cita', {
    id: 'cita-neuro', paciente_id: DEMO.paciente, especialidad_codigo: 'neurologia',
    medico: '[Nombre del médico]', lugar: '[Hospital o clínica]', fecha_hora: `${fechaISO(sumarDias(hoy, 3))}T10:00`,
    recordatorio_minutos: 1440, registrado_por: DEMO.juan,
  });
  await insertar(db, 'cita', {
    id: 'cita-psico', paciente_id: DEMO.paciente, especialidad_codigo: 'psicologia',
    medico: '[Nombre del especialista]', lugar: '[Consultorio]', fecha_hora: `${fechaISO(sumarDias(hoy, 12))}T17:00`,
    recordatorio_minutos: 1440, registrado_por: DEMO.maria,
  });

}

/**
 * Persona de "primer uso" (desde la versión 2 de la base). Sin consentimientos, sin tratamiento
 * y sin citas: sirve para enseñar cómo se ve la app al instalarla.
 * También agrega el cuestionario inicial de María, que en su historia ya contestó.
 */
export async function sembrarPrimerUso(db: Db, hoy = new Date()) {
  await insertar(db, 'usuario', { id: DEMO.rosa, auth_id: 'demo-rosa', nombre: 'Rosa Hernández', correo: 'rosa@ejemplo.demo' });
  await insertar(db, 'paciente', {
    id: DEMO.pacienteNuevo, usuario_id: DEMO.rosa, nombre_preferido: 'Rosa', anio_nacimiento: 1952, sexo: 'F', estado_codigo: 'PUE',
  });

  const perfil = idInstrumento('perfil-inicial', 1);
  const aplicacionId = 'apl-perfil-maria';
  await insertar(db, 'aplicacion', {
    id: aplicacionId, instrumento_id: perfil, paciente_id: DEMO.paciente, registrado_por: DEMO.maria, fuente: 'paciente',
    completado_en: `${fechaISO(sumarDias(hoy, -90))}T12:00`, puntaje: null,
  });
  // Opciones elegidas: "De 1 a 5 años", "Un familiar", "3 o 4"
  for (const [i, opcion] of [2, 2, 2].entries()) {
    const pregunta = idPregunta(perfil, i + 1);
    await insertar(db, 'respuesta', {
      id: `${aplicacionId}-r${i + 1}`, paciente_id: DEMO.paciente, aplicacion_id: aplicacionId,
      pregunta_id: pregunta, opcion_id: idOpcion(pregunta, opcion), valor_numerico: [1, 1, 3][i],
    });
  }
}

/** Todas las personas ficticias (María, Juan, Laura y Rosa) con su historial. Solo para pruebas. */
export async function sembrarDemo(db: Db, hoy = new Date()) {
  await sembrarDatosDemo(db, hoy);
  await sembrarPrimerUso(db, hoy);
  await sembrarEstadoOff(db, hoy);
}
