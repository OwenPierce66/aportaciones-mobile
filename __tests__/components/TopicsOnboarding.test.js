/**
 * __tests__/components/TopicsOnboarding.test.js
 *
 * Elegir los temas del Inicio la primera vez (o desde "Mis temas").
 */
import React from 'react';
import { Text, TextInput } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import api from '@api';
import TopicsOnboarding from '../../components/TopicsOnboarding';

jest.mock('@api', () => ({
  __esModule: true,
  default: { get: jest.fn(), put: jest.fn() },
  getImageUrl: (path) => path || null,
}));
jest.mock('expo-image', () => ({ Image: 'Image' }));

const OPTIONS = [
  { name: 'Deportes', pch: '', description: 'Todo de deportes', image_url: '/media/deportes.jpg' },
  { name: 'Salud', pch: '', description: '', image_url: null },
];

const textsOf = (renderer) => renderer.root.findAllByType(Text)
  .map((node) => [].concat(node.props.children).filter((part) => typeof part === 'string').join(''));
const pressLabel = async (renderer, label) => {
  const target = renderer.root.findAll((node) => node.props.accessibilityLabel === label && node.props.onPress)[0];
  if (!target) throw new Error(`No hay "${label}"`);
  await act(async () => { await target.props.onPress(); });
};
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
    mounted = TestRenderer.create(<TopicsOnboarding visible onClose={jest.fn()} onSaved={jest.fn()} {...props} />);
  });
  return mounted;
};

beforeEach(() => {
  api.get.mockReset().mockResolvedValue({ data: { topics: null, options: OPTIONS } });
  api.put.mockReset().mockImplementation((url, body) => Promise.resolve({ data: body }));
});
afterEach(() => { act(() => mounted?.unmount()); mounted = null; });

it('la primera vez muestra tipos y temas sugeridos y guarda los elegidos', async () => {
  const onSaved = jest.fn();
  const renderer = await render({ firstTime: true, onSaved });
  expect(api.get).toHaveBeenCalledWith('feed-topics/', { params: { with_options: 1 } });
  expect(textsOf(renderer)).toEqual(expect.arrayContaining([
    '¿Qué temas te interesan?', 'Consejos', 'Peticiones', 'Historias', 'Deportes', 'Todo de deportes', 'Salud',
  ]));
  // Sin elegir nada no se puede continuar (solo "Ahora no").
  expect(textsOf(renderer)).toContain('Elige al menos uno');

  await pressLabel(renderer, 'Salud');
  await pressLabel(renderer, 'Consejos');
  const input = renderer.root.findByType(TextInput);
  await act(async () => { input.props.onChangeText('  Finanzas   personales '); });
  await pressLabel(renderer, 'Agregar tema');

  await pressText(renderer, 'Listo (3)');
  expect(api.put).toHaveBeenCalledWith('feed-topics/', { topics: ['Salud', 'Consejos', 'Finanzas personales'] });
  expect(onSaved).toHaveBeenCalledWith(['Salud', 'Consejos', 'Finanzas personales']);
});

it('"Ahora no" la primera vez guarda una lista vacía para no volver a preguntar', async () => {
  const onSaved = jest.fn();
  const renderer = await render({ firstTime: true, onSaved });
  await pressText(renderer, 'Ahora no');
  expect(api.put).toHaveBeenCalledWith('feed-topics/', { topics: [] });
  expect(onSaved).toHaveBeenCalledWith([]);
});

it('al editar parte de los temas que ya tenía y se pueden quitar', async () => {
  const onSaved = jest.fn();
  const onClose = jest.fn();
  const renderer = await render({ initialTopics: ['Salud', 'Viajes'], onSaved, onClose });
  // "Viajes" no está entre las sugerencias, pero se muestra para poder quitarlo.
  expect(textsOf(renderer)).toEqual(expect.arrayContaining(['Mis temas', 'Viajes', 'Listo (2)']));
  await pressLabel(renderer, 'Viajes');
  await pressText(renderer, 'Listo (1)');
  expect(api.put).toHaveBeenCalledWith('feed-topics/', { topics: ['Salud'] });

  await pressText(renderer, 'Cancelar');
  expect(onClose).toHaveBeenCalled();
});
