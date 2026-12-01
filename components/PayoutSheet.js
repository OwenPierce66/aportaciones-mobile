/**
 * components/PayoutSheet.js
 *
 * Pedir el pago del saldo: a nombre de quién y a qué CLABE. La CLABE se revisa aquí y en el
 * servidor (trae un dígito verificador). Los datos bancarios piden consentimiento expreso.
 */
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import api from '@api';
import Modal from './Modal';
import { formatMoney } from '../utils/subscriptions';
import { openPrivacyPolicy } from './PrivacyLink';

const WEIGHTS = [3, 7, 1];

/** 18 números con su dígito verificador. */
export const isValidClabe = (value) => {
  const digits = String(value || '').replace(/\s/g, '');
  if (!/^\d{18}$/.test(digits)) return false;
  const total = [...digits.slice(0, 17)].reduce((sum, digit, index) => sum + ((Number(digit) * WEIGHTS[index % 3]) % 10), 0);
  return (10 - (total % 10)) % 10 === Number(digits[17]);
};

const Check = ({ checked, onChange, error, label, children }) => (
  <View style={styles.checkRow}>
    <TouchableOpacity
      onPress={() => onChange(!checked)}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
    >
      <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={22} color={checked ? '#2f9e44' : error ? '#e03131' : '#868e96'} />
    </TouchableOpacity>
    <Text style={[styles.checkText, error && styles.checkTextError]}>{children}</Text>
  </View>
);

