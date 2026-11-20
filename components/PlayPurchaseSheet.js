import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform, ActivityIndicator, Alert } from 'react-native';
import Modal from './Modal';
import { Ionicons } from '@expo/vector-icons';
import { fetchPlayPrices } from '../utils/playStore';
import { fallbackPrice } from '../utils/playBilling';
import { subscriptionErrorMessage } from '../utils/subscriptions';

/**
 * Hoja de compra con Google Play (app de Android): niveles fijos en vez de monto libre.
 *
 * - options: [{ key, tier }] — `key` es el producto (o plan base) en Google Play.
 * - subscription: si los precios salen de la suscripción (planes base) o de productos únicos.
 * - buttonLabel(price): texto del botón con el precio del nivel elegido.
 * - onBuy(option): hace la compra; resuelve { status: 'confirmed' | 'pending' | 'cancelled' }.
 * - doneMessage: lo que se dice al confirmarse el pago.
 */
const PlayPurchaseSheet = ({
  visible, onClose, icon, title, subtitle, options, subscription = false,
  buttonLabel, footnote, onBuy, doneMessage,
}) => {
  const [selected, setSelected] = useState(options[0]?.key);
  const [prices, setPrices] = useState({});
  const [isBuying, setIsBuying] = useState(false);
  const [serverError, setServerError] = useState(null);

  useEffect(() => {
    if (!visible) return undefined;
    setSelected(options[0]?.key);
    setServerError(null);
    let cancelled = false;
    fetchPlayPrices(subscription ? { subscription: true } : { products: options.map((option) => option.key) })
      .then((found) => { if (!cancelled) setPrices(found); });
    return () => { cancelled = true; };
    // Las opciones son constantes de cada hoja: basta con volver a leer al abrirla.
  }, [visible]);

  const priceOf = (option) => prices[option.key] || fallbackPrice(option.tier);
  const chosen = options.find((option) => option.key === selected) || options[0];

  const handleBuy = async () => {
    if (isBuying || !chosen) return;
    setServerError(null);
    setIsBuying(true);
    try {
      const result = await onBuy(chosen);
      if (result?.status === 'confirmed') {
        onClose?.();
        Alert.alert('¡Listo!', doneMessage);
      } else if (result?.status === 'pending') {
        onClose?.();
        Alert.alert('Pago pendiente', 'Lo verás activo en cuanto Google Play confirme tu pago.');
      }
    } catch (error) {
      const message = error?.response ? subscriptionErrorMessage(error) : (error?.message || 'No se pudo completar el pago.');
      if (error?.response?.status === 400) setServerError(message);
      else Alert.alert('No se pudo completar el pago', message);
    } finally {
      setIsBuying(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} accessibilityLabel="Cerrar" />
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Ionicons name={icon} size={26} color="#2f9e44" />
            <View style={styles.headerText}>
              <Text style={styles.title}>{title}</Text>
              <Text style={styles.subtitle}>{subtitle}</Text>
            </View>
          </View>

          <View style={styles.options}>
            {options.map((option) => {
              const active = option.key === chosen?.key;
              return (
                <TouchableOpacity
                  key={option.key}
                  style={[styles.option, active && styles.optionActive]}
                  onPress={() => { setSelected(option.key); setServerError(null); }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <Text style={[styles.optionPrice, active && styles.optionPriceActive]}>{priceOf(option)}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {serverError ? <Text style={styles.error}>{serverError}</Text> : null}

          <TouchableOpacity
            style={[styles.payButton, isBuying && styles.payButtonDisabled]}
            onPress={handleBuy}
            disabled={isBuying}
            accessibilityRole="button"
          >
            {isBuying ? <ActivityIndicator color="#fff" /> : <Text style={styles.payText}>{buttonLabel(chosen ? priceOf(chosen) : '')}</Text>}
          </TouchableOpacity>
          <Text style={styles.footnote}>{footnote}</Text>
        </View>
      </View>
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
  options: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  option: {
    flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 14,
    borderRadius: 14, backgroundColor: '#f1f3f5', borderWidth: 2, borderColor: '#f1f3f5',
  },
  optionActive: { backgroundColor: '#ebfbee', borderColor: '#2f9e44' },
  optionPrice: { fontSize: 15, fontWeight: '800', color: '#555' },
  optionPriceActive: { color: '#2b8a3e' },
  error: { fontSize: 12, color: '#e03131', fontWeight: '600', marginBottom: 8 },
  payButton: { height: 48, borderRadius: 14, backgroundColor: '#2f9e44', alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  payButtonDisabled: { backgroundColor: '#adb5bd' },
  payText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  footnote: { fontSize: 11, color: '#999', textAlign: 'center', marginTop: 10 },
});

export default PlayPurchaseSheet;
