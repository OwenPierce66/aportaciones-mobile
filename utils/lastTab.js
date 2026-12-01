/**
 * utils/lastTab.js
 *
 * Recuerda la última pestaña visible que no sea Historias. Así, cuando una historia se abre
 * desde otra parte (barra de historias, perfil, chat, notificación), al terminarla o cerrarla
 * se regresa a esa pestaña y no se queda en la lista de Historias.
 */
let lastTab = null;

export const rememberTab = (name) => {
  if (name && name !== 'Stories') lastTab = name;
};

export const getLastTab = () => lastTab;
