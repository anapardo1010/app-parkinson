// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', '.expo/*', '.superpowers/*'],
  },
  {
    // Reglas del React Compiler (eslint-plugin-react-hooks 6). La app no activa el React Compiler
    // (ver app.json, "experiments"), y lo que marcan es intencional y funciona:
    //  - purity: Date.now() dentro de un manejador de toque (hoy.tsx), no durante el render.
    //  - refs: el patrón "última versión de la función en un ref" (Sesion.tsx, calma/*).
    //  - immutability: el reproductor de expo-audio se configura asignando propiedades; así es su API.
    //  - use-memo: lista de dependencias armada con ...deps en useDatos (Sesion.tsx).
    // Cambiarlo tocaría pantallas fuera del alcance del spec 011. Activarlas junto con el React Compiler.
    rules: {
      'react-hooks/purity': 'off',
      'react-hooks/refs': 'off',
      'react-hooks/immutability': 'off',
      'react-hooks/use-memo': 'off',
    },
  },
]);
