/**
 * Piezas de las listas de personas por insignia (likes, quienes apoyaron con dinero…):
 * las pestañas por insignia y la fila de cada persona. Así todas se ven igual.
 */
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { getImageUrl } from '../api';
import TouchableUsername from './TouchableUsername';
import FollowHeart from './FollowHeart';
import { TIER_META, getTierKey, makeTierCounts } from '../utils/likeTiers';

// Orden de las pestañas (la regla de insignias y sus colores se comparte con los reels).
export const TIER_ORDER = ['all', 'app', 'staff', 'recommended', 'sub_red', 'verified', 'sub_green', 'regular'];

/** Quien viene en la fila: a veces la persona viene dentro de `user`. */
export const tierUserOf = (item) => item?.user || item;

/** Las personas de la pestaña elegida. */
export const filterByTier = (items, tier) => (
  tier === 'all' ? items : items.filter((item) => getTierKey(tierUserOf(item)) === tier)
);

/** Pestañas por insignia con cuántas personas hay en cada una (solo las que tienen a alguien). */
export const TierTabs = ({ items, activeTier, onChange, accentColor = '#4dabf7' }) => {
  const counts = React.useMemo(() => makeTierCounts(items), [items]);
  return (
    <View style={styles.tabContainer}>
      {TIER_ORDER.map((tierKey) => {
        if (tierKey !== 'all' && !counts[tierKey]) return null;
        const active = activeTier === tierKey;
        return (
          <TouchableOpacity
            key={tierKey}
            style={[styles.tab, active && styles.activeTab, active && { borderBottomColor: accentColor }]}
            onPress={() => onChange(tierKey)}
          >
            <Text style={[styles.tabText, active && styles.activeTabText, active && { color: accentColor }]}>
              {TIER_META[tierKey]?.label || tierKey} ({counts[tierKey] || 0})
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

/**
 * Una persona: foto con el borde del color de su insignia, nombre, etiqueta de la insignia,
 * lo que se cuenta en esa lista (`trailing`: sus likes, lo que apoyó…) y el corazón de seguir.
 */
export const TierUserRow = ({ item, navigation, onNavigate, trailing = null }) => {
  const userObject = tierUserOf(item);
  const tierKey = getTierKey(userObject);
  const tierColor = TIER_META[tierKey]?.color || '#868e96';
  // La cuenta de la App no tiene usuario: se muestra como "App".
  const userName = userObject.username || userObject.name || userObject.user?.username
    || [userObject.first_name, userObject.last_name].filter(Boolean).join(' ')
    || (userObject.is_app ? TIER_META.app.label : 'Usuario');
  const userId = userObject.id || userObject.user?.id;
  const userImage = userObject.profile?.user_image || userObject.user_image || userObject.image || userObject.user?.user_image;

  return (
    <View style={styles.userRow}>
      <Image source={{ uri: getImageUrl(userImage) }} style={[styles.avatar, { borderColor: tierColor }]} />
      <TouchableUsername
        username={userName}
        userId={userId}
        userImage={getImageUrl(userImage)}
        navigation={navigation}
        onNavigate={onNavigate}
        style={styles.userNameCell}
        textStyle={styles.username}
      />
      {/* Staff y admins llevan la etiqueta App; la pestaña App solo cuenta lo hecho como la App. */}
      {tierKey === 'staff' ? (
        <View style={[styles.tierBadge, { backgroundColor: TIER_META.app.color }]}>
          <Text style={styles.tierBadgeText}>{TIER_META.app.label}</Text>
        </View>
      ) : null}
      {tierKey !== 'regular' && tierKey !== 'staff' ? (
        <View style={[styles.tierBadge, { backgroundColor: tierColor }]}>
          <Text style={styles.tierBadgeText}>{TIER_META[tierKey].label}</Text>
        </View>
      ) : null}
      {typeof trailing === 'function' ? trailing({ userObject, tierColor }) : trailing}
      <FollowHeart userId={userId} username={userName} size={18} style={styles.followHeart} />
    </View>
  );
};

// Estilos del contenedor de estas listas (objeto simple: cada lista lo mete en su StyleSheet).
export const tierListStyles = {
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  modalContainer: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, height: '70%', padding: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  title: { fontSize: 20, fontWeight: 'bold' },
  emptyText: { textAlign: 'center', marginTop: 30, color: '#999' },
};

const styles = StyleSheet.create({
  tabContainer: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 10, borderBottomWidth: 1, borderBottomColor: '#eee' },
  tab: { paddingVertical: 10, paddingHorizontal: 12, marginRight: 8, borderRadius: 8 },
  activeTab: { borderBottomWidth: 3, borderBottomColor: '#4dabf7' },
  tabText: { color: '#555', fontWeight: '600' },
  activeTabText: { color: '#4dabf7', fontWeight: 'bold' },
  userRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  avatar: { width: 40, height: 40, borderRadius: 20, marginRight: 12, borderWidth: 2 },
  userNameCell: { flex: 1, marginRight: 8 },
  followHeart: { marginLeft: 10 },
  username: { fontSize: 16, fontWeight: '500', flex: 1 },
  tierBadge: { maxWidth: 92, paddingHorizontal: 7, paddingVertical: 3, marginRight: 8, borderRadius: 10 },
  tierBadgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },
});
