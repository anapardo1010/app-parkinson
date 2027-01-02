import { limpiarTelefono, telefonoLegible } from '@/features/off/telefono';

/* Teléfono de la persona para los avisos de apoyo (spec 015). */

test('acepta 10 números con espacios, guiones o paréntesis', () => {
  expect(limpiarTelefono('222 123 4567')).toBe('2221234567');
  expect(limpiarTelefono('(222) 123-45-67')).toBe('2221234567');
  expect(limpiarTelefono(' 2221234567 ')).toBe('2221234567');
});

test('acepta lada internacional con +', () => {
  expect(limpiarTelefono('+52 222 123 4567')).toBe('+522221234567');
  expect(limpiarTelefono('+1 555 123 4567')).toBe('+15551234567');
});

test('vacío es quitarlo', () => {
  expect(limpiarTelefono('')).toBeNull();
  expect(limpiarTelefono('   ')).toBeNull();
});

test('rechaza lo que no parece un teléfono', () => {
  for (const malo of ['123', '22212345678', 'dos dos dos', '222 123 456a', '+52 1']) {
    expect(() => limpiarTelefono(malo)).toThrow('10 números');
  }
});

test('se lee en tres partes', () => {
  expect(telefonoLegible('2221234567')).toBe('222 123 4567');
  expect(telefonoLegible('+522221234567')).toBe('+522221234567');
});
