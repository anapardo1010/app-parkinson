import { contenidoCalma, prepararBase } from '@/data/repositorio';
import { barajar, crearAzar } from '@/features/calma/azar';
import { crearCartas, PAREJAS_POR_NIVEL } from '@/features/calma/memoria';
import { aplicarPista, formada, nuevaPalabra, PALABRAS, revolver } from '@/features/calma/palabras';
import { FRECUENCIA, generarWav } from '@/features/calma/sonido';
import { cabe, contarSoluciones, generarSudoku } from '@/features/calma/sudoku';
import { crearDbPrueba } from './dbPrueba';

jest.mock('expo-crypto', () => {
  const nodeCrypto = jest.requireActual('crypto');
  return {
    randomUUID: () => nodeCrypto.randomUUID(),
    CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
    digestStringAsync: async (_alg: string, texto: string) => nodeCrypto.createHash('sha256').update(texto).digest('hex'),
  };
});

describe('sudoku', () => {
  it.each([4, 6] as const)('el tablero %i×%i tiene una sola solución y respeta la solución', (tamano) => {
    for (let semilla = 1; semilla <= 15; semilla++) {
      const s = generarSudoku(tamano, crearAzar(semilla));
      expect(contarSoluciones(s.inicial, tamano)).toBe(1);
      expect(s.inicial.flat().some((n) => n === 0)).toBe(true);
      s.inicial.forEach((fila, f) =>
        fila.forEach((n, c) => {
          if (n !== 0) expect(n).toBe(s.solucion[f][c]);
          expect(cabe(s.solucion, f, c, s.solucion[f][c], tamano)).toBe(true);
        }),
      );
    }
  });

  it('cabe detecta repetidos en fila, columna y caja', () => {
    const t = [
      [1, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ];
    expect(cabe(t, 0, 3, 1, 4)).toBe(false);
    expect(cabe(t, 3, 0, 1, 4)).toBe(false);
    expect(cabe(t, 1, 1, 1, 4)).toBe(false);
    expect(cabe(t, 2, 2, 1, 4)).toBe(true);
  });
});

describe('ordena las letras', () => {
  it('cada nivel tiene palabras del largo pedido, en mayúsculas y sin acentos', () => {
    for (const p of PALABRAS.facil) expect(p.length >= 4 && p.length <= 5).toBe(true);
    for (const p of PALABRAS.medio) expect(p.length >= 6 && p.length <= 7).toBe(true);
    for (const p of PALABRAS.dificil) expect(p.length >= 8 && p.length <= 10).toBe(true);
    for (const p of Object.values(PALABRAS).flat()) expect(p).toMatch(/^[A-Z]+$/);
  });

  it('la revuelta usa las mismas letras y nunca queda igual', () => {
    const azar = crearAzar(3);
    for (const palabra of Object.values(PALABRAS).flat()) {
      const letras = revolver(palabra, azar);
      expect(letras.join('')).not.toBe(palabra);
      expect([...letras].sort().join('')).toBe(palabra.split('').sort().join(''));
    }
  });

  it('no repite la palabra anterior', () => {
    const azar = crearAzar(5);
    let anterior = nuevaPalabra('facil', azar).palabra;
    for (let i = 0; i < 30; i++) {
      const otra = nuevaPalabra('facil', azar, anterior).palabra;
      expect(otra).not.toBe(anterior);
      anterior = otra;
    }
  });

  it('la pista corrige lo que va mal y agrega la siguiente letra', () => {
    const letras = ['Z', 'R', 'A', 'O', 'R']; // ARROZ
    expect(formada(letras, aplicarPista('ARROZ', letras, []))).toBe('A');
    expect(formada(letras, aplicarPista('ARROZ', letras, [2, 3]))).toBe('AR');
    expect(formada(letras, aplicarPista('ARROZ', letras, [2, 1]))).toBe('ARR');
    expect(aplicarPista('ARROZ', letras, [2, 1, 4, 3, 0])).toEqual([2, 1, 4, 3, 0]);
  });
});

describe('memoria', () => {
  it.each(['facil', 'medio', 'dificil'] as const)('nivel %s: cada figura aparece exactamente dos veces', (nivel) => {
    const cartas = crearCartas(nivel, crearAzar(9));
    expect(cartas).toHaveLength(PAREJAS_POR_NIVEL[nivel] * 2);
    const cuenta = new Map<string, number>();
    for (const c of cartas) cuenta.set(c.clave, (cuenta.get(c.clave) ?? 0) + 1);
    expect([...cuenta.values()].every((n) => n === 2)).toBe(true);
  });

  it('barajar no pierde elementos', () => {
    expect(barajar([1, 2, 3, 4], crearAzar(1)).sort()).toEqual([1, 2, 3, 4]);
  });
});

describe('sonidos generados', () => {
  it.each(['lluvia', 'olas', 'acordes'] as const)('%s: WAV mono de 16 bits con la duración pedida', (tipo) => {
    const wav = generarWav(tipo, 2);
    const v = new DataView(wav.buffer);
    const texto = (pos: number) => String.fromCharCode(...wav.slice(pos, pos + 4));
    expect(texto(0)).toBe('RIFF');
    expect(texto(8)).toBe('WAVE');
    expect(v.getUint16(22, true)).toBe(1);
    expect(v.getUint32(24, true)).toBe(FRECUENCIA);
    expect(v.getUint16(34, true)).toBe(16);
    expect(v.getUint32(40, true)).toBe(2 * FRECUENCIA * 2);
    expect(wav.length).toBe(44 + 2 * FRECUENCIA * 2);
    // No es silencio.
    let maximo = 0;
    for (let i = 44; i < wav.length; i += 2) maximo = Math.max(maximo, Math.abs(v.getInt16(i, true)));
    expect(maximo).toBeGreaterThan(10000);
  });
});

describe('contenido de calma (versión 4 de la base)', () => {
  it('solo relajación y juegos, todos abren una pantalla de la app', async () => {
    const db = await crearDbPrueba();
    await prepararBase(db);
    const calma = await contenidoCalma(db);
    expect(new Set(calma.map((c) => c.tipo))).toEqual(new Set(['respiracion', 'musica', 'juego']));
    expect(calma.every((c) => c.enlace?.startsWith('app:/calma/'))).toBe(true);
    expect(calma.map((c) => c.enlace)).toEqual(
      expect.arrayContaining(['app:/calma/sudoku', 'app:/calma/palabras', 'app:/calma/memoria', 'app:/calma/sonidos', 'app:/calma/respiracion']),
    );
    const quitados = await db.todos<{ id: string }>(
      "SELECT id FROM contenido WHERE tipo_contenido_codigo IN ('meditacion', 'podcast', 'pelicula', 'libro') AND eliminado_en IS NOT NULL",
    );
    expect(quitados).toHaveLength(4);
  });

  it.each([3, 4])('una base en versión %i pasa a la 5 sin duplicar contenido y sin meditación', async (anterior) => {
    const db = await crearDbPrueba();
    await prepararBase(db);
    if (anterior === 4) await db.correr("UPDATE contenido SET eliminado_en = NULL WHERE id = 'calma-2'"); // como la dejó la versión 4
    await db.ejecutar(`PRAGMA user_version = ${anterior}`);
    await prepararBase(db);
    const calma = await contenidoCalma(db);
    expect(new Set(calma.map((c) => c.id)).size).toBe(calma.length);
    expect(calma.map((c) => c.tipo)).not.toContain('meditacion');
    expect(calma).toHaveLength(5);
  });
});
