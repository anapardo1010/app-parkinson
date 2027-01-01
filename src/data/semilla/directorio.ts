import type { Db } from '../db/tipos';
import { insertar } from './utilidades';

export type ContactoSemilla = {
  id: string; categoria_codigo: string; nombre: string; descripcion: string | null; telefono: string | null; horario: string | null;
  direccion: string | null; estado_codigo: string; sitio_web: string | null; verificado_en: string | null;
  estado_publicacion: 'revisado' | 'publicado';
};

const contacto = (c: Pick<ContactoSemilla, 'id' | 'categoria_codigo' | 'nombre'> & Partial<ContactoSemilla>): ContactoSemilla => ({
  descripcion: null, telefono: null, horario: null, direccion: null, sitio_web: null, estado_codigo: 'PUE',
  // Nadie ha llamado todavía: la fecha se pone al confirmarlo (specs/014-directorio/verificar.md).
  verificado_en: null, estado_publicacion: 'revisado', ...c,
});

/**
 * Directorio de Puebla (spec 014). De dónde sale cada dato: specs/014-directorio/fuentes.md. Lo que la fuente no dice
 * queda vacío. Los mismos contactos van en Supabase (migración del directorio); una prueba compara los dos.
 * La app solo muestra los publicados: los 5 que dio el equipo.
 */
