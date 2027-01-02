import * as repositorio from '@/data/repositorio';
import * as semilla from '@/data/semilla';

/** API pública de repositorio y semilla (spec 011; 005b agrega la cuenta y la semilla base). Las pantallas dependen de esto. */
const PUBLICO_REPOSITORIO = [
  'TIPOS_CALMA', 'acompanantesDe', 'agregarCita', 'agregarPrescripcion', 'aplicacionDelDia', 'asegurarDosis',
  'avisadosDeRegistro', 'avisosPendientes', 'cambiarAvisoOff', 'catalogoMedicamentos', 
  'citasProximas', 'contactosDirectorio', 'contenidoCalma', 'fuentesAprende', 'guardarEpisodios', 'contextoDeUsuario',
  'crearInvitacion', 'deshacerEstado', 'deshacerRegistro', 'destinatariosAviso', 'dosisEnRango', 'estadoActual',
  'estadoConsentimiento', 'guardarAplicacion', 'instrumentoActivo', 'marcarAvisoVisto', 'motivosOmision',
  'obtenerDosis', 'opcionesDe', 'prepararBase', 'primerosPasos', 'registrarConsentimiento', 'registrarEstado',
  'registrarToma', 'resumenOff', 'retirarAcompanante', 'serieAnimo', 'tratamientoActual', 'ultimaAplicacion',
  'guardarCuentaLocal', 'entrarConCuenta', 'vaciarDatos', 'vaciarPaciente', 'prepararDosis', 'resumenCola', 'reintentarFallidos', 'quitarRechazados',
  'estadosDirectorio', 'estadoInicialDirectorio', 'reportarContacto', 'sugerirContacto', 'deshacerReporte',
  'leerEnCurso', 'guardarEnCurso', 'cuestionarioPendiente', 'posponerCuestionario',
  'avisoRecibido', 'avisosSinSubir', 'avisosQueRecibe', 'guardarTelefono', 'telefonoPropio',
  'MAXIMO_NOTA', 'datosDelResumen', 'guardarNotaConsulta', 'notaConsulta', 'ultimaCitaPasada',
];

const PUBLICO_SEMILLA = [
  'DEMO', 'actualizarCalma', 'cargarInstrumento', 'cargarInstrumentos', 'insertar', 'sembrarDatosBase', 'sembrarDatosDemo', 'sembrarDemo',
  'sembrarEstadoOff', 'sembrarPrimerUso',
];

describe('API pública de los datos', () => {
  it('repositorio ofrece exactamente estas funciones', () => {
    expect(Object.keys(repositorio).sort()).toEqual([...PUBLICO_REPOSITORIO].sort());
  });

  it('la verificación de permisos no se expone a las pantallas', () => {
    for (const interno of ['registrarFila', 'cambiarFila', 'exigir', 'bitacora', 'cargarReglas', 'localAhora', 'AHORA_SQL']) {
      expect(repositorio).not.toHaveProperty(interno);
    }
  });

  it('semilla ofrece exactamente estas funciones', () => {
    expect(Object.keys(semilla).sort()).toEqual([...PUBLICO_SEMILLA].sort());
  });
});
