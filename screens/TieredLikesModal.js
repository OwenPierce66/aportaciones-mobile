import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Platform } from 'react-native';
import Modal from '../components/Modal';
import { Ionicons } from '@expo/vector-icons';
import api from '../api';
import { TierTabs, TierUserRow, filterByTier, tierListStyles } from '../components/TierUserList';

const TieredLikesModal = ({ visible, onClose, apiUrl, initialTier = 'all', title = "Usuarios", navigation }) => {
  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState([]);
  const [activeTier, setActiveTier] = useState(initialTier);
  const [storyActivityCounts, setStoryActivityCounts] = useState({ views: 0, likes: 0 });
  const isViewersList = String(apiUrl || '').includes('/viewers/');

  useEffect(() => {
    if (visible) {
      setActiveTier(initialTier); // Reset to initial tier every time it opens
      if (apiUrl) {
        fetchUsers();
      } else {
      }
    } else {
      setUsers([]); // Limpiar al cerrar
      setStoryActivityCounts({ views: 0, likes: 0 });
    }
  }, [visible, apiUrl, initialTier]);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const response = await api.get(apiUrl);
      const fetchedUsers = Array.isArray(response.data)
        ? response.data
        : (response.data.results || response.data.users || []);
      setUsers(fetchedUsers); 
      if (isViewersList) {
        setStoryActivityCounts({
          views: Number(response.data?.views_count ?? response.data?.count ?? 0),
          likes: Number(response.data?.likes_count ?? 0),
        });
      }
    } catch (error) {
      console.error(`[TieredLikesModal] FETCH ERROR - API call to ${apiUrl} failed:`, error.response?.status, error.response?.data || error);
      console.error("Error fetching users for modal:", error);
      setUsers([]);
    } finally {
      setLoading(false);
    }
  };

  const filteredUsers = React.useMemo(() => filterByTier(users, activeTier), [users, activeTier]);

  const renderUser = ({ item }) => (
    <TierUserRow
      item={item}
      navigation={navigation}
      trailing={({ userObject, tierColor }) => (isViewersList ? (
        <View style={styles.storyActivityIcons}>
          {userObject.viewed !== false ? (
            <View style={styles.storyActivityIcon}>
              <Ionicons name="eye" size={17} color="#4dabf7" />
            </View>
          ) : null}
          {userObject.liked ? (
            <View style={[styles.storyActivityIcon, styles.storyLikeIcon]}>
              <Ionicons name="heart" size={16} color="#ff4d6d" />
            </View>
          ) : null}
        </View>
      ) : (
        <Text style={[styles.likesCount, { color: tierColor }]}>{userObject.profile?.likes_count || 0} <Ionicons name="heart" size={12} /></Text>
      ))}
    />
  );

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="slide"
      onRequestClose={onClose}
    >
      <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={onClose}>
        <View style={styles.modalContainer} onStartShouldSetResponder={() => true}>
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color="#555" />
            </TouchableOpacity>
          </View>
          {isViewersList ? (
            <View style={styles.storyActivitySummary}>
              <View style={styles.storyActivityStat}>
                <Ionicons name="eye-outline" size={19} color="#4dabf7" />
                <Text style={styles.storyActivityStatCount}>{storyActivityCounts.views}</Text>
                <Text style={styles.storyActivityStatLabel}>vistas</Text>
              </View>
              <View style={styles.storyActivityStat}>
                <Ionicons name="heart-outline" size={19} color="#ff4d6d" />
                <Text style={styles.storyActivityStatCount}>{storyActivityCounts.likes}</Text>
                <Text style={styles.storyActivityStatLabel}>me gusta</Text>
              </View>
            </View>
          ) : null}
          <TierTabs items={users} activeTier={activeTier} onChange={setActiveTier} />
          {loading ? (
            <ActivityIndicator style={{ marginTop: 20 }} size="large" color="#4dabf7" />
          ) : (
            <FlatList
              data={filteredUsers}
              renderItem={renderUser}
              keyExtractor={(item) => item.id.toString()}
              ListEmptyComponent={(
                <Text style={styles.emptyText}>
                  {isViewersList ? 'Nadie ha visto esta historia todavía.' : 'No hay usuarios en esta categoría.'}
                </Text>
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
  storyActivitySummary: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  storyActivityStat: {
    flex: 1,
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderRadius: 14,
    backgroundColor: '#f5f7fa',
    borderWidth: 1,
    borderColor: '#e8ebef',
  },
  storyActivityStatCount: { fontSize: 17, fontWeight: '800', color: '#2f343a' },
  storyActivityStatLabel: { fontSize: 12, color: '#7a828a' },
  storyActivityIcons: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  storyActivityIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e7f4ff',
  },
  storyLikeIcon: { backgroundColor: '#ffe9ee' },
  likesCount: { fontSize: 14, fontWeight: 'bold' },
});

export default TieredLikesModal;
