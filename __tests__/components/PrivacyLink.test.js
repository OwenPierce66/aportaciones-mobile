/**
 * __tests__/components/PrivacyLink.test.js
 *
 * Los enlaces abren las páginas públicas del backend en uso.
 */
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Linking, Text } from 'react-native';
import PrivacyLink from '../../components/PrivacyLink';

jest.mock('@api', () => ({ __esModule: true, default: { defaults: { baseURL: 'https://servidor.example/api/' } } }));

it('abre la política de privacidad y los términos al tocar cada enlace', () => {
  const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  let renderer;
  act(() => { renderer = TestRenderer.create(<PrivacyLink>Antes, lee la </PrivacyLink>); });
  const [link, terms] = renderer.root.findAllByType(Text).filter((node) => node.props.accessibilityRole === 'link');
  act(() => { link.props.onPress(); });
  expect(openURL).toHaveBeenCalledWith('https://servidor.example/api/privacidad/');
  act(() => { terms.props.onPress(); });
  expect(openURL).toHaveBeenLastCalledWith('https://servidor.example/api/terminos/');
});
