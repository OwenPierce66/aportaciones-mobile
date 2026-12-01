/**
 * __tests__/components/MyTopicsRow.test.js
 *
 * Con "Mis temas", tus categorías se ven elegidas en la fila del Inicio en su lugar de siempre,
 * como si las hubieras tocado (sin agregar nada nuevo a la fila). Tocar una la quita o la pone.
 */
import React from 'react';
import { Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import CategoryHierarchy from '../../components/CategoryHierarchy';

const CATALOG = [
  { id: 1, name: 'Deportes', pch: 'consejos', parent: null },
  { id: 2, name: 'Salud', pch: 'consejos', parent: null },
  { id: 3, name: 'Finanzas', pch: 'consejos', parent: null },
];

const textsOf = (renderer) => renderer.root.findAllByType(Text)
  .map((node) => [].concat(node.props.children).filter((part) => typeof part === 'string').join(''))
  .filter((text) => /[A-Za-z0-9]/.test(text)); // sin los íconos (son un carácter de la fuente)
// El botón de una categoría (el más profundo que tiene ese texto).
const chip = (renderer, label) => renderer.root.findAll((node) => (
  node.props.onPress && node.findAll((child) => child.type === Text && child.props.children === label).length > 0
)).pop();
const selectedLabels = (renderer) => CATALOG.map((c) => c.name).filter((name) => chip(renderer, name)?.props.accessibilityState?.selected);

let mounted;
const mount = async (element) => {
  await act(async () => { mounted = TestRenderer.create(element); });
  return mounted;
};

afterEach(() => {
  if (mounted) act(() => mounted.unmount());
  mounted = null;
});

describe('Mis temas en la fila de categorías', () => {
  it('se ven elegidas en su lugar, sin agregar nada a la fila', async () => {
    const renderer = await mount(
      <CategoryHierarchy availableCategories={CATALOG} myTopics={{ keys: ['Salud', 'Finanzas'], activeKeys: ['Salud', 'Finanzas'], onToggle: jest.fn() }} />
    );
    expect(textsOf(renderer)).toEqual(['Deportes', 'Salud', 'Finanzas']);
    expect(selectedLabels(renderer)).toEqual(['Salud', 'Finanzas']);
  });

  it('tocar una de las mías la quita o la pone; las demás se eligen como siempre', async () => {
    const onToggle = jest.fn();
    const onSelect = jest.fn();
    const renderer = await mount(
      <CategoryHierarchy
        availableCategories={CATALOG}
        onSelect={onSelect}
        deselectable
        myTopics={{ keys: ['Salud', 'Finanzas'], activeKeys: ['Finanzas'], onToggle }}
      />
    );
    expect(selectedLabels(renderer)).toEqual(['Finanzas']);
    await act(async () => { chip(renderer, 'Salud').props.onPress(); });
    expect(onToggle).toHaveBeenCalledWith('Salud');
    await act(async () => { chip(renderer, 'Deportes').props.onPress(); });
    expect(onSelect).toHaveBeenCalledWith('Deportes');
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('sin Mis temas la fila es la de siempre', async () => {
    const renderer = await mount(<CategoryHierarchy availableCategories={CATALOG} myTopics={null} />);
    expect(textsOf(renderer)).toEqual(['Deportes', 'Salud', 'Finanzas']);
    expect(selectedLabels(renderer)).toEqual([]);
  });
});
