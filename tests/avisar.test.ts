import { Alert, AppState } from 'react-native';
import { preguntar } from '@/lib/avisar';

describe('preguntar (spec 018a)', () => {
  afterEach(() => jest.restoreAllMocks());

  it('devuelve lo que la persona eligió', async () => {
    jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, botones) => botones?.[1].onPress?.());
    expect(await preguntar('t', 'm', 'Sí', 'No')).toBe(true);
  });

  it('si otro mensaje la cierra, cuenta como no: nunca se queda esperando', async () => {
    jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, _b, opciones) => opciones?.onDismiss?.());
    expect(await preguntar('t', 'm', 'Sí', 'No')).toBe(false);
  });

  it('en segundo plano espera a que la persona vuelva', async () => {
    const original = AppState.currentState;
    let volver: (e: 'active') => void = () => {};
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_e, f) => { volver = f as never; return { remove: jest.fn() } as never; });
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, botones) => botones?.[1].onPress?.());
    AppState.currentState = 'background';
    try {
      const r = preguntar('t', 'm', 'Sí', 'No');
      await Promise.resolve();
      expect(alerta).not.toHaveBeenCalled();
      volver('active');
      expect(await r).toBe(true);
    } finally {
      AppState.currentState = original;
    }
  });
});
