/**
 * SHA-1 sin dependencias y sin esperas. Solo se usa para UUID v5 (identificadores que coinciden entre celulares),
 * nunca para seguridad. expo-crypto lo haría de forma asíncrona, y hace falta dentro de una transacción.
 */
export function sha1(datos: Uint8Array): Uint8Array {
  const bloques = Math.ceil((datos.length + 9) / 64);
  const m = new Uint8Array(bloques * 64);
  m.set(datos);
  m[datos.length] = 0x80;
  const vista = new DataView(m.buffer);
  vista.setUint32(m.length - 8, Math.floor(datos.length / 0x20000000));
  vista.setUint32(m.length - 4, (datos.length << 3) >>> 0);

  const h = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0];
  const w = new Uint32Array(80);
  const girar = (x: number, n: number) => (x << n) | (x >>> (32 - n));
  for (let b = 0; b < bloques; b++) {
    for (let i = 0; i < 16; i++) w[i] = vista.getUint32(b * 64 + i * 4);
    for (let i = 16; i < 80; i++) w[i] = girar(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
    let [a, c, d, e, f] = h;
    for (let i = 0; i < 80; i++) {
      const [g, k] =
        i < 20 ? [(c & d) | (~c & e), 0x5a827999]
          : i < 40 ? [c ^ d ^ e, 0x6ed9eba1]
            : i < 60 ? [(c & d) | (c & e) | (d & e), 0x8f1bbcdc]
              : [c ^ d ^ e, 0xca62c1d6];
      const t = (girar(a, 5) + g + f + k + w[i]) >>> 0;
      f = e; e = d; d = girar(c, 30) >>> 0; c = a; a = t;
    }
    [a, c, d, e, f].forEach((v, i) => { h[i] = (h[i] + v) >>> 0; });
  }
  const r = new Uint8Array(20);
  h.forEach((v, i) => new DataView(r.buffer).setUint32(i * 4, v));
  return r;
}
