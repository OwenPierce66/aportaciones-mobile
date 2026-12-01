/**
 * components/PayoutAdminCard.js
 *
 * Un pago de saldo por hacer (Administración › Pagos, solo superadministradores): a quién, cuánto
 * y a qué cuenta. La transferencia se hace por fuera; aquí se marca pagada con su clave de
 * rastreo o se rechaza con el motivo (el saldo regresa a la persona).
 */
import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import moment from 'moment';
import 'moment/locale/es';
import api from '@api';
import { formatMoney } from '../utils/subscriptions';
import { confirmAction, showError } from '../utils/adminActions';

const STATUS = { requested: 'Por pagar', paid: 'Pagado', rejected: 'Rechazado', canceled: 'Cancelado por la persona' };

const groupClabe = (clabe) => String(clabe || '').replace(/(\d{3})(\d{3})(\d{11})(\d)/, '$1 $2 $3 $4');

const PayoutAdminCard = ({ payout, onReviewed }) => {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const person = payout.user;
  const name = person ? (person.username ? `@${person.username}` : person.name || 'Sin usuario') : 'Cuenta eliminada';
  const open = payout.status === 'requested';
  const value = text.trim();

  const review = async (status) => {
    setBusy(true);
    try {
      await api.patch(`admin/payouts/${payout.id}/`, status === 'paid' ? { status, reference: value } : { status, note: value });
      onReviewed?.();
    } catch (error) {
      const data = error.response?.data || {};
      showError('No se pudo guardar', [].concat(data.detail ?? data.reference ?? data.note ?? 'Inténtalo de nuevo.')[0]);
    } finally {
      setBusy(false);
    }
  };

  const pay = () => {
    if (!value) return showError('Falta la clave de rastreo', 'Escribe la clave de rastreo o el folio de la transferencia que ya hiciste.');
    return confirmAction(
      'Marcar como pagado',
      `¿Ya transferiste ${formatMoney(payout.amount_mxn, 'mxn')} a ${payout.holder_name}? Le avisaremos a la persona.`,
      () => review('paid'), false, 'Ya transferí',
    );
  };
  const reject = () => {
    if (!value) return showError('Falta el motivo', 'Escribe por qué no se puede pagar: la persona lo verá.');
    return confirmAction(
      'Rechazar el pago', `El saldo regresa a ${name} y verá este motivo: «${value}».`, () => review('rejected'), true, 'Rechazar',
    );
  };

  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{name}</Text>
          <Text style={styles.small}>
            {STATUS[payout.status]} · {moment(payout.paid_at || payout.requested_at).locale('es').format('D MMM YYYY, HH:mm')}
            {person && person.is_active === false ? ' · cuenta suspendida' : ''}
          </Text>
        </View>
        <Text style={styles.amount}>{formatMoney(payout.amount_mxn, 'mxn')}</Text>
      </View>
      <View style={styles.account}>
        <Text style={styles.accountText} selectable>{payout.holder_name}</Text>
        {payout.clabe ? <Text style={styles.clabe} selectable>{groupClabe(payout.clabe)}</Text> : null}
      </View>
      {open && Number(payout.balance_mxn) < 0 ? (
        <View style={styles.warning}>
          <Ionicons name="warning-outline" size={18} color="#e03131" />
          <Text style={styles.warningText}>
            Hubo un reembolso o una disputa: si pagas esto, su saldo queda en {formatMoney(payout.balance_mxn, 'mxn')}. Recházalo
            para que lo pida otra vez.
          </Text>
        </View>
      ) : null}
      {payout.reference ? <Text style={styles.small} selectable>Rastreo: {payout.reference}</Text> : null}
      {payout.note ? <Text style={styles.small}>Motivo: {payout.note}</Text> : null}
      {open ? (
        <>
          <TextInput
            style={styles.input}
            placeholder="Clave de rastreo, o motivo si lo rechazas"
            placeholderTextColor="#868e96"
            value={text}
            onChangeText={setText}
            maxLength={120}
            accessibilityLabel="Clave de rastreo o motivo"
          />
          <View style={styles.actions}>
            <TouchableOpacity style={[styles.action, styles.actionPay]} onPress={pay} disabled={busy} accessibilityRole="button">
              {busy ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.actionPayText}>Ya lo pagué</Text>}
            </TouchableOpacity>
            <TouchableOpacity style={styles.action} onPress={reject} disabled={busy} accessibilityRole="button">
              <Text style={styles.actionRejectText}>Rechazar</Text>
            </TouchableOpacity>
          </View>
        </>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  card: { backgroundColor: '#fff', borderRadius: 14, marginBottom: 10, padding: 14, elevation: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { fontSize: 15, fontWeight: '800', color: '#212529' },
  small: { fontSize: 12, lineHeight: 17, color: '#868e96', marginTop: 3 },
  amount: { fontSize: 18, fontWeight: '800', color: '#2b8a3e' },
  account: { backgroundColor: '#f8f9fa', borderRadius: 10, padding: 10, marginTop: 10 },
  accountText: { fontSize: 14, color: '#343a40', fontWeight: '600' },
  clabe: { fontSize: 15, color: '#343a40', marginTop: 2, letterSpacing: 0.5 },
  warning: { flexDirection: 'row', gap: 8, backgroundColor: '#fff5f5', borderRadius: 10, padding: 10, marginTop: 10 },
  warningText: { flex: 1, fontSize: 12, lineHeight: 17, color: '#c92a2a' },
  input: { minHeight: 44, borderWidth: 1, borderColor: '#dee2e6', borderRadius: 12, paddingHorizontal: 12, marginTop: 12, fontSize: 14, color: '#212529' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 10 },
  action: { flex: 1, minHeight: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 21, backgroundColor: '#fff0f0' },
  actionPay: { backgroundColor: '#2f9e44' },
  actionPayText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  actionRejectText: { color: '#c92a2a', fontSize: 14, fontWeight: '700' },
});

export default PayoutAdminCard;
