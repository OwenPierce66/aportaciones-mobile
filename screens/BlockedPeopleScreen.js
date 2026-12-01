/**
 * screens/BlockedPeopleScreen.js
 *
 * A quiénes bloqueaste, para verlos y desbloquearlos. Solo la ves tú.
 */
import React, { useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useQuery } from '@tanstack/react-query';
import api, { getImageUrl } from '@api';
import { topBarPadding } from '../utils/topBar';
import { personLabel, unblockPerson } from '../utils/blockActions';

const BlockedPeopleScreen = ({ navigation }) => {
  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ['blockedPeople'],
    queryFn: async () => (await api.get('users/me/blocked/')).data,
    refetchOnMount: 'always',
  });
  const [busyId, setBusyId] = useState(null);
  const people = data ?? [];

  const unblock = async (person) => {
    if (busyId) return;
    setBusyId(person.id);
    await unblockPerson(person);
    await refetch();
    setBusyId(null);
  };

  const renderItem = ({ item }) => {
    const fullName = [item.first_name, item.last_name].filter(Boolean).join(' ');
    return (
      <View style={styles.card}>
        {item.user_image ? (
          <Image source={{ uri: getImageUrl(item.user_image) }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.avatarEmpty]}>
            <Ionicons name="person" size={22} color="#adb5bd" />
          </View>
        )}
        <View style={styles.cardText}>
          <Text style={styles.cardTitle} numberOfLines={1}>{personLabel(item)}</Text>
          {item.username && fullName ? <Text style={styles.cardSubtitle} numberOfLines={1}>{fullName}</Text> : null}
        </View>
        <TouchableOpacity
          style={styles.unblock}
          onPress={() => unblock(item)}
          disabled={Boolean(busyId)}
          accessibilityRole="button"
          accessibilityLabel={`Desbloquear a ${personLabel(item)}`}
        >
          {busyId === item.id
            ? <ActivityIndicator size="small" color="#1c7ed6" />
            : <Text style={styles.unblockText}>Desbloquear</Text>}
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton} accessibilityLabel="Regresar">
          <Ionicons name="arrow-back" size={24} color="#212529" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Personas bloqueadas</Text>
        <View style={{ width: 32 }} />
      </View>
      {isLoading ? (
        <ActivityIndicator size="large" color="#4dabf7" style={styles.loader} />
      ) : isError ? (
        <TouchableOpacity onPress={() => refetch()}>
          <Text style={styles.empty}>No se pudo cargar la lista. Toca para reintentar.</Text>
        </TouchableOpacity>
      ) : (
        <FlatList
          data={people}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={isFetching && !isLoading && !busyId} onRefresh={refetch} />}
          ListEmptyComponent={<Text style={styles.empty}>No has bloqueado a nadie.</Text>}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#fff', paddingHorizontal: 16, paddingBottom: 14, paddingTop: topBarPadding(50), borderBottomWidth: 1, borderBottomColor: '#eee' },
  backButton: { width: 32 },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#212529' },
  list: { padding: 14, gap: 10 },
  loader: { marginTop: 40 },
  empty: { textAlign: 'center', color: '#868e96', marginTop: 40, paddingHorizontal: 24 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', borderRadius: 14, padding: 12 },
  avatar: { width: 46, height: 46, borderRadius: 23 },
  avatarEmpty: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#f1f3f5' },
  cardText: { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#212529' },
  cardSubtitle: { fontSize: 13, color: '#868e96', marginTop: 1 },
  unblock: { minHeight: 36, minWidth: 108, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, borderRadius: 18, borderWidth: 1, borderColor: '#1c7ed6' },
  unblockText: { color: '#1c7ed6', fontSize: 13, fontWeight: '700' },
});

export default BlockedPeopleScreen;
