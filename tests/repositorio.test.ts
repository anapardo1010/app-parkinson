import * as repositorio from '@/data/repositorio';
import * as semilla from '@/data/semilla';

/** Lo que ofrecían repositorio.ts y semilla.ts antes de dividirlos (spec 011). Las pantallas dependen de esto. */
const PUBLICO_REPOSITORIO = [
  'TIPOS_CALMA', 'acompanantesDe', 'agregarCita', 'agregarPrescripcion', 'aplicacionDelDia', 'asegurarDosis',
  'avisadosDeRegistro', 'avisosPendientes', 'cambiarAvisoOff', 'catalogoMedicamentos', 'categoriasDirectorio',
  'citasProximas', 'contactosDirectorio', 'contenidoCalma', 'contenidoPublicado', 'contextoDeUsuario',
  'crearInvitacion', 'deshacerEstado', 'deshacerRegistro', 'destinatariosAviso', 'dosisEnRango', 'estadoActual',
  'estadoConsentimiento', 'guardarAplicacion', 'instrumentoActivo', 'marcarAvisoVisto', 'motivosOmision',
  'obtenerDosis', 'opcionesDe', 'prepararBase', 'primerosPasos', 'registrarConsentimiento', 'registrarEstado',
  'registrarToma', 'resumenOff', 'retirarAcompanante', 'serieAnimo', 'tratamientoActual', 'ultimaAplicacion',
  'usuariosDemo',
];

const PUBLICO_SEMILLA = [
  'DEMO', 'actualizarCalma', 'cargarInstrumento', 'cargarInstrumentos', 'insertar', 'sembrarDatosDemo',
  'sembrarEstadoOff', 'sembrarPrimerUso',
];

describe('API pública de los datos', () => {
  it('repositorio ofrece exactamente las mismas funciones que antes', () => {
    expect(Object.keys(repositorio).sort()).toEqual([...PUBLICO_REPOSITORIO].sort());
  });

  it('la verificación de permisos no se expone a las pantallas', () => {
    for (const interno of ['exigir', 'bitacora', 'cargarReglas', 'localAhora', 'AHORA_SQL']) {
      expect(repositorio).not.toHaveProperty(interno);
    }
  });

  it('semilla ofrece exactamente las mismas funciones que antes', () => {
    expect(Object.keys(semilla).sort()).toEqual([...PUBLICO_SEMILLA].sort());
  });
});
