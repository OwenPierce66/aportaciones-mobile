// Estados de una petición. En PETICIONES van antes que cualquier tema; sin ninguno elegido
// salen todas. El valor es el `status` que entiende el backend.
export const PETITION_STATUSES = [
  { value: 'Aprobada', label: 'Aprobadas', icon: 'checkmark-circle', color: '#2b8a3e' },
  { value: 'Procesando', label: 'En proceso', icon: 'time', color: '#e67700' },
];

export const isPetitionsPch = (pch) => String(pch || '').trim().toLowerCase() === 'peticiones';

// "Aprobadas" y "Aprobada" son el mismo estado; "En proceso" y "Procesando" también.
const statusKey = (value) => {
  const key = String(value || '').trim().toLowerCase();
  if (['aprobada', 'aprobadas', 'aprovada', 'aprovadas'].includes(key)) return 'aprobada';
  if (['procesando', 'en proceso', 'en_proceso'].includes(key)) return 'procesando';
  return key;
};

export const sameStatus = (a, b) => Boolean(statusKey(a)) && statusKey(a) === statusKey(b);
