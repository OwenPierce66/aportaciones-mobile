import React, { useEffect, useMemo, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, ActivityIndicator, Platform, Alert,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import Modal from './Modal';
import api, { getImageUrl } from '@api';

// Los tres tipos de aportación también sirven como temas (el feed los cruza con `pch`).
const TYPE_TOPICS = [
  { name: 'Consejos', icon: 'bulb-outline' },
  { name: 'Peticiones', icon: 'megaphone-outline' },
  { name: 'Historias', icon: 'book-outline' },
];
const MAX_TOPICS = 30;

const sameTopic = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();

/**
 * Elegir los temas del Inicio: la primera vez que se entra (`firstTime`) y después desde
 * "Mis temas". Guarda en `feed-topics/`; "Ahora no" la primera vez guarda una lista vacía
 * para no volver a preguntar.
 */
const TopicsOnboarding = ({ visible, firstTime = false, initialTopics = [], onClose, onSaved }) => {
  const [options, setOptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState([]);
  const [custom, setCustom] = useState('');

  useEffect(() => {
    if (!visible) return undefined;
    let alive = true;
    setSelected(Array.isArray(initialTopics) ? initialTopics : []);
    setCustom('');
    setLoading(true);
    api.get('feed-topics/', { params: { with_options: 1 } })
      .then(({ data }) => { if (alive) setOptions(Array.isArray(data?.options) ? data.options : []); })
      .catch(() => { if (alive) setOptions([]); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
    // initialTopics se toma al abrir; no se vuelve a pedir si cambia mientras está abierta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  // Temas que la persona escribió y no están en las opciones: se muestran también para quitarlos.
  const topicOptions = useMemo(() => {
    const known = [...TYPE_TOPICS.map((t) => t.name), ...options.map((o) => o.name)];
    const extra = selected.filter((name) => !known.some((k) => sameTopic(k, name)));
    return [...options, ...extra.map((name) => ({ name, custom: true }))];
  }, [options, selected]);

  const isSelected = (name) => selected.some((item) => sameTopic(item, name));
  const toggle = (name) => {
    setSelected((current) => {
      if (current.some((item) => sameTopic(item, name))) return current.filter((item) => !sameTopic(item, name));
      if (current.length >= MAX_TOPICS) return current;
      return [...current, name];
    });
  };
  const addCustom = () => {
    const name = custom.split(/\s+/).filter(Boolean).join(' ').slice(0, 100);
    if (!name) return;
    if (!isSelected(name)) toggle(name);
    setCustom('');
  };

  const save = async (topics) => {
    setSaving(true);
    try {
      const { data } = await api.put('feed-topics/', { topics });
      onSaved?.(Array.isArray(data?.topics) ? data.topics : topics);
    } catch (error) {
      const message = error?.response?.data?.topics || 'Inténtalo de nuevo en un momento.';
      if (Platform.OS === 'web') window.alert(`No se pudieron guardar tus temas\n\n${message}`);
      else Alert.alert('No se pudieron guardar tus temas', String(message));
    } finally {
      setSaving(false);
    }
  };

  const skip = () => {
    if (firstTime) save([]);
    else onClose?.();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={skip}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>{firstTime ? '¿Qué temas te interesan?' : 'Mis temas'}</Text>
            <Text style={styles.subtitle}>
              {firstTime
                ? 'Elige algunos para armar tu Inicio. Podrás cambiarlos cuando quieras desde "Mis temas".'
                : 'Tu Inicio en "Mis temas" muestra las aportaciones de estos temas.'}
            </Text>
          </View>

          <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent} keyboardShouldPersistTaps="handled">
            <Text style={styles.sectionTitle}>Tipos de aportación</Text>
            <View style={styles.typeRow}>
              {TYPE_TOPICS.map(({ name, icon }) => {
                const on = isSelected(name);
                return (
                  <TouchableOpacity
                    key={name}
                    style={[styles.typeCard, on && styles.cardOn]}
                    onPress={() => toggle(name)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={name}
                  >
                    <Ionicons name={icon} size={22} color={on ? '#fff' : '#4dabf7'} />
                    <Text style={[styles.typeText, on && styles.textOn]}>{name}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.sectionTitle}>Temas</Text>
            {loading ? (
              <ActivityIndicator color="#4dabf7" style={{ marginVertical: 16 }} />
            ) : (
              <View style={styles.topicGrid}>
                {topicOptions.map((option) => {
                  const on = isSelected(option.name);
                  const image = option.image_url ? getImageUrl(option.image_url) : null;
                  return (
                    <TouchableOpacity
                      key={option.name}
                      style={[styles.topicChip, image && styles.topicChipWithImage, on && styles.cardOn]}
                      onPress={() => toggle(option.name)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={option.name}
                    >
                      {image ? <Image source={{ uri: image }} style={styles.topicImage} contentFit="cover" /> : null}
                      <View style={styles.topicTextBox}>
                        <Text style={[styles.topicName, on && styles.textOn]} numberOfLines={1}>{option.name}</Text>
                        {option.description ? (
                          <Text style={[styles.topicDescription, on && styles.textOnSoft]} numberOfLines={2}>{option.description}</Text>
                        ) : null}
                      </View>
                      <Ionicons name={on ? 'checkmark-circle' : 'add-circle-outline'} size={18} color={on ? '#fff' : '#adb5bd'} />
                    </TouchableOpacity>
                  );
                })}
                {!topicOptions.length ? (
                  <Text style={styles.empty}>Todavía no hay temas sugeridos: escribe los que te interesan.</Text>
                ) : null}
              </View>
            )}

            <View style={styles.customRow}>
              <TextInput
                style={styles.customInput}
                value={custom}
                onChangeText={setCustom}
                placeholder="Otro tema (p. ej. Salud)"
                placeholderTextColor="#adb5bd"
                onSubmitEditing={addCustom}
                returnKeyType="done"
                maxLength={100}
              />
              <TouchableOpacity style={styles.customButton} onPress={addCustom} accessibilityLabel="Agregar tema">
                <Ionicons name="add" size={20} color="#fff" />
              </TouchableOpacity>
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity style={styles.skipButton} onPress={skip} disabled={saving}>
              <Text style={styles.skipText}>{firstTime ? 'Ahora no' : 'Cancelar'}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.saveButton, (!selected.length && firstTime) && styles.saveButtonDisabled]}
              onPress={() => save(selected)}
              disabled={saving || (!selected.length && firstTime)}
            >
              {saving ? <ActivityIndicator color="#fff" size="small" /> : (
                <Text style={styles.saveText}>
                  {selected.length ? `Listo (${selected.length})` : firstTime ? 'Elige al menos uno' : 'Guardar sin temas'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '92%', backgroundColor: '#fff', borderTopLeftRadius: 22, borderTopRightRadius: 22,
    width: '100%', maxWidth: 640, alignSelf: 'center',
  },
  header: { paddingHorizontal: 20, paddingTop: 22, paddingBottom: 8 },
  title: { fontSize: 22, fontWeight: '800', color: '#222' },
  subtitle: { fontSize: 14, color: '#666', marginTop: 6, lineHeight: 20 },
  body: { flexGrow: 0 },
  bodyContent: { paddingHorizontal: 20, paddingBottom: 16 },
  sectionTitle: { fontSize: 13, fontWeight: '800', color: '#868e96', marginTop: 16, marginBottom: 10, textTransform: 'uppercase' },
  typeRow: { flexDirection: 'row', gap: 10 },
  typeCard: {
    flex: 1, alignItems: 'center', gap: 6, paddingVertical: 14, borderRadius: 14,
    borderWidth: 1, borderColor: '#d0ebff', backgroundColor: '#f1f8ff',
  },
  typeText: { fontSize: 13, fontWeight: '700', color: '#1c7ed6' },
  cardOn: { backgroundColor: '#4dabf7', borderColor: '#4dabf7' },
  textOn: { color: '#fff' },
  textOnSoft: { color: '#e7f5ff' },
  topicGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  topicChip: {
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 9,
    borderRadius: 20, borderWidth: 1, borderColor: '#e9ecef', backgroundColor: '#f8f9fa', maxWidth: '100%',
  },
  topicChipWithImage: { width: '100%', borderRadius: 14, paddingLeft: 6, paddingVertical: 6 },
  topicImage: { width: 48, height: 48, borderRadius: 10, backgroundColor: '#e9ecef' },
  topicTextBox: { flexShrink: 1 },
  topicName: { fontSize: 14, fontWeight: '700', color: '#333' },
  topicDescription: { fontSize: 12, color: '#868e96', marginTop: 2 },
  empty: { fontSize: 13, color: '#868e96' },
  customRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 },
  customInput: {
    flex: 1, borderWidth: 1, borderColor: '#dee2e6', borderRadius: 12, paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'web' ? 10 : 8, fontSize: 14, color: '#333',
  },
  customButton: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#4dabf7' },
  footer: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 20,
    borderTopWidth: 1, borderTopColor: '#f1f3f5',
  },
  skipButton: { paddingHorizontal: 14, paddingVertical: 12 },
  skipText: { fontSize: 14, fontWeight: '700', color: '#868e96' },
  saveButton: { flex: 1, alignItems: 'center', paddingVertical: 13, borderRadius: 14, backgroundColor: '#4dabf7' },
  saveButtonDisabled: { backgroundColor: '#a5d8ff' },
  saveText: { fontSize: 15, fontWeight: '800', color: '#fff' },
});

export default TopicsOnboarding;
