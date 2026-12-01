/**
 * __tests__/utils/blockActions.test.js
 *
 * Bloquear pide confirmación y avisa si una suscripción no se pudo apagar; desbloquear no.
 */
import { Alert } from 'react-native';
import api from '@api';
import { blockPerson, personLabel, unblockPerson } from '../../utils/blockActions';
import { relationStateFor, toRelationSets } from '../../utils/relations';

jest.mock('@api', () => ({ __esModule: true, default: { post: jest.fn(), delete: jest.fn() } }));

const ANA = { id: 'ana-id', username: 'ana' };
const lastButtons = () => Alert.alert.mock.calls[Alert.alert.mock.calls.length - 1][2];

beforeEach(() => {
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  Alert.alert.mockClear();
  api.post.mockReset();
  api.delete.mockReset();
});

it('nombra a la persona por su usuario, su nombre o, si no tiene, en general', () => {
  expect(personLabel(ANA)).toBe('@ana');
  expect(personLabel({ first_name: 'Ana', last_name: 'Ruiz' })).toBe('Ana Ruiz');
  expect(personLabel({})).toBe('esta persona');
});

it('no bloquea hasta que se confirma', async () => {
  api.post.mockResolvedValue({ data: { is_blocked: true, renewals_failed: 0 } });
  const onDone = jest.fn();
  blockPerson(ANA, onDone);
  expect(api.post).not.toHaveBeenCalled();
  const [cancel, confirm] = lastButtons();
  expect(cancel.text).toBe('Cancelar');
  expect(confirm).toMatchObject({ text: 'Bloquear', style: 'destructive' });

  await confirm.onPress();
  expect(api.post).toHaveBeenCalledWith('users/ana-id/block/');
  expect(onDone).toHaveBeenCalledWith({ is_blocked: true, renewals_failed: 0 });
  expect(Alert.alert).toHaveBeenCalledTimes(1);
});

it('avisa si la suscripción que le paga no se pudo apagar', async () => {
  api.post.mockResolvedValue({ data: { is_blocked: true, renewals_failed: 1 } });
  blockPerson(ANA);
  await lastButtons()[1].onPress();
  expect(Alert.alert).toHaveBeenLastCalledWith('Revisa tus suscripciones', expect.stringContaining('Mis suscripciones'));
});

it('si falla, lo dice y no da por bloqueada a la persona', async () => {
  api.post.mockRejectedValue({ response: { data: { detail: 'No puedes bloquearte.' } } });
  const onDone = jest.fn();
  blockPerson(ANA, onDone);
  await lastButtons()[1].onPress();
  expect(onDone).not.toHaveBeenCalled();
  expect(Alert.alert).toHaveBeenLastCalledWith('No se pudo bloquear', 'No puedes bloquearte.');
});

it('desbloquea sin preguntar', async () => {
  api.delete.mockResolvedValue({ data: { is_blocked: false } });
  const onDone = jest.fn();
  await unblockPerson(ANA, onDone);
  expect(api.delete).toHaveBeenCalledWith('users/ana-id/block/');
  expect(onDone).toHaveBeenCalled();
  expect(Alert.alert).not.toHaveBeenCalled();
});

it('las relaciones dicen a quién bloqueaste', () => {
  const relations = toRelationSets({ me: 'yo', blocked: ['ana-id'] });
  expect(relations.blocked.has('ana-id')).toBe(true);
  expect(relationStateFor(relations, 'ana-id')).toBe('none');
  expect(toRelationSets({}).blocked.size).toBe(0);
});
