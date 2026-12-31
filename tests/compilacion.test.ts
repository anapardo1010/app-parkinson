import { existsSync, readFileSync } from 'fs';
import { join } from 'path';

const raiz = join(__dirname, '..');
const texto = readFileSync(join(raiz, 'eas.json'), 'utf8');
const eas = JSON.parse(texto);
const { expo } = JSON.parse(readFileSync(join(raiz, 'app.json'), 'utf8'));

describe('compilación con EAS (spec 018a)', () => {
  it('preview arma un APK instalable con las variables de EAS', () => {
    expect(eas.build.preview).toEqual({
      distribution: 'internal', environment: 'preview', autoIncrement: true, android: { buildType: 'apk' },
    });
  });

  it('development es para depurar con la computadora', () => {
    expect(eas.build.development).toMatchObject({ developmentClient: true, distribution: 'internal', environment: 'development' });
  });

  it('el número de versión de Android lo lleva EAS', () => {
    expect(eas.cli.appVersionSource).toBe('remote');
    expect(expo.android).not.toHaveProperty('versionCode');
  });

  it('pide la alarma exacta que Google Play permite a esta app', () => {
    expect(expo.android.permissions).toContain('android.permission.SCHEDULE_EXACT_ALARM');
    expect(expo.android.permissions).not.toContain('android.permission.USE_EXACT_ALARM');
  });

  it('las notificaciones llevan el tulipán en la barra de estado', () => {
    const [, opciones] = expo.plugins.find((p: unknown) => Array.isArray(p) && p[0] === 'expo-notifications');
    expect(existsSync(join(raiz, opciones.icon))).toBe(true);
  });

  it('eas.json no lleva llaves', () => {
    expect(texto).not.toMatch(/sb_(secret|publishable)_|service_role|eyJ/);
  });
});