const PayoutSheet = ({ visible, onClose, amount, lastAccount, onDone }) => {
  const [reuse, setReuse] = useState(false);
  const [holder, setHolder] = useState('');
  const [clabe, setClabe] = useState('');
  const [isAdult, setIsAdult] = useState(false);
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setReuse(Boolean(lastAccount));
    setHolder('');
    setClabe('');
    setIsAdult(false);
    setConsent(false);
    setErrors({});
    setBusy(false);
  }, [visible]);

  const clear = (field) => setErrors((current) => ({ ...current, [field]: null, detail: null }));

  const submit = async () => {
    if (busy) return;
    const found = {};
    if (!reuse && holder.trim().length < 5) found.holder_name = 'Escribe el nombre completo del titular de la cuenta.';
    if (!reuse && !isValidClabe(clabe)) found.clabe = 'Esa CLABE no es válida. Son 18 números: revísala en la app de tu banco.';
    if (!isAdult) found.is_adult = true;
    if (!consent) found.data_consent = true;
    if (Object.keys(found).length) {
      setErrors({ ...found, detail: found.is_adult || found.data_consent ? 'Marca las dos casillas para continuar.' : null });
      return;
    }
    setBusy(true);
    setErrors({});
    try {
      const account = reuse ? { reuse_account: true } : { holder_name: holder.trim(), clabe: clabe.replace(/\s/g, '') };
      const { data } = await api.post('earnings/payouts/', { ...account, is_adult: true, data_consent: true });
      onDone?.(data);
    } catch (error) {
      const data = error.response?.data || {};
      const first = (value) => [].concat(value ?? [])[0];
      setErrors({
        holder_name: first(data.holder_name),
        clabe: first(data.clabe),
        detail: first(data.detail) || (data.holder_name || data.clabe ? null : 'No se pudo pedir tu pago. Revisa tu conexión e inténtalo de nuevo.'),
      });
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={busy ? undefined : onClose} accessibilityLabel="Cerrar" />
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <ScrollView keyboardShouldPersistTaps="handled" bounces={false}>
            <Text style={styles.title}>Pedir {formatMoney(amount, 'mxn')}</Text>
            <Text style={styles.subtitle}>Te lo mandamos por transferencia a una cuenta de banco en México, a tu nombre.</Text>

            {lastAccount ? (
              <View style={styles.choices}>
                {[[true, `${lastAccount.holder_name} ••${lastAccount.clabe_last4}`], [false, 'Otra cuenta']].map(([value, label]) => (
                  <TouchableOpacity
                    key={label}
                    style={[styles.choice, reuse === value && styles.choiceActive]}
                    onPress={() => setReuse(value)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: reuse === value }}
                  >
                    <Text style={[styles.choiceText, reuse === value && styles.choiceTextActive]} numberOfLines={1}>{label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}

            {!reuse ? (
              <>
                <TextInput
                  style={[styles.input, errors.holder_name && styles.inputError]}
                  placeholder="Nombre completo del titular"
                  placeholderTextColor="#868e96"
                  value={holder}
                  onChangeText={(value) => { setHolder(value); clear('holder_name'); }}
                  maxLength={120}
                  autoCapitalize="words"
                />
                {errors.holder_name ? <Text style={styles.error}>{errors.holder_name}</Text> : null}
                <TextInput
                  style={[styles.input, errors.clabe && styles.inputError]}
                  placeholder="CLABE (18 números)"
                  placeholderTextColor="#868e96"
                  value={clabe}
                  onChangeText={(value) => { setClabe(value.replace(/[^\d ]/g, '')); clear('clabe'); }}
                  keyboardType="number-pad"
                  maxLength={23}
                />
                {errors.clabe ? <Text style={styles.error}>{errors.clabe}</Text> : null}
              </>
            ) : null}

            <Check checked={isAdult} onChange={(value) => { setIsAdult(value); clear('is_adult'); }} error={errors.is_adult} label="Tengo 18 años o más">
              Tengo 18 años o más y la cuenta es mía.
            </Check>
            <Check checked={consent} onChange={(value) => { setConsent(value); clear('data_consent'); }} error={errors.data_consent} label="Acepto el uso de mis datos bancarios">
              Acepto que usen mi nombre y mi CLABE para pagarme, como dice la{' '}
              <Text style={styles.link} onPress={openPrivacyPolicy} accessibilityRole="link">Política de privacidad</Text>.
            </Check>
            {errors.detail ? <Text style={styles.error}>{errors.detail}</Text> : null}

            <TouchableOpacity style={styles.button} onPress={submit} disabled={busy} accessibilityRole="button" accessibilityLabel="Confirmar solicitud de pago">
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Pedir mi pago</Text>}
            </TouchableOpacity>
            <TouchableOpacity style={styles.cancel} onPress={onClose} disabled={busy} accessibilityRole="button">
              <Text style={styles.cancelText}>Cancelar</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { maxHeight: '90%', backgroundColor: '#fff', borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 18, paddingTop: 10, paddingBottom: Platform.OS === 'ios' ? 30 : 16 },
  handle: { width: 42, height: 4, borderRadius: 2, backgroundColor: '#d9dde1', alignSelf: 'center', marginBottom: 14 },
  title: { fontSize: 20, fontWeight: '800', color: '#212529' },
  subtitle: { fontSize: 13, lineHeight: 18, color: '#868e96', marginTop: 4, marginBottom: 14 },
  choices: { gap: 8, marginBottom: 12 },
  choice: { minHeight: 44, justifyContent: 'center', borderRadius: 12, borderWidth: 1, borderColor: '#dee2e6', paddingHorizontal: 14 },
  choiceActive: { borderColor: '#2f9e44', backgroundColor: '#ebfbee' },
  choiceText: { fontSize: 14, color: '#495057', fontWeight: '600' },
  choiceTextActive: { color: '#2b8a3e' },
  input: { minHeight: 48, borderWidth: 1, borderColor: '#dee2e6', borderRadius: 12, paddingHorizontal: 14, fontSize: 15, color: '#212529', marginBottom: 8 },
  inputError: { borderColor: '#e03131' },
  error: { color: '#e03131', fontSize: 12, lineHeight: 17, marginBottom: 8 },
  checkRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginVertical: 8 },
  checkText: { flex: 1, fontSize: 13, lineHeight: 19, color: '#343a40', paddingTop: 1 },
  checkTextError: { color: '#e03131' },
  link: { color: '#1c7ed6', fontWeight: '600' },
  button: { minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: '#2f9e44', marginTop: 10 },
  buttonText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  cancel: { alignItems: 'center', paddingVertical: 14 },
  cancelText: { color: '#495057', fontSize: 14, fontWeight: '600' },
});

export default PayoutSheet;
