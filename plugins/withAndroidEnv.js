/**
 * plugins/withAndroidEnv.js
 *
 * Lo que la carpeta android/ necesita y Expo no genera solo. Se aplica en cada
 * `npx expo prebuild`, así que android/ se puede volver a generar sin perder nada.
 *
 * - La clave de Google Maps sale del .env (o de la variable GOOGLE_MAPS_API_KEY de la
 *   terminal) al compilar: el manifiesto solo tiene ${googleMapsApiKey} (react-native-maps en
 *   app.config.js), así la clave no queda escrita en git.
 * - Firma para Google Play: el release se firma con la llave de SUBIDA si existe el archivo
 *   que indica la propiedad APORTACIONES_FIRMA (en gradle.properties de GRADLE_USER_HOME,
 *   fuera de git) con storeFile, storePassword, keyAlias y keyPassword. Si no existe (otra
 *   compu), se firma con la llave de depuración como antes: sirve para instalar el APK, pero
 *   Play no lo acepta.
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const MARK = '// withAndroidEnv: clave de Google Maps';

const READ_MAPS_KEY = `${MARK} desde el .env (no está en git); la variable de la terminal manda.
def googleMapsApiKey = System.getenv("GOOGLE_MAPS_API_KEY") ?: ""
def dotEnvFile = rootProject.file("../.env")
if (!googleMapsApiKey && dotEnvFile.exists()) {
    dotEnvFile.eachLine { line ->
        line = line.trim()
        if (line.startsWith("GOOGLE_MAPS_API_KEY=")) {
            googleMapsApiKey = line.substring("GOOGLE_MAPS_API_KEY=".length()).trim().replaceAll(/^["']|["']$/, "")
        }
    }
}
`;

function addMapsKey(contents) {
  if (contents.includes(MARK)) return contents;
  if (!/\nandroid \{/.test(contents) || !/defaultConfig \{\n/.test(contents)) {
    throw new Error('withAndroidEnv: android/app/build.gradle no tiene la forma esperada');
  }
  return contents
    .replace(/\nandroid \{/, `\n${READ_MAPS_KEY}\nandroid {`)
    .replace(/defaultConfig \{\n/, 'defaultConfig {\n        manifestPlaceholders = [googleMapsApiKey: googleMapsApiKey]\n');
}

const MARK_FIRMA = '// withAndroidEnv: firma para Google Play';

const READ_FIRMA = `${MARK_FIRMA} (llave de subida, fuera de git; ver plugins/withAndroidEnv.js).
def firmaPlay = null
def firmaRuta = findProperty("APORTACIONES_FIRMA") ?: System.getenv("APORTACIONES_FIRMA")
if (firmaRuta && file(firmaRuta).exists()) {
    firmaPlay = new Properties()
    file(firmaRuta).withInputStream { firmaPlay.load(it) }
} else {
    logger.warn("Sin llave de subida (APORTACIONES_FIRMA): el release se firma con la llave de depuracion y Play no lo acepta.")
}
`;

const RELEASE_SIGNING = `        release {
            if (firmaPlay) {
                storeFile file(firmaPlay["storeFile"])
                storePassword firmaPlay["storePassword"]
                keyAlias firmaPlay["keyAlias"]
                keyPassword firmaPlay["keyPassword"]
            }
        }
`;

function addFirma(contents) {
  if (contents.includes(MARK_FIRMA)) return contents;
  const debugSigning = /(signingConfigs \{\n\s+debug \{[\s\S]*?\n {8}\}\n)/;
  const releaseUsesDebug = /(release \{\n(?:\s*\/\/.*\n)*\s*)signingConfig signingConfigs\.debug/;
  if (!/\nandroid \{/.test(contents) || !debugSigning.test(contents) || !releaseUsesDebug.test(contents)) {
    throw new Error('withAndroidEnv: android/app/build.gradle no tiene la forma esperada (firma)');
  }
  return contents
    .replace(/\nandroid \{/, `\n${READ_FIRMA}\nandroid {`)
    .replace(debugSigning, `$1${RELEASE_SIGNING}`)
    .replace(releaseUsesDebug, '$1signingConfig firmaPlay ? signingConfigs.release : signingConfigs.debug');
}

module.exports = function withAndroidEnv(config) {
  return withAppBuildGradle(config, (cfg) => {
    cfg.modResults.contents = addFirma(addMapsKey(cfg.modResults.contents));
    return cfg;
  });
};
