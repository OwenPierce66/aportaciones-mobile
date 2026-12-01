/**
 * __tests__/components/FilterModalCategories.test.js
 *
 * Cada tema (consejos/peticiones/historias) tiene sus propias categorías del filtro.
 * Solo se agregan con un tema elegido; en la vista general se ven todas, sin repetir nombres.
 */
import React from 'react';
import { Text, TextInput } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import api from '../../api';
import FilterModal from '../../components/FilterModal';

jest.mock('../../api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(() => Promise.resolve({ data: {} })), delete: jest.fn() },
  getImageUrl: (path) => path || null,
}));

const CATALOG = [
  { id: 1, name: 'Salud', pch: 'consejos', parent: null },
  { id: 2, name: 'Salud', pch: 'historias', parent: null },
  { id: 3, name: 'Deportes', pch: '', parent: null },
  { id: 4, name: 'Nutrición', pch: 'consejos', parent: 1 },
  { id: 5, name: 'Testimonios', pch: 'historias', parent: 2 },
];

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
  await act(async () => {
    mounted = TestRenderer.create(
      <FilterModal visible onClose={jest.fn()} onApply={jest.fn()} isSuperAdmin {...props} />
    );
  });
  return mounted;
};

beforeEach(() => {
  api.get.mockImplementation((url, { params } = {}) => Promise.resolve({
    data: params?.pch ? CATALOG.filter((category) => category.pch === params.pch) : CATALOG,
  }));
  api.post.mockClear();
});

afterEach(() => {
  if (mounted) act(() => mounted.unmount());
  mounted = null;
});

describe('FilterModal: categorías por tema', () => {
  it('en la vista general cada nombre sale una vez y no se pueden crear temas', async () => {
    const renderer = await render({ currentPch: '' });
    const texts = textsOf(renderer);
    expect(texts.filter((text) => text === 'Salud')).toHaveLength(2); // chip + fila de ordenar
    expect(texts.filter((text) => text === 'Deportes')).toHaveLength(2);
    expect(texts.join(' ')).toContain('Cada sección tiene sus propios temas');
    expect(renderer.root.findAllByType(TextInput).some((input) => input.props.placeholder === 'Nombre de la categoria...')).toBe(false);
  });

  it('en la vista general se juntan los subtemas de la misma categoría de varios temas', async () => {
    const renderer = await render({ currentPch: '' });
    await pressText(renderer, 'Salud');
    const texts = textsOf(renderer);
    expect(texts).toEqual(expect.arrayContaining(['Nutrición', 'Testimonios']));
  });

  it('con un tema elegido el tema nuevo nace en ese tema', async () => {
    const renderer = await render({ currentPch: 'historias' });
    const input = renderer.root.findAllByType(TextInput).find((node) => node.props.placeholder === 'Nombre de la categoria...');
    expect(input).toBeTruthy();
    await act(async () => { input.props.onChangeText('Viajes'); });
    await pressText(renderer, 'Crear');
    expect(api.post).toHaveBeenCalledWith('new-categories/', { name: 'Viajes', pch: 'historias' });
  });
});
