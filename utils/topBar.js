/**
 * utils/topBar.js
 *
 * Espacio arriba de las barras superiores. La barra de estado del teléfono ya tiene su lugar
 * (App.js deja libre ese espacio con SafeAreaView), así que en Android y en la web basta un
 * margen normal: el mismo que deja Tops. Solo la app nativa de iOS usa el número que pasa
 * cada pantalla (pensado para dejar libre la barra de estado del iPhone).
 */
import { Platform } from 'react-native';

const ANDROID_TOP = 19;
// En la web, lo mismo que Tops; las barras que ya piden menos se quedan como están.
const WEB_TOP = 16;

/** El espacio de arriba según la plataforma; `iosPadding` es el de la app nativa de iOS. */
export const topBarPadding = (iosPadding) => {
  if (Platform.OS === 'android') return ANDROID_TOP;
  if (Platform.OS === 'web') return Math.min(iosPadding, WEB_TOP);
  return iosPadding;
};
