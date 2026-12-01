/**
 * screens/TermsScreen.js
 *
 * Se muestra en lugar de la app a quien tiene sesión y no ha aceptado los términos vigentes
 * (entró con Google, su cuenta es anterior o los términos cambiaron). Sin aceptarlos se puede
 * cerrar la sesión o eliminar la cuenta.
 */
import React, { useContext, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import api from '@api';
import { AuthContext } from '@app';
import TermsConsent from '@components/TermsConsent';

const POINTS = [
  ['create-outline', 'Lo que publicas es tuyo, y eres responsable de ello.'],
  ['hand-left-outline', 'No se permite acosar, odiar, engañar ni publicar contenido sexual, violento o ilegal.'],
  ['flag-outline', 'Puedes reportar contenido y personas, y bloquear a quien quieras.'],
  ['shield-checkmark-outline', 'Si alguien incumple, podemos ocultar o borrar lo que publicó y suspender su cuenta.'],
];

const TermsScreen = ({ navigation }) => {
  const { user, signOut, refreshCurrentUser } = useContext(AuthContext);
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const accept = async () => {
    if (busy) return;
    if (!checked) {
      setError('Marca la casilla para continuar.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api.post('users/me/accept-terms/', { version: user?.terms_version });
      // Con los términos aceptados, App.js muestra la app.
      await refreshCurrentUser();
    } catch (requestError) {
      // Si cambiaron mientras tanto, se vuelve a pedir cuál es la versión vigente.
      if (requestError.response?.status === 400) await refreshCurrentUser().catch(() => {});
      setError(requestError.response?.data?.detail || 'No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.');
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container} style={styles.screen}>
      <Ionicons name="document-text-outline" size={44} color="#1c7ed6" style={styles.icon} />
      <Text style={styles.title}>Antes de continuar</Text>
      <Text style={styles.subtitle}>Para usar Aportaciones necesitas aceptar los términos de uso.</Text>
      <View style={styles.card}>
        {POINTS.map(([icon, text]) => (
          <View key={text} style={styles.point}>
            <Ionicons name={icon} size={20} color="#495057" />
            <Text style={styles.pointText}>{text}</Text>
          </View>
        ))}
      </View>
      <TermsConsent
        checked={checked}
        onChange={(value) => { setChecked(value); setError(''); }}
        error={error}
      />
      <TouchableOpacity
        style={[styles.button, (!checked || busy) && styles.buttonDisabled]}
        onPress={accept}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel="Aceptar y continuar"
      >
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Aceptar y continuar</Text>}
      </TouchableOpacity>
      <View style={styles.footer}>
        <TouchableOpacity onPress={() => signOut()} accessibilityRole="button">
          <Text style={styles.footerLink}>Cerrar sesión</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => navigation.navigate('DeleteAccount')} accessibilityRole="button">
          <Text style={[styles.footerLink, styles.deleteLink]}>Eliminar mi cuenta</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fff' },
  container: { flexGrow: 1, justifyContent: 'center', padding: 24, width: '100%', maxWidth: 560, alignSelf: 'center' },
  icon: { alignSelf: 'center', marginBottom: 10 },
  title: { fontSize: 24, fontWeight: '800', color: '#1a1a2e', textAlign: 'center' },
  subtitle: { fontSize: 15, lineHeight: 21, color: '#495057', textAlign: 'center', marginTop: 6, marginBottom: 20 },
  card: { backgroundColor: '#f1f3f5', borderRadius: 14, padding: 16, gap: 14, marginBottom: 20 },
  point: { flexDirection: 'row', gap: 12 },
  pointText: { flex: 1, fontSize: 14, lineHeight: 20, color: '#343a40' },
  button: { backgroundColor: '#1c7ed6', borderRadius: 12, minHeight: 50, alignItems: 'center', justifyContent: 'center', marginTop: 20 },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  footer: { flexDirection: 'row', justifyContent: 'center', gap: 28, marginTop: 22 },
  footerLink: { color: '#495057', fontSize: 14, fontWeight: '600', padding: 6 },
  deleteLink: { color: '#e03131' },
});

export default TermsScreen;
