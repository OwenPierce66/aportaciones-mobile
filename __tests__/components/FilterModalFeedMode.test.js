/**
 * __tests__/components/FilterModalFeedMode.test.js
 *
 * "Qué ver en el Inicio" (Todo / Mis temas / Siguiendo) vive en el filtro del Inicio general.
 */
import React from 'react';
import { Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import FilterModal from '../../components/FilterModal';

jest.mock('../../api', () => ({
  __esModule: true,
  default: { get: jest.fn(() => Promise.resolve({ data: [] })), post: jest.fn(), delete: jest.fn() },
  getImageUrl: (path) => path || null,
}));

const textsOf = (renderer) => renderer.root.findAllByType(Text)
  .map((node) => [].concat(node.props.children).filter((part) => typeof part === 'string').join(''));
const pressText = async (renderer, label) => {
  const target = renderer.root.findAll((node) => (
    node.props.onPress && node.findAll((child) => child.type === Text && [].concat(child.props.children).join('') === label).length > 0
  )).pop();
  if (!target) throw new Error(`No hay "${label}"`);
  await act(async () => { await target.props.onPress(); });
};

let mounted;
const render = async (props) => {
  const onApply = jest.fn();
  const onEditTopics = jest.fn();
  await act(async () => {
    mounted = TestRenderer.create(
      <FilterModal visible onClose={jest.fn()} onApply={onApply} onEditTopics={onEditTopics} {...props} />
    );
  });
  return { renderer: mounted, onApply, onEditTopics };
};

afterEach(() => {
  if (mounted) act(() => mounted.unmount());
  mounted = null;
});

describe('FilterModal: Qué ver en el Inicio', () => {
  it('solo sale en el Inicio general, y ahí "Personas que sigo" no se repite', async () => {
    const { renderer } = await render({});
    expect(textsOf(renderer)).not.toContain('Qué ver en el Inicio');
    expect(textsOf(renderer)).toContain('Personas que sigo');
    act(() => mounted.unmount());

    const general = await render({ showFeedMode: true, feedTopics: ['Salud'] });
    const texts = textsOf(general.renderer);
    expect(texts).toEqual(expect.arrayContaining(['Qué ver en el Inicio', 'Todo', 'Mis temas', 'Siguiendo', 'Mis temas: Salud']));
    expect(texts).not.toContain('Personas que sigo');
  });

  it('Mis temas y Siguiendo se aplican con el filtro y se excluyen entre sí', async () => {
    const { renderer, onApply } = await render({ showFeedMode: true, feedTopics: ['Salud'] });
    await pressText(renderer, 'Mis temas');
    await pressText(renderer, 'Aplicar Filtros');
    expect(onApply).toHaveBeenLastCalledWith(expect.objectContaining({ my_topics: true, followed_users_only: false }));

    await pressText(renderer, 'Siguiendo');
    await pressText(renderer, 'Aplicar Filtros');
    expect(onApply).toHaveBeenLastCalledWith(expect.objectContaining({ my_topics: false, followed_users_only: true }));

    await pressText(renderer, 'Todo');
    await pressText(renderer, 'Aplicar Filtros');
    expect(onApply).toHaveBeenLastCalledWith(expect.objectContaining({ my_topics: false, followed_users_only: false }));
  });

  it('sin temas elegidos, Mis temas abre el editor de temas', async () => {
    const { renderer, onApply, onEditTopics } = await render({ showFeedMode: true, feedTopics: [] });
    expect(textsOf(renderer)).toContain('Aún no eliges tus temas');
    await pressText(renderer, 'Mis temas');
    expect(onEditTopics).toHaveBeenCalledWith('temas');
    expect(onApply).not.toHaveBeenCalled();
  });

  it('fuera del Inicio general no manda my_topics', async () => {
    const { renderer, onApply } = await render({});
    await pressText(renderer, 'Aplicar Filtros');
    expect(onApply.mock.calls[0][0]).not.toHaveProperty('my_topics');
  });
});
