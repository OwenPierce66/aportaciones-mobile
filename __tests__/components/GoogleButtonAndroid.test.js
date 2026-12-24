/**
 * __tests__/components/GoogleButtonAndroid.test.js
 *
 * "Continuar con Google" en Android: nativo (Credential Manager, modules/google-credential),
 * con el ID de cliente web; si la persona cierra la hoja no pasa nada y si no hay cuentas de
 * Google en el teléfono se lo dice.
 */
import React from 'react';
import { Platform } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import api, { saveAuthData } from '@api';
import { AuthContext } from '@app';
import * as GoogleCredential from '../../modules/google-credential';
import GoogleSignInButton from '../../components/GoogleSignInButton';

let mockExtra = {};
const mockPromptAsync = jest.fn();

jest.mock('expo-constants', () => ({ __esModule: true, default: { get expoConfig() { return { extra: mockExtra }; } } }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));
jest.mock('expo-web-browser', () => ({ maybeCompleteAuthSession: jest.fn() }));
jest.mock('expo-auth-session/providers/google', () => ({
  useIdTokenAuthRequest: jest.fn(() => [{ url: 'https://accounts.google.com/o/oauth2/v2/auth' }, null, mockPromptAsync]),
}));
jest.mock('../../modules/google-credential', () => ({ isAvailable: jest.fn(() => true), signIn: jest.fn() }));
jest.mock('@api', () => ({ __esModule: true, default: { post: jest.fn() }, saveAuthData: jest.fn() }));
jest.mock('@app', () => ({ AuthContext: require('react').createContext({}) }));

const WEB_ONLY = { googleClientIds: { web: 'web-id', android: '', ios: '' } };
const signIn = jest.fn();
const onError = jest.fn();
const screen = () => (
  <AuthContext.Provider value={{ signIn }}>
    <GoogleSignInButton onError={onError} />
  </AuthContext.Provider>
);
const googleButton = (renderer) => renderer.root.findAll((node) => node.props.accessibilityLabel === 'Continuar con Google' && node.props.onPress)[0];
const press = (renderer) => act(async () => { await googleButton(renderer).props.onPress(); });

const originalOS = Platform.OS;
let renderer;
beforeAll(() => { Platform.OS = 'android'; });
afterAll(() => { Platform.OS = originalOS; });
beforeEach(() => {
  mockExtra = WEB_ONLY;
  jest.clearAllMocks();
  GoogleCredential.isAvailable.mockReturnValue(true);
});
afterEach(() => act(() => renderer?.unmount()));

it('con la cuenta elegida en la hoja de Google entra con la sesión del servidor, sin abrir el navegador', async () => {
  GoogleCredential.signIn.mockResolvedValue('token-de-google');
  api.post.mockResolvedValue({ data: { access: 'acceso', refresh: 'renovar', created: false } });
  act(() => { renderer = TestRenderer.create(screen()); });

  await press(renderer);
  expect(GoogleCredential.signIn).toHaveBeenCalledWith('web-id');
  expect(mockPromptAsync).not.toHaveBeenCalled();
  expect(api.post).toHaveBeenCalledWith('auth/google/', { id_token: 'token-de-google' });
  expect(saveAuthData).toHaveBeenCalledWith({ access: 'acceso', refresh: 'renovar', created: false });
  expect(signIn).toHaveBeenCalledWith('acceso');
});

it('si la persona cierra la hoja, no pasa nada y el botón se puede volver a tocar', async () => {
  GoogleCredential.signIn.mockResolvedValue(null);
  act(() => { renderer = TestRenderer.create(screen()); });

  await press(renderer);
  expect(api.post).not.toHaveBeenCalled();
  expect(onError).toHaveBeenLastCalledWith('');
  expect(googleButton(renderer).props.disabled).toBe(false);
});

it('sin cuentas de Google en el teléfono, pide agregar una', async () => {
  GoogleCredential.signIn.mockRejectedValue(Object.assign(new Error('sin cuentas'), { code: 'ERR_GOOGLE_NO_ACCOUNT' }));
  act(() => { renderer = TestRenderer.create(screen()); });

  await press(renderer);
  expect(onError).toHaveBeenLastCalledWith('Agrega una cuenta de Google en tu teléfono e inténtalo de nuevo.');
  expect(googleButton(renderer).props.disabled).toBe(false);
});

it('si Google falla por otra cosa, pide intentar de nuevo', async () => {
  GoogleCredential.signIn.mockRejectedValue(Object.assign(new Error('28444'), { code: 'ERR_GOOGLE_FAILED' }));
  act(() => { renderer = TestRenderer.create(screen()); });

  await press(renderer);
  expect(onError).toHaveBeenLastCalledWith('Google no respondió. Inténtalo de nuevo.');
});

it('sin ID de cliente web no sale (el de Android solo no basta)', () => {
  mockExtra = { googleClientIds: { web: '', android: 'android-id', ios: '' } };
  act(() => { renderer = TestRenderer.create(screen()); });
  expect(renderer.toJSON()).toBeNull();
});

it('sin el módulo nativo (Expo Go) usa la página de Google como antes', () => {
  GoogleCredential.isAvailable.mockReturnValue(false);
  mockExtra = { googleClientIds: { web: 'web-id', android: 'android-id', ios: '' } };
  act(() => { renderer = TestRenderer.create(screen()); });

  act(() => googleButton(renderer).props.onPress());
  expect(mockPromptAsync).toHaveBeenCalled();
  expect(GoogleCredential.signIn).not.toHaveBeenCalled();
});
