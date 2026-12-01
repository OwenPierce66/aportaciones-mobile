import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import Modal from './Modal';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import api from '@api';
import { formatMoney } from '../utils/subscriptions';
import CategoryFilterBar from '@components/CategoryFilterBar';
import { useProfileCategoryFilter } from '@hooks/useCategoryFilter';
import { TierTabs, TierUserRow, filterByTier, tierListStyles } from './TierUserList';

const MONEY = '#2f9e44';

/**
 * Quién apoyó monetariamente la petición y cuánto (en MXN). Es la lista de likes con el
 * dinero: las mismas pestañas por insignia y las mismas filas, con lo que apoyó cada quien.
 */
const PetitionSupportersModal = ({ visible, onClose, taskId, navigation }) => {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['petitionSupporters', String(taskId)],
    queryFn: async () => (await api.get(`tasks/${taskId}/supporters/`)).data,
    enabled: Boolean(visible && taskId),
  });
  const supporters = data?.supporters || [];
  const [activeTier, setActiveTier] = useState('all');
  // Filtro por categoría: las de cada perfil son las de sus tareas.
  const byCategory = useProfileCategoryFilter(supporters);
  useEffect(() => {
    if (visible) return;
    byCategory.setCategory('');
    setActiveTier('all');
  }, [visible]);

  const shown = filterByTier(byCategory.items, activeTier);
  const total = data?.support_total;

  const openProfile = (userId, username, userImage) => {
    onClose?.();
    navigation?.navigate('UserProfile', { userId, userName: username || 'Usuario', userAvatar: userImage });
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={onClose}>
        <View style={styles.modalContainer} onStartShouldSetResponder={() => true}>
          <View style={styles.header}>
            <Text style={styles.title}>Apoyo recaudado</Text>
            <TouchableOpacity onPress={onClose} accessibilityLabel="Cerrar">
              <Ionicons name="close" size={24} color="#555" />
            </TouchableOpacity>
          </View>

          {total ? (
            <View style={styles.summary}>
              <View style={styles.summaryStat}>
                <Ionicons name="cash-outline" size={19} color={MONEY} />
                <Text style={styles.summaryCount}>{formatMoney(total.amount_mxn, 'mxn')}</Text>
              </View>
              <View style={styles.summaryStat}>
                <Ionicons name="people-outline" size={19} color={MONEY} />
                <Text style={styles.summaryCount}>{total.supporters_count}</Text>
                <Text style={styles.summaryLabel}>{total.supporters_count === 1 ? 'persona' : 'personas'}</Text>
              </View>
            </View>
          ) : null}

          <TierTabs items={byCategory.items} activeTier={activeTier} onChange={setActiveTier} accentColor={MONEY} />
          {supporters.length ? (
            <CategoryFilterBar value={byCategory.category} onChange={byCategory.setCategory} style={styles.filterBar} />
          ) : null}

          {isLoading || byCategory.loading ? (
            <ActivityIndicator style={styles.state} size="large" color={MONEY} />
          ) : isError ? (
            <Text style={styles.emptyText}>No se pudo cargar la lista.</Text>
          ) : (
            <FlatList
              data={shown}
              keyExtractor={(item) => String(item.id)}
              ListEmptyComponent={(
                <Text style={styles.emptyText}>
                  {!supporters.length
                    ? 'Todavía nadie apoya esta petición.'
                    : byCategory.active ? 'Nadie de esta lista tiene esa categoría.' : 'No hay usuarios en esta categoría.'}
                </Text>
              )}
              renderItem={({ item }) => (
                <TierUserRow
                  item={item}
                  onNavigate={openProfile}
                  trailing={<Text style={styles.amount}>{formatMoney(item.amount_mxn, 'mxn')}</Text>}
                />
              )}
            />
          )}
        </View>
      </TouchableOpacity>
    </Modal>
  );
};

const styles = StyleSheet.create({
  ...tierListStyles,
  summary: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  summaryStat: {
    flex: 1,
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderRadius: 14,
    backgroundColor: '#ebfbee',
    borderWidth: 1,
    borderColor: '#d3f9d8',
  },
  summaryCount: { fontSize: 16, fontWeight: '800', color: '#2f343a' },
  summaryLabel: { fontSize: 12, color: '#7a828a' },
  filterBar: { marginHorizontal: -12, marginBottom: 4 },
  state: { marginTop: 20 },
  amount: { fontSize: 14, fontWeight: 'bold', color: MONEY },
});

export default PetitionSupportersModal;
