/**
 * __tests__/components/taskVisibility.test.js
 *
 * "Ocultar / Publicar" desde el menú de 3 puntos: el dueño oculta o publica la suya;
 * un admin oculta la de otra persona (moderación) y el autor ya no puede publicarla.
 */
import React from 'react';
import { Text, Platform } from 'react-native';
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
    ready: true,
    getState: () => 'none',
    setStateLocally: jest.fn(),
    getTaskState: () => ({ saved: false, favorite: false, pinned: false, private: false, categories: [] }),
    setTaskStateLocally: jest.fn(),
    refresh: jest.fn(),
  }),
}));

const MINE = { id: 't1', title: 'Huerto', pch: 'consejos', categories: 'Salud', user: { id: 'me', username: 'yo' } };
const THEIRS = { ...MINE, id: 't2', user: { id: 'ana', username: 'ana' } };

const textsOf = (renderer) => renderer.root.findAllByType(Text)
  .map((node) => [].concat(node.props.children).filter((part) => typeof part === 'string').join(''));
const pressText = async (renderer, label) => {
  const target = renderer.root.findAll((node) => (
    node.props.onPress && node.findAll((child) => child.type === Text && [].concat(child.props.children).join('') === label).length > 0
  )).pop();
  if (!target) throw new Error(`No hay opción "${label}"`);
  await act(async () => { await target.props.onPress(); });
};

let mounted;
const render = async (task, { isAdmin = false, handlers = {} } = {}) => {
  await act(async () => {
    mounted = TestRenderer.create(
      <TaskActionsModal visible onClose={jest.fn()} actionTask={task} currentUserId="me" isAdmin={isAdmin} handlers={handlers} />,
    );
  });
  return mounted;
};

const originalOS = Platform.OS;
beforeEach(() => {
  api.patch.mockReset();
  // En web la confirmación es window.confirm: se acepta siempre.
  Platform.OS = 'web';
  global.window = global.window || {};
  window.confirm = jest.fn(() => true);
  window.alert = jest.fn();
});
afterEach(() => {
  Platform.OS = originalOS;
  act(() => mounted?.unmount());
  mounted = null;
});

describe('ocultar / publicar desde el menú de 3 puntos', () => {
  it('el dueño oculta su publicación y la pantalla se entera', async () => {
    api.patch.mockResolvedValue({ data: { ...MINE, is_hidden: true } });
    const visibilityChanged = jest.fn();
    const renderer = await render(MINE, { handlers: { visibilityChanged } });
    await pressText(renderer, 'Ocultar publicación');
    expect(api.patch).toHaveBeenCalledWith('tasks/t1/', { is_hidden: true });
    expect(visibilityChanged).toHaveBeenCalledWith(expect.objectContaining({ id: 't1', is_hidden: true }));
  });

  it('una oculta propia ofrece publicarla', async () => {
    api.patch.mockResolvedValue({ data: { ...MINE, is_hidden: false } });
    const renderer = await render({ ...MINE, is_hidden: true });
    await pressText(renderer, 'Publicar');
    expect(api.patch).toHaveBeenCalledWith('tasks/t1/', { is_hidden: false });
  });

  it('un admin oculta la de otra persona avisando que es moderación', async () => {
    api.patch.mockResolvedValue({ data: { ...THEIRS, is_hidden: true, hidden_by_admin: true } });
    const renderer = await render(THEIRS, { isAdmin: true });
    await pressText(renderer, 'Ocultar publicación (admin)');
    expect(window.confirm.mock.calls[0][0]).toMatch(/solo un admin podrá publicarla/);
    expect(api.patch).toHaveBeenCalledWith('tasks/t2/', { is_hidden: true });
  });

  it('nadie más ve la opción, ni en compartidas, grupos o testimonios', async () => {
    expect(textsOf(await render(THEIRS))).not.toContain('Ocultar publicación');
    act(() => mounted.unmount());
    const shared = { id: 's1', isSharedTask: true, task: MINE, shared_by: { id: 'me' } };
    expect(textsOf(await render(shared))).not.toContain('Ocultar publicación');
    act(() => mounted.unmount());
    expect(textsOf(await render({ ...MINE, group_info: { id: 'g1' } }))).not.toContain('Ocultar publicación');
    act(() => mounted.unmount());
    expect(textsOf(await render({ ...MINE, testimonial_for: 'ana' }))).not.toContain('Ocultar publicación');
  });

  it('si la ocultó un admin, su autor ya no puede publicarla desde el menú', async () => {
    const texts = textsOf(await render({ ...MINE, is_hidden: true, hidden_by_admin: true }));
    expect(texts).toContain('Oculta por un administrador');
    expect(texts).not.toContain('Publicar');
  });
});
