import { crearMotor } from '@/data/nube/motor';
import type { Resultado } from '@/data/nube/sincronizar';

const r = (estado: Resultado['estado']): Resultado => ({ estado, huboCambios: false, retirados: [], horariosDe: [] });

describe('motor: cuándo se sincroniza (spec 005c)', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('varios registros seguidos se envían juntos a los 3 segundos', async () => {
    const ejecutar = jest.fn(async () => r('ok'));
    const m = crearMotor({ ejecutar });
    m.pronto(); m.pronto(); m.pronto();
    await jest.advanceTimersByTimeAsync(2900);
    expect(ejecutar).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(200);
    expect(ejecutar).toHaveBeenCalledTimes(1);
  });

  it('con la app abierta repite cada 5 minutos', async () => {
    const ejecutar = jest.fn(async () => r('ok'));
    const m = crearMotor({ ejecutar });
    await m.ahora();
    await jest.advanceTimersByTimeAsync(10 * 60_000 + 100);
    expect(ejecutar).toHaveBeenCalledTimes(3);
  });

  it('nunca hay dos a la vez: lo pedido durante una vuelta espera a la siguiente', async () => {
    let dentro = 0;
    let maximo = 0;
    const ejecutar = jest.fn(async () => {
      maximo = Math.max(maximo, ++dentro);
      await new Promise((s) => setTimeout(s, 100));
      dentro--;
      return r('ok');
    });
    const m = crearMotor({ ejecutar });
    const todas = [m.ahora(), m.ahora(), m.ahora()];
    await jest.advanceTimersByTimeAsync(300);
    await Promise.all(todas);
    expect(maximo).toBe(1);
    expect(ejecutar).toHaveBeenCalledTimes(2);
  });

  it('sin red espera cada vez más, con tope de 5 minutos, y al salir bien vuelve a empezar', async () => {
    let estado: Resultado['estado'] = 'sin_internet';
    const veces: number[] = [];
    const m = crearMotor({ ejecutar: async () => { veces.push(Date.now()); return r(estado); } });
    await m.ahora();
    await jest.advanceTimersByTimeAsync(30 * 60_000);
    const esperas = veces.slice(1).map((v, i) => (v - veces[i]) / 1000);
    expect(esperas.slice(0, 8)).toEqual([5, 10, 20, 40, 80, 160, 300, 300]);
    estado = 'ok';
    await m.ahora();
    estado = 'sin_internet';
    await m.ahora();
    const antes = veces.length;
    await jest.advanceTimersByTimeAsync(5100);
    expect(veces.length).toBe(antes + 1);
  });

  it('un error inesperado cuenta como temporal y no rompe el motor', async () => {
    const m = crearMotor({ ejecutar: async () => { throw new Error('x'); } });
    expect((await m.ahora()).estado).toBe('temporal');
  });

  it('en pausa o detenido no hace nada; detenido no vuelve', async () => {
    const ejecutar = jest.fn(async () => r('ok'));
    const m = crearMotor({ ejecutar });
    await m.ahora();
    m.pausar();
    await jest.advanceTimersByTimeAsync(20 * 60_000);
    expect(ejecutar).toHaveBeenCalledTimes(1);
    m.detener();
    m.pronto();
    expect((await m.ahora()).estado).toBe('cancelada');
    await jest.advanceTimersByTimeAsync(20 * 60_000);
    expect(ejecutar).toHaveBeenCalledTimes(1);
  });
});
