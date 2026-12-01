import api from '@api';
import { confirmAction, showError } from './adminActions';

/**
 * Bloquear y desbloquear personas (menús de 3 puntos, perfil, chat y Personas bloqueadas).
 * Al terminar, api.js avisa del cambio de relación y useMyRelations vuelve a pedir todo lo que
 * esté en pantalla: lo de esa persona desaparece (o regresa).
 */
export const personLabel = (person) => (
  person?.username ? `@${person.username}` : [person?.first_name, person?.last_name].filter(Boolean).join(' ') || 'esta persona'
);

const CONSEQUENCES = 'Ninguna de las dos personas verá lo que publica la otra, y no podrán escribirse, seguirse ni '
  + 'etiquetarse. Se quitan los seguimientos, favoritos y recomendaciones entre ustedes, y las suscripciones ya no se '
  + 'renuevan. No le avisamos. Puedes deshacerlo en tu perfil, en «Personas bloqueadas».';

export const blockPerson = (person, onDone) => {
  if (!person?.id) return;
  confirmAction(`Bloquear a ${personLabel(person)}`, CONSEQUENCES, async () => {
    try {
      const { data } = await api.post(`users/${person.id}/block/`);
      if (data?.renewals_failed) {
        showError(
          'Revisa tus suscripciones',
          `Bloqueaste a ${personLabel(person)}, pero no pudimos apagar la renovación de la suscripción que le pagas. Apágala en «Mis suscripciones».`,
        );
      }
      onDone?.(data);
    } catch (error) {
      showError('No se pudo bloquear', error.response?.data?.detail || 'Inténtalo de nuevo.');
    }
  }, true, 'Bloquear');
};

export const unblockPerson = async (person, onDone) => {
  if (!person?.id) return;
  try {
    const { data } = await api.delete(`users/${person.id}/block/`);
    onDone?.(data);
  } catch (error) {
    showError('No se pudo desbloquear', error.response?.data?.detail || 'Inténtalo de nuevo.');
  }
};
