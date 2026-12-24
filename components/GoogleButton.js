/**
 * components/GoogleButton.js
 *
 * Botón que abre Google para elegir una cuenta y entrega su id_token, que solo el servidor
 * verifica: Iniciar sesión lo cambia por la sesión (GoogleSignInButton) y Eliminar cuenta lo
 * usa para confirmar que eres tú.
 *
 * - Android: nativo con Credential Manager (modules/google-credential). Solo necesita el ID de
 *   cliente WEB (GOOGLE_WEB_CLIENT_ID): el id_token sale para él. Google además pide, en el mismo
 *   proyecto de Google Cloud, un cliente Android con el paquete y la SHA-1 de la firma.
 * - Web e iOS (y Android sin el módulo nativo, como Expo Go): expo-auth-session con el ID de
 *   cliente de la plataforma (GOOGLE_WEB_CLIENT_ID, GOOGLE_IOS_CLIENT_ID o GOOGLE_ANDROID_CLIENT_ID).
 * Sin el ID que hace falta, el botón no sale.
 *
 * `label`: el texto. `onIdToken(idToken)`: qué hacer con el token. `busy`: muestra que se
 * está usando. `onError(message)`: dónde mostrar un error ('' al volver a intentar).
 */
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import * as GoogleCredential from '../modules/google-credential';

// En la web, la ventana de Google devuelve aquí el resultado y se cierra.
WebBrowser.maybeCompleteAuthSession();

const googleClientIds = () => Constants.expoConfig?.extra?.googleClientIds ?? {};

const usesNativeGoogle = () => Platform.OS === 'android' && GoogleCredential.isAvailable();

export const hasGoogleClientId = () => {
  const clientIds = googleClientIds();
  if (usesNativeGoogle()) return Boolean(clientIds.web);
  return Boolean(Platform.OS === 'web' ? clientIds.web : clientIds[Platform.OS]);
};

const NO_RESPONSE = 'Google no respondió. Inténtalo de nuevo.';

const ButtonView = ({ label, busy, off, onPress }) => (
  <TouchableOpacity
    style={[styles.button, off && styles.buttonDisabled]}
    onPress={onPress}
    disabled={off}
    activeOpacity={0.8}
    accessibilityRole="button"
    accessibilityLabel={label}
  >
    {busy ? <ActivityIndicator color="#444" /> : (
      <>
        <Ionicons name="logo-google" size={20} color="#db4437" />
        <Text style={styles.text}>{label}</Text>
      </>
    )}
  </TouchableOpacity>
);

// Android: la hoja de Google del sistema.
const NativeGoogleButton = ({ label, onIdToken, busy = false, disabled = false, onError }) => {
  const [asking, setAsking] = useState(false);
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);

  const ask = async () => {
    onError?.('');
    setAsking(true);
    try {
      const idToken = await GoogleCredential.signIn(googleClientIds().web);
      if (idToken) onIdToken(idToken);
    } catch (error) {
      onError?.(error?.code === 'ERR_GOOGLE_NO_ACCOUNT'
        ? 'Agrega una cuenta de Google en tu teléfono e inténtalo de nuevo.'
        : NO_RESPONSE);
    } finally {
      if (mounted.current) setAsking(false);
    }
  };

  return <ButtonView label={label} busy={busy} off={busy || disabled || asking} onPress={ask} />;
};

// Web e iOS: la página de Google en el navegador.
const BrowserGoogleButton = ({ label, onIdToken, busy = false, disabled = false, onError }) => {
  const clientIds = googleClientIds();
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    webClientId: clientIds.web || undefined,
    androidClientId: clientIds.android || undefined,
    iosClientId: clientIds.ios || undefined,
    selectAccount: true,
  });

  useEffect(() => {
    if (response?.type === 'error') {
      onError?.(NO_RESPONSE);
      return;
    }
    const idToken = response?.type === 'success' ? response.params?.id_token : null;
    if (idToken) onIdToken(idToken);
  }, [response]);

  return (
    <ButtonView
      label={label}
      busy={busy}
      off={!request || busy || disabled}
      onPress={() => {
        onError?.('');
        promptAsync();
      }}
    />
  );
};

const GoogleButton = (props) => {
  if (!hasGoogleClientId()) return null;
  return usesNativeGoogle() ? <NativeGoogleButton {...props} /> : <BrowserGoogleButton {...props} />;
};

const styles = StyleSheet.create({
  button: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#cccccc',
    backgroundColor: '#fff',
  },
  buttonDisabled: { opacity: 0.6 },
  text: { color: '#333', fontSize: 16, fontWeight: '600' },
});

export default GoogleButton;
