import type { Db } from '../db/tipos';
import { insertar } from './utilidades';

/* ---------- Catálogos ---------- */

const CATALOGOS: Record<string, [string, string][]> = {
  parentesco: [
    ['hijo', 'Hijo'],
    ['hija', 'Hija'],
    ['pareja', 'Pareja'],
    ['hermano_a', 'Hermano o hermana'],
    ['otro_familiar', 'Otro familiar'],
    ['cuidador', 'Persona cuidadora'],
    ['amistad', 'Amistad'],
  ],
  permiso: [
    ['ver_registrar', 'Ver y registrar'],
    ['solo_ver', 'Solo ver'],
  ],
  estado_toma: [
    ['tomada', 'Tomada a tiempo'],
    ['tarde', 'Tomada tarde'],
    ['no_tomada', 'No tomada'],
  ],
  motivo_omision: [
    ['olvido', 'La olvidé'],
    ['efectos', 'Efectos secundarios'],
    ['se_acabo', 'Se me acabó'],
    ['otro', 'Otro motivo'],
  ],
  unidad_dosis: [
    ['tableta', 'tableta'],
    ['mg', 'mg'],
    ['ml', 'ml'],
    ['gotas', 'gotas'],
    ['parche', 'parche'],
  ],
  especialidad: [
    ['neurologia', 'Neurología'],
    ['psicologia', 'Psicología'],
    ['psiquiatria', 'Psiquiatría'],
    ['rehabilitacion', 'Rehabilitación'],
    ['medicina_general', 'Medicina general'],
  ],
  tipo_consentimiento: [
    ['aviso_privacidad', 'Aviso de privacidad'],
    ['investigacion', 'Participación en investigación'],
  ],
  tipo_contenido: [
    ['video', 'Video'],
    ['articulo', 'Artículo'],
    ['novedad', 'Novedad'],
    ['fuente', 'Fuente'],
  ],
  categoria_directorio: [
    ['hospital', 'Hospitales'],
    ['salud_mental', 'Salud mental'],
    ['estancia', 'Estancias'],
    ['asociacion', 'Asociaciones'],
    ['rehabilitacion', 'Rehabilitación'],
  ],
  tipo_instrumento: [
    ['animo', 'Estado de ánimo'],
    ['sintomas', 'Síntomas'],
    ['perfil', 'Perfil'],
    ['calidad_vida', 'Calidad de vida'],
  ],
  tipo_respuesta: [
    ['escala', 'Escala'],
    ['opcion', 'Opción'],
    ['numero', 'Número'],
    ['texto', 'Texto'],
  ],
  estado: [
    ['AGS', 'Aguascalientes'], ['BC', 'Baja California'], ['BCS', 'Baja California Sur'], ['CAMP', 'Campeche'],
    ['CHIS', 'Chiapas'], ['CHIH', 'Chihuahua'], ['CDMX', 'Ciudad de México'], ['COAH', 'Coahuila'],
    ['COL', 'Colima'], ['DGO', 'Durango'], ['MEX', 'Estado de México'], ['GTO', 'Guanajuato'],
    ['GRO', 'Guerrero'], ['HGO', 'Hidalgo'], ['JAL', 'Jalisco'], ['MICH', 'Michoacán'],
    ['MOR', 'Morelos'], ['NAY', 'Nayarit'], ['NL', 'Nuevo León'], ['OAX', 'Oaxaca'],
    ['PUE', 'Puebla'], ['QRO', 'Querétaro'], ['QROO', 'Quintana Roo'], ['SLP', 'San Luis Potosí'],
    ['SIN', 'Sinaloa'], ['SON', 'Sonora'], ['TAB', 'Tabasco'], ['TAMS', 'Tamaulipas'],
    ['TLAX', 'Tlaxcala'], ['VER', 'Veracruz'], ['YUC', 'Yucatán'], ['ZAC', 'Zacatecas'],
  ],
};

export async function sembrarCatalogos(db: Db) {
  for (const [tabla, filas] of Object.entries(CATALOGOS)) {
    for (const [i, [codigo, etiqueta]] of filas.entries()) {
      await insertar(db, tabla, { codigo, etiqueta, orden: i });
    }
  }
}
