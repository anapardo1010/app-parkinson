// Completa app.json con lo que no debe ir en el repositorio (spec 015).
// google-services.json (Firebase, para que Android reciba los avisos push) llega en EAS como variable de tipo archivo
// GOOGLE_SERVICES_JSON. En una computadora se puede dejar en la raíz del proyecto; .gitignore lo excluye.
// Sin él, el APK funciona igual, pero ese celular no recibe avisos de apoyo.
const { existsSync } = require('node:fs');

module.exports = ({ config }) => {
  const googleServicesFile =
    process.env.GOOGLE_SERVICES_JSON ?? (existsSync('./google-services.json') ? './google-services.json' : undefined);
  return googleServicesFile ? { ...config, android: { ...config.android, googleServicesFile } } : config;
};
