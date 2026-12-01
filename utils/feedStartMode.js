import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '@api';

/**
 * Con qué empieza el Inicio al abrir la app: 'general' (todo) o 'temas' (Mis temas).
 * Se guarda en la cuenta (`feed-topics/` → start_mode), así es igual en el teléfono y en la
 * computadora, y se elige en el menú de 3 puntos del perfil propio. En el filtro del Inicio
 * se puede cambiar de modo solo por esa vez.
 *
 * Cuando se cambia desde el perfil, el Inicio que ya está abierto se pasa a ese modo
 * (escucha con `onFeedStartModeChange`).
 *
 * El dispositivo recuerda el último modo y temas que dijo el servidor (`rememberFeedStart`):
 * al abrir la app el Inicio arranca con eso de inmediato, sin mostrar primero General y
 * saltar a Mis temas cuando llega la respuesta (el servidor lo confirma o lo corrige).
 */
const START_HINT_KEY = 'homeFeedStart.v1';

export const normalizeStartMode = (value) => (value === 'temas' ? 'temas' : 'general');

/** ¿Arranca en Mis temas? Solo si eligió ese modo y tiene temas (si no, sería un feed vacío). */
export const startsWithMyTopics = (startMode, topics) =>
  normalizeStartMode(startMode) === 'temas' && Array.isArray(topics) && topics.length > 0;

export const rememberFeedStart = (startMode, topics) => {
  AsyncStorage.setItem(START_HINT_KEY, JSON.stringify({
    startMode: normalizeStartMode(startMode),
    topics: Array.isArray(topics) ? topics : [],
  })).catch(() => {});
};

/** Lo último que se supo en este dispositivo, o null. */
export const readRememberedFeedStart = async () => {
  try {
    const saved = JSON.parse((await AsyncStorage.getItem(START_HINT_KEY)) || 'null');
    if (!saved || typeof saved !== 'object') return null;
    return {
      startMode: normalizeStartMode(saved.startMode),
      topics: Array.isArray(saved.topics) ? saved.topics.filter((t) => typeof t === 'string') : [],
    };
  } catch {
    return null; // sin almacenamiento (ventana privada) o dato roto: espera al servidor
  }
};

/** Al cerrar sesión: la siguiente cuenta no hereda el modo de esta. */
export const forgetFeedStart = () => AsyncStorage.removeItem(START_HINT_KEY).catch(() => {});

const listeners = new Set();

/** listener({ topics, startMode }): sin startMode solo cambiaron los temas. */
export const onFeedStartModeChange = (listener) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

/** Los temas se cambiaron desde el perfil: el Inicio los toma sin cambiar de modo. */
export const notifyFeedTopics = (topics) => {
  listeners.forEach((listener) => listener({ topics: Array.isArray(topics) ? topics : null }));
};

/** Guarda el modo de inicio y avisa al Inicio abierto. Devuelve { topics, startMode }. */
export const saveFeedStartMode = async (startMode) => {
  const { data } = await api.put('feed-topics/', { start_mode: normalizeStartMode(startMode) });
  const prefs = {
    topics: Array.isArray(data?.topics) ? data.topics : null,
    startMode: normalizeStartMode(data?.start_mode),
  };
  rememberFeedStart(prefs.startMode, prefs.topics);
  listeners.forEach((listener) => listener(prefs));
  return prefs;
};
