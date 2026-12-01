/**
 * __tests__/components/reportAndBlock.test.js
 *
 * Menú de 3 puntos de una publicación (feed, reels, historias, compartidas): reportarla y
 * bloquear a quien la publicó. En lo propio no salen.
 */
import React from 'react';
import { Alert, Text, TextInput } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import api from '@api';
import TaskActionsModal from '../../components/TaskActionsModal';

jest.mock('@hooks/useApi', () => ({ useMe: () => ({ data: { id: 'me' } }) }));
jest.mock('@hooks/useDownloadTask', () => ({ useDownloadTask: () => ({ downloadTask: jest.fn(), isDownloading: false }) }));
jest.mock('@api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
  getImageUrl: (path) => path || null,
}));
jest.mock('../../hooks/useMyRelations', () => ({
  useMyRelations: () => ({
    ready: true, getState: () => 'none', setStateLocally: jest.fn(), getTaskState: () => null,
    setTaskStateLocally: jest.fn(), refresh: jest.fn(),
  }),
}));

const TASK = { id: 't1', title: 'Huerto', pch: 'consejos', categories: 'Salud', user: { id: 'ana', username: 'ana' } };
const SHARED = { id: 's1', isSharedTask: true, task: TASK, shared_by: { id: 'eva', username: 'eva' } };

const textsOf = (renderer) => renderer.root.findAllByType(Text)
  .map((node) => [].concat(node.props.children).filter((part) => typeof part === 'string').join(''));
const press = (renderer, label) => act(async () => {
  const target = renderer.root.findAll((node) => node.props.accessibilityLabel === label && node.props.onPress)[0];
  if (!target) throw new Error(`No hay opción "${label}"`);
  await target.props.onPress();
});

let mounted;
let handlers;
const render = (actionTask, currentUserId = 'me') => {
  act(() => {
    mounted = TestRenderer.create(
      <TaskActionsModal visible onClose={jest.fn()} actionTask={actionTask} currentUserId={currentUserId} handlers={handlers} />,
    );
  });
  return mounted;
};

beforeEach(() => {
  handlers = { authorBlocked: jest.fn() };
  api.post.mockReset().mockResolvedValue({ data: {} });
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  Alert.alert.mockClear();
});
afterEach(() => { act(() => mounted?.unmount()); mounted = null; });

const report = async (renderer, reason) => {
  await press(renderer, 'Reportar');
  act(() => renderer.root.findAllByType(TextInput)[0].props.onChangeText(reason));
  await act(async () => {
    let node = renderer.root.findAllByType(Text).find((item) => item.props.children === 'Enviar reporte');
    while (!node.props.onPress) node = node.parent;
    await node.props.onPress();
  });
};

it('reporta la publicación', async () => {
  await report(render(TASK), ' Es un engaño ');
  expect(api.post).toHaveBeenCalledWith('reports/', { target_type: 'task', target_id: 't1', reason: 'Es un engaño' });
});

it('en una compartida reporta la compartida y bloquea a quien la compartió', async () => {
  const renderer = render(SHARED);
  await report(renderer, 'Acoso');
  expect(api.post).toHaveBeenCalledWith('reports/', { target_type: 'shared_task', target_id: 's1', reason: 'Acoso' });
  expect(textsOf(renderer)).toContain('Bloquear a @eva');
});

it('bloquea con confirmación y avisa a la pantalla', async () => {
  await press(render(TASK), 'Bloquear a @ana');
  expect(api.post).not.toHaveBeenCalled();
  await act(async () => { await Alert.alert.mock.calls[0][2][1].onPress(); });
  expect(api.post).toHaveBeenCalledWith('users/ana/block/');
  expect(handlers.authorBlocked).toHaveBeenCalled();
});

it('en lo propio no salen', () => {
  const texts = textsOf(render(TASK, 'ana'));
  expect(texts).not.toContain('Reportar');
  expect(texts.some((text) => text.startsWith('Bloquear'))).toBe(false);
});
