/**
 * components/PrivacyLink.js
 *
 * Enlaces a la política de privacidad y a los términos de uso (páginas públicas del backend).
 * Google Play pide que también se puedan abrir desde la app.
 */
import React from 'react';
import { Alert, Linking, StyleSheet, Text } from 'react-native';
import api from '@api';

export const privacyPolicyUrl = () => `${api.defaults?.baseURL || ''}privacidad/`;
export const termsUrl = () => `${api.defaults?.baseURL || ''}terminos/`;

const open = (url) => Linking.openURL(url).catch(() => {
  Alert.alert('No se pudo abrir', 'Inténtalo de nuevo en un momento.');
});

export const openPrivacyPolicy = () => open(privacyPolicyUrl());
export const openTerms = () => open(termsUrl());

/** Los dos enlaces; con `children`, el texto que va antes. */
const PrivacyLink = ({ children, style }) => (
  <Text style={[styles.text, style]}>
    {children}
    <Text style={styles.link} onPress={openPrivacyPolicy} accessibilityRole="link">
      Política de privacidad
    </Text>
    {'  ·  '}
    <Text style={styles.link} onPress={openTerms} accessibilityRole="link">
      Términos de uso
    </Text>
  </Text>
);

const styles = StyleSheet.create({
  text: { marginTop: 14, fontSize: 12, lineHeight: 18, color: '#868e96', textAlign: 'center' },
  link: { color: '#1c7ed6', fontWeight: '600' },
});

export default PrivacyLink;
