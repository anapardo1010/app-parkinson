import { preguntaAlQuitar, avisoAlSalir, avisoEnHoy, estadoEnPerfil, hace } from '@/features/sincronizacion/texto';

const AHORA = new Date('2027-01-04T12:00:00Z');
const hoy = { pendientes: 0, fallidos: 0, masAntiguo: null, ultima: '2027-01-04T11:58:00.000Z' };

describe('lo que se le dice a la persona sobre sus registros (spec 005c)', () => {
  it('hace cuánto', () => {
    const en = (iso: string) => hace(iso, AHORA);
    expect(en('2027-01-04T11:59:40Z')).toBe('hace un momento');
    expect(en('2027-01-04T11:59:00Z')).toBe('hace 1 minuto');
    expect(en('2027-01-04T11:58:00Z')).toBe('hace 2 minutos');
    expect(en('2027-01-04T10:50:00Z')).toBe('hace 1 hora');
    expect(en('2027-01-02T10:00:00Z')).toBe('hace 2 días');
  });
  it('Perfil: todo guardado, por enviar o no se pudo guardar, siempre con ícono', () => {
    expect(estadoEnPerfil(hoy, false, AHORA)).toMatchObject({ icono: 'check', titulo: 'Todo guardado · hace 2 minutos' });
    expect(estadoEnPerfil({ ...hoy, pendientes: 3 }, false, AHORA)).toMatchObject({ icono: 'reloj', titulo: '3 registros por enviar' });
    expect(estadoEnPerfil({ ...hoy, pendientes: 1 }, false, AHORA).titulo).toBe('1 registro por enviar');
    const mal = estadoEnPerfil({ ...hoy, pendientes: 2, fallidos: 1 }, false, AHORA);
    expect(mal).toMatchObject({ icono: 'equis', titulo: '1 registro no se pudo guardar' });
    expect(mal.detalle).toContain('2 registros por enviar');
    expect(estadoEnPerfil({ ...hoy, ultima: null }, false, AHORA).titulo).toBe('Todavía sin conexión');
  });
  it('Perfil: si la sesión venció, pide volver a entrar y dice que no se pierde nada', () => {
    expect(estadoEnPerfil({ ...hoy, pendientes: 3 }, true, AHORA)).toMatchObject({ icono: 'equis', titulo: 'Vuelva a entrar con su correo' });
  });
  it('antes de quitar un registro rechazado, pregunta', () => {
    expect(preguntaAlQuitar(1)).toBe('Este registro no se pudo guardar en la nube. ¿Quitarlo de este celular?');
    expect(preguntaAlQuitar(3)).toBe('Estos 3 registros no se pudieron guardar en la nube. ¿Quitarlos de este celular?');
  });
  it('Hoy: solo avisa con pendientes de más de 24 horas', () => {
    expect(avisoEnHoy(hoy, AHORA)).toBeNull();
    expect(avisoEnHoy({ ...hoy, pendientes: 2, masAntiguo: '2027-01-03T13:00:00Z' }, AHORA)).toBeNull();
    expect(avisoEnHoy({ ...hoy, pendientes: 2, masAntiguo: '2027-01-03T11:00:00Z' }, AHORA)).toContain('2 registros');
  });
  it('Hoy: con la sesión vencida pide volver a entrar, no conectarse', () => {
    const r = { ...hoy, pendientes: 2, masAntiguo: '2027-01-03T11:00:00Z' };
    expect(avisoEnHoy(r, AHORA, true)).toMatch(/Perfil/);
    expect(avisoEnHoy(r, AHORA, true)).not.toMatch(/internet/);
  });
  it('al salir con solo rechazados no pide internet: no lo arreglaría', () => {
    const t = avisoAlSalir({ ...hoy, fallidos: 1 });
    expect(t).toMatch(/^1 registro no se pudo guardar en la nube\./);
    expect(t).not.toMatch(/internet/);
  });
  it('al salir avisa cuántos faltan, también los que no se pudieron guardar', () => {
    expect(avisoAlSalir(hoy)).toBeNull();
    expect(avisoAlSalir({ ...hoy, pendientes: 2, fallidos: 1 })).toMatch(/^Hay 3 registros sin enviar\. Conéctese a internet antes de salir\./);
    expect(avisoAlSalir({ ...hoy, pendientes: 1 })).toMatch(/^Hay 1 registro sin enviar\./);
  });
});
