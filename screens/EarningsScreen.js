/**
 * screens/EarningsScreen.js
 *
 * Mi saldo: lo que otras personas le pagan a mi perfil, menos lo que cobra Stripe o Google Play
 * y la comisión. Desde aquí se pide el pago; quien administra la app hace la transferencia.
 */
import React, { useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import moment from 'moment';
import 'moment/locale/es';
import api from '@api';
import PayoutSheet from '@components/PayoutSheet';
import { topBarPadding } from '../utils/topBar';
import { formatMoney } from '../utils/subscriptions';
import { confirmAction, showError } from '../utils/adminActions';

export const EARNINGS_KEY = ['earnings'];

const day = (value) => moment(value).locale('es').format('D [de] MMM YYYY');
const pesos = (value) => formatMoney(value, 'mxn');

const EARNING_STATUS = {
  available: { label: 'Disponible', color: '#2f9e44' },
  pending: { label: 'Por liberar', color: '#e67700' },
  refunded: { label: 'Reembolsado', color: '#868e96' },
  disputed: { label: 'En disputa', color: '#e03131' },
};
const PAYOUT_STATUS = {
  requested: { label: 'En camino', color: '#e67700', icon: 'time-outline' },
  paid: { label: 'Pagado', color: '#2f9e44', icon: 'checkmark-circle-outline' },
  rejected: { label: 'No se pudo pagar', color: '#e03131', icon: 'alert-circle-outline' },
  canceled: { label: 'Cancelado', color: '#868e96', icon: 'close-circle-outline' },
};

/** Por qué aún no se puede pedir el pago (o null si ya se puede). */
export const payoutBlockedReason = (data) => {
  if (!data || data.can_request) return null;
  if (data.payouts?.some((payout) => payout.status === 'requested')) return 'Ya pediste tu pago: está en camino.';
  if (Number(data.available_mxn) < 0) return 'Hubo un reembolso después de pagarte: se descuenta de lo que siga llegando.';
  return `Puedes cobrar cuando tengas ${pesos(data.min_payout_mxn)} disponibles.`;
};

const EarningsScreen = ({ navigation }) => {
  const queryClient = useQueryClient();
  const { data, isLoading, isError, isRefetching, refetch } = useQuery({
    queryKey: EARNINGS_KEY,
    queryFn: async () => (await api.get('earnings/')).data,
    refetchOnMount: 'always',
  });
  const [sheetVisible, setSheetVisible] = useState(false);
  const [cancelingId, setCancelingId] = useState(null);

  const blockedReason = payoutBlockedReason(data);
  const items = data?.items ?? [];
  const payouts = data?.payouts ?? [];

  const cancel = (payout) => confirmAction(
    'Cancelar la solicitud',
    `Los ${pesos(payout.amount_mxn)} regresan a tu saldo.`,
    async () => {
      setCancelingId(payout.id);
      try {
        const response = await api.delete(`earnings/payouts/${payout.id}/`);
        queryClient.setQueryData(EARNINGS_KEY, response.data);
      } catch (error) {
        showError('No se pudo cancelar', error.response?.data?.detail || 'Inténtalo de nuevo.');
        refetch();
      } finally {
        setCancelingId(null);
      }
    },
    true,
    'Cancelar solicitud',
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('ProfileMain'))}
          style={styles.backButton}
          accessibilityLabel="Regresar"
        >
          <Ionicons name="arrow-back" size={24} color="#212529" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Mi saldo</Text>
        <View style={{ width: 32 }} />
      </View>

      {isLoading ? (
        <ActivityIndicator size="large" color="#2f9e44" style={styles.loader} />
      ) : isError || !data ? (
        <TouchableOpacity onPress={() => refetch()}>
          <Text style={styles.empty}>No se pudo cargar tu saldo. Toca para reintentar.</Text>
        </TouchableOpacity>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} />}
        >
          <View style={styles.card}>
            <Text style={styles.cardLabel}>Disponible</Text>
            <Text style={[styles.amount, Number(data.available_mxn) < 0 && styles.amountNegative]}>{pesos(data.available_mxn)}</Text>
            <View style={styles.smallRow}>
              <View style={styles.smallBox}>
                <Text style={styles.smallLabel}>Por liberar</Text>
                <Text style={styles.smallAmount}>{pesos(data.pending_mxn)}</Text>
                {data.next_release ? <Text style={styles.smallHint}>Lo próximo: {day(data.next_release)}</Text> : null}
              </View>
              <View style={styles.smallBox}>
                <Text style={styles.smallLabel}>Ya te pagamos</Text>
                <Text style={styles.smallAmount}>{pesos(data.paid_mxn)}</Text>
              </View>
            </View>
            <TouchableOpacity
              style={[styles.button, blockedReason && styles.buttonDisabled]}
              onPress={() => setSheetVisible(true)}
              disabled={Boolean(blockedReason)}
              accessibilityRole="button"
              accessibilityLabel="Pedir mi pago"
            >
              <Ionicons name="cash-outline" size={18} color="#fff" />
              <Text style={styles.buttonText}>Pedir mi pago</Text>
            </TouchableOpacity>
            {blockedReason ? <Text style={styles.reason}>{blockedReason}</Text> : null}
          </View>

          <Text style={styles.explain}>
            Cuando alguien le paga una suscripción a tu perfil, el dinero es tuyo, menos lo que cobra Stripe o Google Play
            y {data.commission_percent} % de comisión. Cada cobro se libera unos días después, por si hay un reembolso.
          </Text>

          {payouts.length ? <Text style={styles.sectionTitle}>Pagos</Text> : null}
          {payouts.map((payout) => {
            const status = PAYOUT_STATUS[payout.status] || PAYOUT_STATUS.requested;
            return (
              <View key={payout.id} style={styles.row}>
                <Ionicons name={status.icon} size={22} color={status.color} />
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>{pesos(payout.amount_mxn)}</Text>
                  <Text style={styles.rowSubtitle}>
                    {status.label} · {day(payout.paid_at || payout.requested_at)}
                    {payout.clabe_last4 ? ` · cuenta ••${payout.clabe_last4}` : ''}
                  </Text>
                  {payout.status === 'paid' && payout.reference ? <Text style={styles.rowSubtitle}>Rastreo: {payout.reference}</Text> : null}
                  {payout.status === 'rejected' && payout.note ? <Text style={styles.rowNote}>{payout.note}</Text> : null}
                </View>
                {payout.status === 'requested' ? (
                  <TouchableOpacity onPress={() => cancel(payout)} disabled={Boolean(cancelingId)} accessibilityRole="button">
                    {cancelingId === payout.id
                      ? <ActivityIndicator size="small" color="#e03131" />
                      : <Text style={styles.cancel}>Cancelar</Text>}
                  </TouchableOpacity>
                ) : null}
              </View>
            );
          })}

          <Text style={styles.sectionTitle}>Lo que te han pagado</Text>
          {items.length === 0 ? (
            <Text style={styles.muted}>Aún nadie le ha pagado una suscripción a tu perfil.</Text>
          ) : items.map((item) => {
            const status = EARNING_STATUS[item.status] || EARNING_STATUS.available;
            return (
              <View key={item.id} style={styles.row}>
                <Ionicons name="gift-outline" size={22} color={status.color} />
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>{item.payer?.username ? `@${item.payer.username}` : 'Alguien'}</Text>
                  <Text style={styles.rowSubtitle}>
                    Pagó {formatMoney(item.amount, item.currency)} · {day(item.charged_at)}
                  </Text>
                  <Text style={styles.rowSubtitle}>
                    {item.provider === 'google_play' ? 'Google Play' : 'Stripe'} {pesos(item.fee_mxn)} · comisión {pesos(item.commission_mxn)}
                  </Text>
                </View>
                <View style={styles.rowEnd}>
                  <Text style={styles.net}>{pesos(item.net_mxn)}</Text>
                  <Text style={[styles.badge, { color: status.color }]}>
                    {item.status === 'pending' ? day(item.available_at) : status.label}
                  </Text>
                </View>
              </View>
            );
          })}
        </ScrollView>
      )}

      {data ? (
        <PayoutSheet
          visible={sheetVisible}
          onClose={() => setSheetVisible(false)}
          amount={data.available_mxn}
          lastAccount={data.last_account}
          onDone={(summary) => {
            setSheetVisible(false);
            queryClient.setQueryData(EARNINGS_KEY, summary);
            showError('Pago pedido', 'Te avisaremos cuando hagamos la transferencia.');
          }}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#fff', paddingHorizontal: 16, paddingBottom: 14, paddingTop: topBarPadding(50), borderBottomWidth: 1, borderBottomColor: '#eee' },
  backButton: { width: 32 },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#212529' },
  loader: { marginTop: 40 },
  empty: { textAlign: 'center', color: '#868e96', marginTop: 40, paddingHorizontal: 24 },
  content: { padding: 16, paddingBottom: 40 },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 18 },
  cardLabel: { fontSize: 13, fontWeight: '700', color: '#868e96' },
  amount: { fontSize: 32, fontWeight: '800', color: '#2b8a3e', marginTop: 2 },
  amountNegative: { color: '#e03131' },
  smallRow: { flexDirection: 'row', gap: 12, marginTop: 14 },
  smallBox: { flex: 1, backgroundColor: '#f8f9fa', borderRadius: 12, padding: 12 },
  smallLabel: { fontSize: 12, color: '#868e96', fontWeight: '600' },
  smallAmount: { fontSize: 17, fontWeight: '800', color: '#343a40', marginTop: 2 },
  smallHint: { fontSize: 11, color: '#868e96', marginTop: 3 },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, borderRadius: 14, backgroundColor: '#2f9e44', marginTop: 16 },
  buttonDisabled: { backgroundColor: '#adb5bd' },
  buttonText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  reason: { fontSize: 13, lineHeight: 18, color: '#868e96', textAlign: 'center', marginTop: 10 },
  explain: { fontSize: 12, lineHeight: 18, color: '#868e96', marginTop: 12, marginHorizontal: 4 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#343a40', marginTop: 22, marginBottom: 10 },
  muted: { fontSize: 13, color: '#868e96' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 8 },
  rowText: { flex: 1 },
  rowTitle: { fontSize: 14, fontWeight: '700', color: '#343a40' },
  rowSubtitle: { fontSize: 12, lineHeight: 17, color: '#868e96', marginTop: 2 },
  rowNote: { fontSize: 12, lineHeight: 17, color: '#e03131', marginTop: 4 },
  rowEnd: { alignItems: 'flex-end' },
  net: { fontSize: 14, fontWeight: '800', color: '#343a40' },
  badge: { fontSize: 11, fontWeight: '700', marginTop: 3 },
  cancel: { color: '#e03131', fontSize: 13, fontWeight: '700', padding: 4 },
});

export default EarningsScreen;
