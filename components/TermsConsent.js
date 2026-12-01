/**
 * components/TermsConsent.js
 *
 * Casilla para aceptar los términos de uso (crear la cuenta y TermsScreen). Los enlaces abren
 * las páginas públicas del backend, así que siempre son los vigentes.
 */
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { openPrivacyPolicy, openTerms } from './PrivacyLink';

export const MINIMUM_AGE = 13;

const TermsConsent = ({ checked, onChange, error, style }) => (
  <View style={style}>
    <View style={styles.row}>
      <TouchableOpacity
        onPress={() => onChange(!checked)}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        accessibilityLabel="Acepto los términos de uso"
      >
        <Ionicons
          name={checked ? 'checkbox' : 'square-outline'}
          size={24}
          color={checked ? '#1c7ed6' : error ? '#e74c3c' : '#868e96'}
        />
      </TouchableOpacity>
      <Text style={styles.text}>
        <Text onPress={() => onChange(!checked)}>Tengo {MINIMUM_AGE} años o más y acepto los </Text>
        <Text style={styles.link} onPress={openTerms} accessibilityRole="link">Términos de uso</Text>
        <Text onPress={() => onChange(!checked)}>. Leí la </Text>
        <Text style={styles.link} onPress={openPrivacyPolicy} accessibilityRole="link">Política de privacidad</Text>.
      </Text>
    </View>
    {error ? <Text style={styles.error}>{error}</Text> : null}
  </View>
);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  text: { flex: 1, fontSize: 14, lineHeight: 20, color: '#343a40', paddingTop: 2 },
  link: { color: '#1c7ed6', fontWeight: '600' },
  error: { color: '#e74c3c', fontSize: 12, marginTop: 6, marginLeft: 34 },
});

export default TermsConsent;
