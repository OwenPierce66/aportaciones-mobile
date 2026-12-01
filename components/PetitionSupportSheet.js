import React, { useEffect, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Platform,
  ActivityIndicator, KeyboardAvoidingView, Alert,
} from 'react-native';
import Modal from './Modal';
import { Ionicons } from '@expo/vector-icons';
import { usePetitionSupportCheckout } from '@hooks/usePetitionSupport';
import { CURRENCIES, amountError, formatMoney, parseAmount, subscriptionErrorMessage } from '../utils/subscriptions';
import SupportAmountFields from './SupportAmountFields';
import PlayPurchaseSheet from './PlayPurchaseSheet';
import { SUPPORT_TIERS, USES_PLAY_BILLING } from '../utils/playBilling';

// Lo mismo que dicen los términos de uso (sección Pagos).
const WHO_RECEIVES = 'Lo recibe quien administra Aportaciones, no quien hizo la petición.';

/**
 * Hoja para apoyar monetariamente una petición: un pago único (mínimo 10 MXN o
 * 1 USD) en Stripe Checkout. La puede usar quien creó la petición y cualquier otra persona.
 * En Android se usa PlayPetitionSupportSheet (abajo).
 */
const PetitionSupportSheet = ({ visible, onClose, task, isOwner = false }) => {
  const { startCheckout, isStarting } = usePetitionSupportCheckout();
  const [currency, setCurrency] = useState('mxn');
  const [amountText, setAmountText] = useState(String(CURRENCIES.mxn.recommended));
  const [serverError, setServerError] = useState(null);

  useEffect(() => {
    if (!visible) return;
    setCurrency('mxn');
    setAmountText(String(CURRENCIES.mxn.recommended));
    setServerError(null);
  }, [visible]);

  const chooseCurrency = (code) => {
    setCurrency(code);
    setAmountText(String(CURRENCIES[code].recommended));
    setServerError(null);
  };

  const error = amountError(amountText, currency, '');
  const amount = parseAmount(amountText);

  const handlePay = async () => {
    if (error || isStarting || !task?.id) return;
    setServerError(null);
    try {
      await startCheckout(task.id, { amount: amountText.trim().replace(',', '.'), currency });
      onClose?.();
    } catch (err) {
      const message = subscriptionErrorMessage(err);
      if (err?.response?.status === 400) setServerError(message);
      else Alert.alert('No se pudo iniciar el pago', message);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} accessibilityLabel="Cerrar" />
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Ionicons name="cash-outline" size={26} color="#2f9e44" />
            <View style={styles.headerText}>
              <Text style={styles.title}>Apoyar petición</Text>
              <Text style={styles.subtitle} numberOfLines={2}>
                {task?.title ? `«${task.title}». ` : ''}
                {isOwner
                  ? 'Es tu petición: lo que aportes también suma al total recaudado.'
                  : 'Tu aporte se suma al total recaudado de la petición.'}
              </Text>
            </View>
          </View>

          <SupportAmountFields
            currency={currency}
            amountText={amountText}
            onChangeCurrency={chooseCurrency}
            onChangeAmount={(text) => { setAmountText(text); setServerError(null); }}
            error={error || serverError}
          />

          <View style={styles.whoReceives}>
            <Ionicons name="information-circle-outline" size={18} color="#495057" />
            <Text style={styles.whoReceivesText}>{WHO_RECEIVES}</Text>
          </View>

          <TouchableOpacity
            style={[styles.payButton, (error || isStarting) && styles.payButtonDisabled]}
            onPress={handlePay}
            disabled={Boolean(error) || isStarting}
            accessibilityRole="button"
            accessibilityLabel="Ir a pagar el apoyo"
          >
            {isStarting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.payText}>{error ? 'Ir a pagar' : `Apoyar con ${formatMoney(amount, currency)}`}</Text>
            )}
          </TouchableOpacity>
          <Text style={styles.footnote}>El pago se hace de forma segura en Stripe. No se repite: es un solo cobro.</Text>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 30 : 16,
  },
  handle: { width: 42, height: 4, borderRadius: 2, backgroundColor: '#d9dde1', alignSelf: 'center', marginBottom: 12 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 14 },
  headerText: { flex: 1 },
  title: { fontSize: 18, fontWeight: '800', color: '#222' },
  subtitle: { fontSize: 13, color: '#777', marginTop: 3 },
  whoReceives: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#f1f3f5', borderRadius: 12, padding: 10, marginBottom: 12 },
  whoReceivesText: { flex: 1, fontSize: 13, lineHeight: 18, color: '#343a40' },
  payButton: { height: 48, borderRadius: 14, backgroundColor: '#2f9e44', alignItems: 'center', justifyContent: 'center' },
  payButtonDisabled: { backgroundColor: '#adb5bd' },
  payText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  footnote: { fontSize: 11, color: '#999', textAlign: 'center', marginTop: 10 },
});

/** Android: apoyo con uno de los montos fijos, pagado con Google Play. */
const PlayPetitionSupportSheet = ({ visible, onClose, task, isOwner = false }) => {
  const { startPlayPurchase } = usePetitionSupportCheckout();
  return (
    <PlayPurchaseSheet
      visible={visible}
      onClose={onClose}
      icon="cash-outline"
      title="Apoyar petición"
      subtitle={`${task?.title ? `«${task.title}». ` : ''}${isOwner
        ? 'Es tu petición: lo que aportes también suma al total recaudado.'
        : 'Tu aporte se suma al total recaudado de la petición.'} ${WHO_RECEIVES}`}
      options={SUPPORT_TIERS.map(({ tier, product }) => ({ key: product, tier }))}
      buttonLabel={(price) => `Apoyar con ${price}`}
      footnote="El pago se hace con Google Play. No se repite: es un solo cobro."
      onBuy={(option) => (task?.id ? startPlayPurchase(task.id, option.tier) : { status: 'cancelled' })}
      doneMessage="Tu apoyo ya se sumó a la petición."
    />
  );
};

export default USES_PLAY_BILLING ? PlayPetitionSupportSheet : PetitionSupportSheet;
