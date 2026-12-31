/** Ids de las personas ficticias (solo pruebas). Archivo aparte para que demo.ts y off.ts no se importen entre sí. */
export const DEMO = {
  maria: 'usr-maria',
  juan: 'usr-juan',
  laura: 'usr-laura',
  paciente: 'pac-maria',
  /** Persona que estrena la app: sin tratamiento, citas ni consentimientos. */
  rosa: 'usr-rosa',
  pacienteNuevo: 'pac-rosa',
} as const;
