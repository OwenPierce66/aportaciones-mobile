import api from '@api';
import { confirmAction, showError } from './adminActions';

const errorMessage = (error) => {
  const detail = error?.response?.data?.detail;
  return (Array.isArray(detail) ? detail[0] : detail) || 'Inténtalo de nuevo.';
};

/**
 * Si el menú de 3 puntos ofrece "Ocultar / Publicar" para esta tarea: su dueño o un admin,
 * en publicaciones normales (no compartidas, de grupo, testimonios ni historias).
 */
export const canToggleTaskVisibility = (task, { isOwner, isAdmin, isShared }) => Boolean(
  task?.id && !isShared && (isOwner || isAdmin)
  && !task.group && !task.group_info && !task.testimonial_for && !task.testimonial_for_info && !task.is_story
);

/**
 * Oculta (`hide=true`) o vuelve a publicar una tarea, con confirmación.
 * Ocultar la de otra persona es moderación: su autor recibe un aviso y solo un admin la publica de nuevo.
 * `onDone` recibe la tarea actualizada.
 */
export const setTaskHidden = (task, hide, { isOwner }, onDone) => {
  const moderating = hide && !isOwner;
  confirmAction(
    hide ? 'Ocultar publicación' : 'Publicar',
    hide
      ? (moderating
        ? 'Dejará de verse en la app. Su autor la seguirá viendo en su perfil y recibirá un aviso; solo un admin podrá publicarla de nuevo.'
        : 'Dejará de verse en la app: solo tú la verás en tu perfil hasta que la publiques de nuevo.')
      : 'Todos podrán verla de nuevo.',
    async () => {
      try {
        const { data } = await api.patch(`tasks/${task.id}/`, { is_hidden: hide });
        onDone?.(data && typeof data === 'object' ? data : { ...task, is_hidden: hide });
      } catch (error) {
        showError(hide ? 'No se pudo ocultar' : 'No se pudo publicar', errorMessage(error));
      }
    },
    hide,
  );
};
