/**
 * __tests__/components/PetitionStatusFilter.test.js
 *
 * En PETICIONES, "Aprobadas" y "En proceso" van antes que cualquier tema (en la fila del Inicio
 * y en el filtro). Se combinan con el tema; sin ninguno elegido salen todas.
 */
import React from 'react';
import { Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import api from '../../api';
import CategoryHierarchy from '../../components/CategoryHierarchy';
import FilterModal from '../../components/FilterModal';
import { PETITION_STATUSES } from '../../utils/petitionStatus';

jest.mock('../../api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), delete: jest.fn() },
  getImageUrl: (path) => path || null,
}));

const CATALOG = [
  { id: 1, name: 'Calles', pch: 'peticiones', parent: null },
  { id: 2, name: 'Grabar Podcast', pch: 'peticiones', parent: null },
];

const textsOf = (renderer) => renderer.root.findAllByType(Text)
  .map((node) => [].concat(node.props.children).filter((part) => typeof part === 'string').join(''))
  .filter((text) => /[A-Za-z0-9]/.test(text)); // sin los íconos (son un carácter de la fuente)
const pressText = async (renderer, label) => {
  const target = renderer.root.findAll((node) => (
    node.props.onPress && node.findAll((child) => child.type === Text && [].concat(child.props.children).join('') === label).length > 0
  )).pop();
  if (!target) throw new Error(`No hay "${label}"`);
  await act(async () => { await target.props.onPress(); });
};

let mounted;
const mount = async (element) => {
  await act(async () => { mounted = TestRenderer.create(element); });
  return mounted;
};

beforeEach(() => {
  api.get.mockResolvedValue({ data: CATALOG });
});

afterEach(() => {
  if (mounted) act(() => mounted.unmount());
  mounted = null;
});

describe('Fila de temas del Inicio', () => {
  it('en PETICIONES los estados van antes que cualquier tema', async () => {
    const renderer = await mount(
      <CategoryHierarchy availableCategories={CATALOG} leadingStatuses={PETITION_STATUSES} onStatusSelect={jest.fn()} />
    );
    expect(textsOf(renderer)).toEqual(['Aprobadas', 'En proceso', 'Calles', 'Grabar Podcast']);
  });

  it('tocar un estado lo elige y tocarlo otra vez lo quita (salen todas)', async () => {
    const onStatusSelect = jest.fn();
    const renderer = await mount(
      <CategoryHierarchy availableCategories={CATALOG} leadingStatuses={PETITION_STATUSES} onStatusSelect={onStatusSelect} />
    );
    await pressText(renderer, 'En proceso');
    expect(onStatusSelect).toHaveBeenLastCalledWith('Procesando');
    await act(async () => {
      renderer.update(
        <CategoryHierarchy availableCategories={CATALOG} leadingStatuses={PETITION_STATUSES} selectedStatus="Procesando" onStatusSelect={onStatusSelect} />
      );
    });
    await pressText(renderer, 'En proceso');
    expect(onStatusSelect).toHaveBeenLastCalledWith('');
  });

  it('con los estados arriba, Grabar Podcast ya no los repite como subtemas', async () => {
    const renderer = await mount(
      <CategoryHierarchy availableCategories={CATALOG} leadingStatuses={PETITION_STATUSES} selectedCategoryPath={['Grabar Podcast']} />
    );
    expect(textsOf(renderer)).not.toContain('Procesando');
  });

  it('fuera de PETICIONES no hay estados al principio', async () => {
    const renderer = await mount(<CategoryHierarchy availableCategories={CATALOG} />);
    expect(textsOf(renderer)).toEqual(['Calles', 'Grabar Podcast']);
  });
});

describe('Filtro en PETICIONES', () => {
  const renderFilter = (props) => mount(
    <FilterModal visible onClose={jest.fn()} onApply={jest.fn()} currentPch="peticiones" {...props} />
  );

  it('el estado de la petición va antes que los temas', async () => {
    const renderer = await renderFilter();
    const texts = textsOf(renderer);
    expect(texts.indexOf('Estado de la petición')).toBeLessThan(texts.indexOf('Temas'));
    expect(texts).toEqual(expect.arrayContaining(['Aprobadas', 'En proceso']));
  });

  it('se combina con el tema y sin estado salen todas', async () => {
    const onApply = jest.fn();
    const renderer = await renderFilter({ onApply });
    await pressText(renderer, 'Aprobadas');
    await pressText(renderer, 'Calles');
    await pressText(renderer, 'Aplicar Filtros');
    expect(onApply).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'Aprobada', category: 'Calles' }));

    await pressText(renderer, 'Aprobadas'); // tocarlo otra vez lo quita
    await pressText(renderer, 'Aplicar Filtros');
    expect(onApply).toHaveBeenLastCalledWith(expect.objectContaining({ status: '' }));
  });

  it('fuera de PETICIONES no aparece', async () => {
    const renderer = await renderFilter({ currentPch: 'consejos' });
    expect(textsOf(renderer)).not.toContain('Estado de la petición');
  });
});
