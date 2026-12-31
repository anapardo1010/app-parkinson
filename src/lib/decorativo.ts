/**
 * Oculta un dibujo decorativo al lector de pantalla.
 * En web, react-native-svg pasa las propiedades nativas directo al navegador, que no las reconoce;
 * ahí se usa `aria-hidden`.
 */
export function propsDecorativo(plataforma: string): object {
  return plataforma === 'web'
    ? { 'aria-hidden': true }
    : { accessibilityElementsHidden: true, importantForAccessibility: 'no' };
}
