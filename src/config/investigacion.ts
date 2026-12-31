/**
 * Consentimiento para participar en investigación (constitución §3: separado del uso de la app).
 *
 * APAGADO hasta la fase B del spec 013. El comité de ética ya aprobó el estudio, pero la app debe mostrar el texto
 * de consentimiento aprobado, que llega con esa fase. Mientras esté en false:
 *  - la pantalla de consentimiento y Perfil no muestran el interruptor ni mencionan la investigación;
 *  - crearCuenta no guarda ninguna fila de consentimiento de investigación.
 * Encenderlo es cambiar este valor a true (junto con el texto aprobado del 013).
 */
export const CONSENTIMIENTO_INVESTIGACION_ACTIVO = false;
