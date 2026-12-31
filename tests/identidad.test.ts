import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { NOMBRE_APP, SUBTITULO_APP, textoVersion } from '@/config/identidad';
import { propsDecorativo } from '@/lib/decorativo';

const raiz = join(__dirname, '..');
const { expo } = JSON.parse(readFileSync(join(raiz, 'app.json'), 'utf8'));

describe('identidad', () => {
  it('app.json tiene el nombre y los identificadores de Tulipán', () => {
    expect(expo).toMatchObject({
      name: 'Tulipán',
      slug: 'tulipan',
      scheme: 'tulipan',
      android: { package: 'mx.tulipan.app' },
      ios: { bundleIdentifier: 'mx.tulipan.app' },
    });
  });

  it('las pantallas usan el mismo nombre que app.json', () => {
    expect(NOMBRE_APP).toBe(expo.name);
    expect(SUBTITULO_APP).toBe('Parkinson día a día');
  });

  it('ningún archivo de la app conserva el nombre anterior', () => {
    const archivos = readdirSync(join(raiz, 'src'), { recursive: true, encoding: 'utf8' }).filter((a) => /\.tsx?$/.test(a));
    expect(archivos.length).toBeGreaterThan(20);
    const conNombreViejo = archivos.filter((a) => /App Parkinson|app-parkinson|\[Nombre de la app\]/i.test(readFileSync(join(raiz, 'src', a), 'utf8')));
    expect(conNombreViejo).toEqual([]);
  });

  it('muestra la versión, o avisa si no se conoce', () => {
    expect(textoVersion('1.0.0')).toBe('1.0.0');
    expect(textoVersion(undefined)).toBe('No disponible');
    expect(textoVersion(null)).toBe('No disponible');
  });
});

describe('dibujos decorativos', () => {
  it('en web usan solo atributos que el navegador reconoce', () => {
    expect(propsDecorativo('web')).toEqual({ 'aria-hidden': true });
  });

  it('Icono.tsx no pasa propiedades nativas directo al SVG', () => {
    const codigo = readFileSync(join(raiz, 'src/components/Icono.tsx'), 'utf8');
    expect(codigo).not.toMatch(/accessibilityElementsHidden|importantForAccessibility/);
    expect(codigo.match(/<Svg /g)).toHaveLength(codigo.match(/\{\.\.\.decorativo\}/g)?.length ?? 0);
  });

  it.each(['ios', 'android'])('en %s se ocultan al lector de pantalla', (plataforma) => {
    expect(propsDecorativo(plataforma)).toEqual({ accessibilityElementsHidden: true, importantForAccessibility: 'no' });
  });
});
