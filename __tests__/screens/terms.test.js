/**
 * __tests__/screens/terms.test.js
 *
 * Términos de uso: la pantalla que aparece hasta aceptarlos y la casilla al crear la cuenta.
 */
import React from 'react';
import { Linking, Text, TextInput } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import api from '@api';
import { AuthContext } from '@app';
import TermsScreen from '../../screens/TermsScreen';
import RegisterScreen from '../../screens/RegisterScreen';

jest.mock('@api', () => ({
  __esModule: true,
  default: { defaults: { baseURL: 'https://servidor.example/api/' }, post: jest.fn() },
  saveAuthData: jest.fn(() => Promise.resolve()),
}));
jest.mock('@app', () => ({ AuthContext: require('react').createContext({}) }));
jest.mock('@components/GoogleSignInButton', () => () => null);

const textsOf = (renderer) => renderer.root.findAllByType(Text)
  .map((node) => [].concat(node.props.children).filter((part) => typeof part === 'string').join(''));
const checkboxOf = (renderer) => renderer.root.findAll(
  (node) => node.props.accessibilityRole === 'checkbox' && node.props.onPress,
)[0];

let mounted;
let session;
beforeEach(() => {
  api.post.mockReset();
  session = {
    user: { terms_version: '2026-12-01' },
    signIn: jest.fn(() => Promise.resolve()),
    signOut: jest.fn(),
    refreshCurrentUser: jest.fn(() => Promise.resolve()),
  };
});
afterEach(() => { act(() => mounted?.unmount()); mounted = null; });

const render = (element) => {
  act(() => { mounted = TestRenderer.create(<AuthContext.Provider value={session}>{element}</AuthContext.Provider>); });
  return mounted;
};
const pressLabel = (renderer, label) => act(async () => {
  await renderer.root.findAll((node) => node.props.accessibilityLabel === label && node.props.onPress)[0].props.onPress();
});
const pressText = (renderer, text) => act(async () => {
  const label = renderer.root.findAllByType(Text).find((node) => node.props.children === text);
  let node = label;
  while (node && !node.props.onPress) node = node.parent;
  await node.props.onPress();
});

describe('pantalla de términos', () => {
  const navigation = { navigate: jest.fn() };

  it('no acepta sin marcar la casilla', async () => {
    const renderer = render(<TermsScreen navigation={navigation} />);
    await pressLabel(renderer, 'Aceptar y continuar');
    expect(api.post).not.toHaveBeenCalled();
    expect(textsOf(renderer)).toContain('Marca la casilla para continuar.');
  });

  it('acepta la versión que mostró y vuelve a leer la cuenta', async () => {
    api.post.mockResolvedValue({ data: { terms_accepted: true } });
    const renderer = render(<TermsScreen navigation={navigation} />);
    act(() => checkboxOf(renderer).props.onPress());
    await pressLabel(renderer, 'Aceptar y continuar');
    expect(api.post).toHaveBeenCalledWith('users/me/accept-terms/', { version: '2026-12-01' });
    expect(session.refreshCurrentUser).toHaveBeenCalledTimes(1);
  });

  it('si cambiaron mientras tanto, lo dice y pide la versión vigente', async () => {
    api.post.mockRejectedValue({ response: { status: 400, data: { detail: 'Los términos cambiaron. Léelos otra vez.' } } });
    const renderer = render(<TermsScreen navigation={navigation} />);
    act(() => checkboxOf(renderer).props.onPress());
    await pressLabel(renderer, 'Aceptar y continuar');
    expect(textsOf(renderer)).toContain('Los términos cambiaron. Léelos otra vez.');
    expect(session.refreshCurrentUser).toHaveBeenCalledTimes(1);
  });

  it('se puede salir o eliminar la cuenta sin aceptarlos, y leerlos', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const renderer = render(<TermsScreen navigation={navigation} />);
    await pressText(renderer, 'Cerrar sesión');
    expect(session.signOut).toHaveBeenCalled();
    await pressText(renderer, 'Eliminar mi cuenta');
    expect(navigation.navigate).toHaveBeenCalledWith('DeleteAccount');
    await pressText(renderer, 'Términos de uso');
    expect(openURL).toHaveBeenLastCalledWith('https://servidor.example/api/terminos/');
    await pressText(renderer, 'Política de privacidad');
    expect(openURL).toHaveBeenLastCalledWith('https://servidor.example/api/privacidad/');
  });
});

describe('crear la cuenta', () => {
  const fill = (renderer) => {
    const values = {
      'Email *': 'nueva@example.com',
      'Nombre de usuario (@apodo) *': 'nueva',
      'Contraseña * (mín. 8 caracteres)': 'Una-clave-larga-9',
      'Confirmar contraseña *': 'Una-clave-larga-9',
    };
    Object.entries(values).forEach(([placeholder, value]) => {
      const input = renderer.root.findAllByType(TextInput).find((node) => node.props.placeholder === placeholder);
      act(() => input.props.onChangeText(value));
    });
  };

  it('pide aceptar los términos antes de mandarla', async () => {
    const renderer = render(<RegisterScreen navigation={{ navigate: jest.fn() }} />);
    fill(renderer);
    await pressText(renderer, 'Registrarme');
    expect(api.post).not.toHaveBeenCalled();
    expect(textsOf(renderer)).toContain('Para crear tu cuenta, acepta los términos de uso.');
  });

  it('con la casilla marcada, la cuenta queda con los términos aceptados', async () => {
    api.post.mockResolvedValue({ data: { access: 'token', refresh: 'r' } });
    const renderer = render(<RegisterScreen navigation={{ navigate: jest.fn() }} />);
    fill(renderer);
    act(() => checkboxOf(renderer).props.onPress());
    await pressText(renderer, 'Registrarme');
    expect(api.post).toHaveBeenCalledWith(
      'auth/register/', expect.objectContaining({ username: 'nueva', accepted_terms: true }), expect.anything(),
    );
    expect(session.signIn).toHaveBeenCalledWith('token');
  });
});