export const CONTACTOS: ContactoSemilla[] = [
  contacto({
    id: 'dir-pue-casa-abue', categoria_codigo: 'estancia', nombre: 'Casa del Abue', estado_publicacion: 'publicado',
    descripcion: 'Centro del DIF para personas mayores: consultas médicas, actividad física, talleres y comedor. El DIF también publica el teléfono 222 242 3145.',
    telefono: '222 242 2515', horario: 'Lunes a viernes, 8:00 a 16:00', direccion: 'Calle 11 Norte 1810, Col. El Tamborcito, Puebla',
    sitio_web: 'https://difestatal.puebla.gob.mx/casas-de-asistencia/casa-del-abue',
  }),
  contacto({
    id: 'dir-pue-angeles', categoria_codigo: 'hospital', nombre: 'Hospital Ángeles Puebla', estado_publicacion: 'publicado',
    descripcion: 'Hospital privado. Tiene neurología.',
    telefono: '222 303 6600', horario: 'Hospital: todos los días, las 24 horas. Consulta de neurología: pregunte antes de ir.', direccion: 'Av. Kepler 2143, Reserva Territorial Atlixcáyotl, 72190 Puebla', sitio_web: 'https://hospitalangeles.com/puebla',
  }),
  contacto({
    id: 'dir-pue-hospital-puebla', categoria_codigo: 'hospital', nombre: 'Hospital Puebla', estado_publicacion: 'publicado',
    descripcion: 'Hospital privado.',
    telefono: '222 594 0600', direccion: 'Privada de las Ramblas 4, Desarrollo Atlixcáyotl, 72197 Puebla', sitio_web: 'https://www.hospitalpuebla.com.mx/',
  }),
  contacto({
    id: 'dir-pue-christus-upaep', categoria_codigo: 'hospital', nombre: 'CHRISTUS MUGUERZA Hospital UPAEP', estado_publicacion: 'publicado',
    descripcion: 'Hospital privado.',
    telefono: '222 229 8100', direccion: 'Av. 5 Poniente 715, Centro, 72000 Puebla', sitio_web: 'https://christusmuguerza.com.mx/hospital-upaep/',
  }),
  contacto({
    id: 'dir-pue-clinica-upaep', categoria_codigo: 'hospital', nombre: 'Clínica Médica UPAEP', estado_publicacion: 'publicado',
    descripcion: 'Clínica universitaria abierta al público. Tiene neurología y geriatría, con cita.',
    telefono: '222 309 9435, ext. 7794', sitio_web: 'https://upaep.mx/csi/clinica-medica',
  }),

  // Por verificar por teléfono. No se muestran.
  contacto({
    id: 'dir-pue-casa-abue-sur', categoria_codigo: 'estancia', nombre: 'Casa del Abue Sur',
    descripcion: 'Centro del DIF para personas mayores: actividad física, talleres y comedor.',
    telefono: '222 622 8971', horario: 'Lunes a viernes, 8:00 a 16:00', direccion: '103 Poniente 1559, Col. Torres Mayorazgo, 72480 Puebla',
    sitio_web: 'https://difestatal.puebla.gob.mx/casas-de-asistencia/casa-del-abue-sur',
  }),
  contacto({
    id: 'dir-pue-cree', categoria_codigo: 'rehabilitacion', nombre: 'Centro de Rehabilitación y Educación Especial (CREE)',
    descripcion: 'Centro del DIF. Terapia física, ocupacional y de lenguaje. El costo depende de un estudio socioeconómico.',
    telefono: '222 216 0021', horario: '8:00 a 16:00', direccion: 'Carretera a La Calera s/n, Col. Lomas de San Miguel, 72573 Puebla',
    sitio_web: 'https://difestatal.puebla.gob.mx/centro-de-atencion/cree',
  }),
  contacto({
    id: 'dir-pue-fisioterapia-upaep', categoria_codigo: 'rehabilitacion', nombre: 'Clínica de Fisioterapia UPAEP',
    descripcion: 'Clínica universitaria. Tiene fisioterapia neurológica y geriátrica.',
    telefono: '222 309 9435, opción 1', sitio_web: 'https://upaep.mx/csi/fisioterapia',
  }),
  contacto({
    id: 'dir-pue-psicologia-upaep', categoria_codigo: 'salud_mental', nombre: 'Clínica de Psicología UPAEP',
    descripcion: 'Clínica universitaria. Orientación psicológica para adultos y estimulación cognitiva para adultos mayores.',
    telefono: '222 309 9435, opción 4', sitio_web: 'https://upaep.mx/csi/desarrollo-psicologico',
  }),
  contacto({
    id: 'dir-pue-psiquiatrico-serrano', categoria_codigo: 'salud_mental', nombre: 'Hospital Psiquiátrico Dr. Rafael Serrano',
    descripcion: 'Hospital público de la Secretaría de Salud de Puebla. Psiquiatría y urgencias.',
    telefono: '222 216 1399', horario: 'Todos los días, las 24 horas', direccion: 'Km 7.5 Carretera a Valsequillo, 72960 Puebla',
    sitio_web: 'https://ss.puebla.gob.mx/directorio-hospitales-y-c-de-salud',
  }),
  contacto({
    id: 'dir-pue-hg-sur', categoria_codigo: 'hospital', nombre: 'Hospital General Dr. Eduardo Vázquez N.',
    descripcion: 'Hospital público de la Secretaría de Salud de Puebla. Medicina interna y urgencias.',
    telefono: '222 623 1000', direccion: 'Antiguo Camino a Guadalupe Hidalgo 11430, 72490 Puebla', sitio_web: 'https://ss.puebla.gob.mx/directorio-hospitales-y-c-de-salud',
  }),
  contacto({
    id: 'dir-pue-hg-norte', categoria_codigo: 'hospital', nombre: 'Hospital General de la Zona Norte',
    descripcion: 'Hospital público de la Secretaría de Salud de Puebla. Medicina interna, psiquiatría y urgencias.',
    telefono: '222 367 9284', direccion: '88 Poniente y 9 Norte s/n, Unidad Habitacional San Pedro, 72430 Puebla',
    sitio_web: 'https://ss.puebla.gob.mx/directorio-hospitales-y-c-de-salud',
  }),
  contacto({
    id: 'dir-pue-universitario-buap', categoria_codigo: 'hospital', nombre: 'Hospital Universitario de Puebla (BUAP)',
    descripcion: 'Hospital de la universidad pública del estado. Consulta externa.',
    telefono: '222 229 5500, ext. 6000', direccion: '25 Poniente 1301, Col. Volcanes, 72410 Puebla', sitio_web: 'https://www.buap.mx/content/hospital-universitario',
  }),
  contacto({
    id: 'dir-pue-imss-especialidades', categoria_codigo: 'hospital', nombre: 'IMSS, Hospital de Especialidades de Puebla',
    descripcion: 'Hospital público para derechohabientes del IMSS.',
    direccion: 'Calle 2 Norte 2004, Centro, 72000 Puebla', sitio_web: 'https://www.imss.gob.mx/directorio',
  }),
  contacto({
    id: 'dir-pue-issste-regional', categoria_codigo: 'hospital', nombre: 'ISSSTE, Hospital Regional Puebla',
    descripcion: 'Hospital público para derechohabientes del ISSSTE.',
    telefono: '222 245 6950', direccion: 'Av. 14 Sur 4336, Jardines de San Manuel, 72570 Puebla',
  }),
];

/** Retira los contactos ficticios de versiones anteriores (se marcan, no se borran) y agrega los reales que falten. */
export async function sembrarDirectorio(db: Db) {
  const ahora = "strftime('%Y-%m-%dT%H:%M:%S', 'now', 'localtime')";
  await db.correr(
    `UPDATE contacto_directorio SET eliminado_en = ${ahora}, actualizado_en = ${ahora}
      WHERE id IN ('dir-1', 'dir-2', 'dir-3', 'dir-4') AND eliminado_en IS NULL`,
  );
  for (const c of CONTACTOS) await insertar(db, 'contacto_directorio', c);
}
