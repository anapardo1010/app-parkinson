import { necesitaVerificar, siguientePaso } from '@/features/registro/pasos';

describe('a dónde va la persona después de confirmar su correo (revisión I-2, I-3)', () => {
  it('con cuenta completa baja sus datos, aunque no haya elegido rol', () => {
    expect(siguientePaso({ hayCuenta: true, pacientes: 1, rol: null })).toBe('/registro/bajando');
  });
  it('acompañante sin nadie a quien acompañar va a unirse', () => {
    expect(siguientePaso({ hayCuenta: true, pacientes: 0, rol: null })).toBe('/unirse');
  });
  it('sin cuenta sigue el registro: rol si falta, si no el aviso', () => {
    expect(siguientePaso({ hayCuenta: false, pacientes: 0, rol: null })).toBe('/registro/rol');
    expect(siguientePaso({ hayCuenta: false, pacientes: 0, rol: 'paciente' })).toBe('/consentimiento');
  });
  it('un código ya usado con éxito para este correo no se vuelve a verificar', () => {
    expect(necesitaVerificar({ authId: 'u1', correoSesion: 'ana@ejemplo.test' }, 'ana@ejemplo.test')).toBe(false);
    expect(necesitaVerificar({ authId: 'u1', correoSesion: 'otra@ejemplo.test' }, 'ana@ejemplo.test')).toBe(true);
    expect(necesitaVerificar({ authId: null, correoSesion: null }, 'ana@ejemplo.test')).toBe(true);
  });
});
