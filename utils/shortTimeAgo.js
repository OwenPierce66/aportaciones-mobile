/**
 * Hace cuánto se publicó, corto: el número y la primera letra.
 * "ahora" (menos de 1 minuto), "8m" (minutos), "8h" (horas), "8d" (días, hasta 29),
 * "6s" (semanas, hasta 52) y "2a" (años). Con una fecha inválida devuelve ''.
 */
export const shortTimeAgo = (date, now = Date.now()) => {
  const time = new Date(date).getTime();
  if (!date || !Number.isFinite(time)) return '';
  const seconds = Math.max(0, Math.floor((now - time) / 1000));
  if (seconds < 60) return 'ahora';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d`;
  const weeks = Math.floor(days / 7);
  if (weeks < 53) return `${weeks}s`;
  return `${Math.floor(days / 365)}a`;
};

export default shortTimeAgo;
