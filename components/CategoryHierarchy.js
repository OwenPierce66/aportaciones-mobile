import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { sameStatus } from '../utils/petitionStatus';

const DEFAULT_SUBTHEMES = {
  programacion: ['React', 'Python', 'Node.js', 'Django', 'React Native', 'JavaScript', 'Frontend', 'Backend'],
  tecnologia: ['Inteligencia Artificial', 'Ciberseguridad', 'Hardware', 'Software', 'Innovación'],
  educacion: ['Matemáticas', 'Idiomas', 'Ciencias', 'Historia', 'Pedagogía'],
  salud: ['Nutrición', 'Ejercicio', 'Bienestar Mental', 'Medicina', 'Psicología'],
  finanzas: ['Inversiones', 'Ahorro', 'Criptomonedas', 'Emprendimiento', 'Economía'],
  arte: ['Pintura', 'Música', 'Fotografía', 'Cine', 'Diseño'],
  deportes: ['Fútbol', 'Baloncesto', 'Tenis', 'Natación', 'Fitness'],
};

const normalize = value => String(value || '').trim();
const keyFor = value => normalize(value).toLowerCase();

// Referencia estable para el valor por defecto de `selectedCategoryPath`.
// Con `= []` en la firma se crea un array nuevo en cada render; como un useEffect
// depende de esa prop y hace setState con objetos nuevos, provocaba un bucle
// infinito de renders ("Maximum update depth exceeded").
const EMPTY_PATH = [];

// `leadingStatuses`: estados que van antes que cualquier tema en la primera fila (en PETICIONES:
// Aprobadas / En proceso). Se combinan con el tema elegido; tocar el elegido lo quita.
// `myTopics` ({ keys, activeKeys, onToggle }): "Mis temas" del Inicio. Esas categorías de la primera
// fila se ven elegidas (`activeKeys`), igual que si la persona las hubiera tocado, en su lugar de
// siempre; tocar una la quita o la vuelve a poner (`onToggle`).
const CategoryHierarchy = ({ categories, availableCategories, onSelect, onRemoveCategory, selectedStatus = '', onStatusSelect, showDescendants = false, selectedCategoryPath = EMPTY_PATH, deselectable = false, containerStyle, showStatuses = true, rootTrailing = null, leadingStatuses = null, myTopics = null }) => {
  const hasLeadingStatuses = Array.isArray(leadingStatuses) && leadingStatuses.length > 0;
  const myTopicKeys = useMemo(() => new Set((myTopics?.keys || []).map(keyFor)), [myTopics?.keys]);
  const activeTopicKeys = useMemo(() => new Set((myTopics?.activeKeys || []).map(keyFor)), [myTopics?.activeKeys]);
  const activeTopicsSignature = [...activeTopicKeys].sort().join('|');
  // Con estados al principio o mis temas marcados, la primera fila no salta al final.
  const hasLeading = hasLeadingStatuses || activeTopicKeys.size > 0;
  const [tree, setTree] = useState(DEFAULT_SUBTHEMES);
  const [selectedPath, setSelectedPath] = useState([]);
  const [collapsedLevels, setCollapsedLevels] = useState(new Set());
  const levelScrollRefs = useRef(new Map());
  const hasLeadingRef = useRef(hasLeading);
  hasLeadingRef.current = hasLeading;
  // Dónde quedó cada categoría de la primera fila, para llevar la fila hasta mis temas marcados.
  const rootChipX = useRef(new Map());
  const activeTopicKeysRef = useRef(activeTopicKeys);
  activeTopicKeysRef.current = activeTopicKeys;
  const pendingTopicsScroll = useRef(false);
  const scrollToMarkedTopics = () => {
    const xs = [...activeTopicKeysRef.current].map(key => rootChipX.current.get(key)).filter(x => x != null);
    if (!xs.length) return false;
    pendingTopicsScroll.current = false;
    levelScrollRefs.current.get(0)?.scrollTo({ x: Math.max(0, Math.min(...xs) - 16), animated: false });
    return true;
  };

  const source = categories || availableCategories || [];

  useEffect(() => {
    if (Array.isArray(selectedCategoryPath)) {
      setSelectedPath(selectedCategoryPath.map(normalize).filter(Boolean));
      setCollapsedLevels(previous => new Set(
        [...previous].filter(level => level < selectedCategoryPath.length)
      ));
    }
    requestAnimationFrame(() => {
      levelScrollRefs.current.forEach((scrollView, level) => {
        // Con estados o mis temas marcados la primera fila se queda donde el usuario la dejó.
        if (level === 0 && hasLeadingRef.current) return;
        scrollView?.scrollToEnd({ animated: false });
      });
    });
  }, [selectedCategoryPath]);

  // Al entrar a PETICIONES la fila empieza por los estados.
  useEffect(() => {
    if (!hasLeadingStatuses) return;
    requestAnimationFrame(() => levelScrollRefs.current.get(0)?.scrollTo({ x: 0, animated: false }));
  }, [hasLeadingStatuses]);

  // Con mis temas marcados, la fila se mueve hasta el primero (si aún no se midió, al medirse).
  useEffect(() => {
    if (!activeTopicsSignature || hasLeadingStatuses) return;
    pendingTopicsScroll.current = true;
    requestAnimationFrame(scrollToMarkedTopics);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTopicsSignature, hasLeadingStatuses]);

  // Si el backend manda objetos con `parent`, la jerarquía viene de la base de datos.
  const nodes = useMemo(() => (
    Array.isArray(source) ? source.filter(item => item && typeof item === 'object' && item.id !== undefined) : []
  ), [source]);
  const treeMode = nodes.length > 0;

  useEffect(() => {
    if (treeMode) return undefined;
    let mounted = true;
    AsyncStorage.getItem('subthemesTree')
      .then(stored => {
        if (!mounted || !stored) return;
        try {
          setTree({ ...DEFAULT_SUBTHEMES, ...JSON.parse(stored) });
        } catch (error) {
          console.warn('[CategoryHierarchy] Árbol inválido guardado localmente');
        }
      })
      .catch(error => console.warn('[CategoryHierarchy] No se pudo cargar el árbol:', error));

    return () => { mounted = false; };
  }, [treeMode]);

  const selected = useMemo(() => {
    const values = Array.isArray(source) ? source : String(source || '').split(',');
    const unique = [];
    const seen = new Set();
    values.map(value => normalize(typeof value === 'object' ? value.name : value)).filter(Boolean).forEach(value => {
      const key = keyFor(value);
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(value);
      }
    });
    return unique;
  }, [source]);

  const selectedKeys = useMemo(() => new Set(selected.map(keyFor)), [selected]);

  const childrenByParent = useMemo(() => {
    const map = new Map();
    if (!treeMode) return map;
    nodes.forEach(node => {
      const parentId = node.parent == null ? null : String(node.parent);
      const bucket = map.get(parentId) || [];
      bucket.push(node);
      map.set(parentId, bucket);
    });
    return map;
  }, [nodes, treeMode]);

  const childrenOf = node => {
    if (treeMode) {
      const children = childrenByParent.get(node?.id == null ? null : String(node.id)) || [];
      if (keyFor(node?.name) === 'grabar podcast') {
        const realChildren = children.filter(child => !['procesando', 'aprobada', 'aprobadas', 'aprovada', 'aprovadas'].includes(keyFor(child.name)));
        // Donde no hay estados (p. ej. el foro) solo se ven sus subtemas; en PETICIONES los
        // estados ya están al principio de la fila.
        if (!showStatuses || hasLeadingStatuses) return realChildren;
        return [
          ...realChildren,
          { id: 'podcast-status-processing', name: 'Procesando', virtualStatus: 'Procesando' },
          { id: 'podcast-status-approved', name: 'Aprobadas', virtualStatus: 'Aprobada' },
        ];
      }
      return children;
    }
    return (tree[keyFor(node)] || [])
      .map(normalize)
      .filter(child => showDescendants || selectedKeys.has(keyFor(child)));
  };

  const roots = useMemo(() => {
    if (treeMode) {
      const presentIds = new Set(nodes.map(node => String(node.id)));
      return nodes.filter(node => (
        node.parent == null || !presentIds.has(String(node.parent))
      ));
    }
    const allChildren = new Set(Object.values(tree).flat().map(keyFor));
    return selected.filter(value => !allChildren.has(keyFor(value)));
  }, [treeMode, nodes, selected, tree]);

  const labelOf = value => (typeof value === 'object' ? normalize(value.name) : normalize(value));

  const handleSelect = (value, level) => {
    const label = labelOf(value);
    const valueKey = keyFor(label);
    const isSameSelection = keyFor(selectedPath[level]) === valueKey;
    if (isSameSelection && deselectable) {
      // Tocar de nuevo la categoria seleccionada la deselecciona (y a sus subniveles).
      // Si era la de primer nivel no queda ninguna seleccionada y se muestran todas.
      const nextPath = selectedPath.slice(0, level);
      setCollapsedLevels(previousCollapsed => new Set(
        [...previousCollapsed].filter(collapsedLevel => collapsedLevel < level)
      ));
      onSelect?.(nextPath.join(','));
      setSelectedPath(nextPath);
      return;
    }
    if (isSameSelection) {
      setCollapsedLevels(previousCollapsed => {
        const nextCollapsed = new Set(previousCollapsed);
        if (nextCollapsed.has(level)) {
          nextCollapsed.delete(level);
        } else {
          nextCollapsed.add(level);
        }
        return nextCollapsed;
      });
      return;
    }

    setCollapsedLevels(previousCollapsed => new Set(
      [...previousCollapsed].filter(collapsedLevel => collapsedLevel < level)
    ));
    const nextPath = [...selectedPath.slice(0, level), label];
    onSelect?.(nextPath.join(','));
    setSelectedPath(nextPath);
  };

  const renderLeadingStatuses = () => leadingStatuses.map(status => {
    const active = sameStatus(selectedStatus, status.value);
    return (
      <TouchableOpacity
        key={`status-${status.value}`}
        onPress={() => onStatusSelect?.(active ? '' : status.value)}
        style={[
          styles.badge, styles.statusBadge, { borderColor: status.color },
          active && { backgroundColor: status.color },
        ]}
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
      >
        <Ionicons name={status.icon} size={15} color={active ? '#fff' : status.color} />
        <Text style={[styles.badgeText, styles.statusText, { color: active ? '#fff' : status.color }]}>
          {status.label}
        </Text>
      </TouchableOpacity>
    );
  });

  const renderLevel = (values, level, parentKey) => {
    const withStatuses = level === 0 && hasLeadingStatuses;
    if (!values.length && !withStatuses) return null;
    const selectedValue = keyFor(selectedPath[level]);
    const selectedItem = values.find(value => keyFor(labelOf(value)) === selectedValue);
    const visibleChildren = selectedItem && !collapsedLevels.has(level)
      ? childrenOf(selectedItem)
      : [];

    return (
      <View key={`${parentKey}-${level}`} style={[styles.level, { paddingLeft: level * 14 }]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.row}
          keyboardShouldPersistTaps="handled"
          ref={scrollView => levelScrollRefs.current.set(level, scrollView)}
        >
          {withStatuses ? renderLeadingStatuses() : null}
          {withStatuses && values.length ? <View style={styles.statusDivider} /> : null}
          {values.map(value => {
            const label = labelOf(value);
            const isMyTopic = level === 0 && myTopicKeys.has(keyFor(label));
            const isSelected = selectedValue === keyFor(label) || (isMyTopic && activeTopicKeys.has(keyFor(label)));
            const isStatus = Boolean(value?.virtualStatus);
            const isStatusSelected = isStatus &&
              keyFor(selectedStatus) === keyFor(value.virtualStatus);
            const isRemovable = Boolean(value?.isSearchCategory);
            return (
              <View
                key={`${parentKey}-${value?.id ?? keyFor(label)}`}
                style={styles.badgeGroup}
                onLayout={level === 0 ? (event) => {
                  rootChipX.current.set(keyFor(label), event.nativeEvent.layout.x);
                  if (pendingTopicsScroll.current && activeTopicKeysRef.current.has(keyFor(label))) scrollToMarkedTopics();
                } : undefined}
              >
                <TouchableOpacity
                  onPress={() => {
                    if (isStatus) {
                      onStatusSelect?.(isStatusSelected ? '' : value.virtualStatus);
                      return;
                    }
                    // Mientras se ven mis temas, los míos se quitan y se ponen de uno en uno.
                    if (isMyTopic && myTopics?.onToggle) {
                      myTopics.onToggle(label);
                      return;
                    }
                    handleSelect(value, level);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: Boolean(isSelected || isStatusSelected) }}
                  style={[styles.badge, level === 0 ? styles.rootBadge : styles.childBadge, (isSelected || isStatusSelected) && styles.selectedBadge, (isSelected || isStatusSelected) && deselectable && styles.selectedBadgeDark, isRemovable && styles.removableBadge]}
                >
                  <Text style={[styles.badgeText, level === 0 ? styles.rootText : styles.childText, (isSelected || isStatusSelected) && styles.selectedText]}>
                    {label}
                  </Text>
                </TouchableOpacity>
                {isRemovable ? (
                  <TouchableOpacity
                    style={styles.removeBadgeButton}
                    onPress={() => onRemoveCategory?.(value, level)}
                    accessibilityLabel={`Quitar ${label}`}
                  >
                    <Text style={styles.removeBadgeText}>×</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            );
          })}
          {/* Algo extra al final de la primera fila (p. ej. buscar otra categoría). */}
          {level === 0 ? rootTrailing : null}
        </ScrollView>
        {selectedItem && visibleChildren.length > 0
          ? renderLevel(visibleChildren, level + 1, keyFor(labelOf(selectedItem)))
          : null}
      </View>
    );
  };

  const topLevel = roots.length ? roots : (treeMode ? nodes : selected);
  if (!topLevel.length && !hasLeading) return null;

  return (
    <View style={[styles.container, containerStyle]}>
      {renderLevel(topLevel, 0, 'root')}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { marginTop: 10, marginBottom: 8 },
  level: { marginBottom: 8 },
  row: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingVertical: 2 },
  badgeGroup: { position: 'relative' },
  badge: { borderRadius: 20, paddingHorizontal: 16, paddingVertical: 8, borderWidth: 1, minHeight: 36, justifyContent: 'center' },
  removableBadge: { paddingRight: 27 },
  removeBadgeButton: { position: 'absolute', right: 5, top: 8, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  removeBadgeText: { color: '#777', fontSize: 18, lineHeight: 18 },
  rootBadge: { backgroundColor: '#f0f0f0', borderColor: '#e0e0e0' },
  childBadge: { backgroundColor: '#f0f0f0', borderColor: '#e0e0e0' },
  selectedBadge: { backgroundColor: '#4dabf7', borderColor: '#4dabf7' },
  selectedBadgeDark: { backgroundColor: '#333', borderColor: '#333' },
  badgeText: { fontSize: 14 },
  rootText: { color: '#666' },
  childText: { color: '#666' },
  selectedText: { color: '#fff' },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#fff', borderWidth: 1.5 },
  statusText: { fontWeight: '700' },
  statusDivider: { width: 1, alignSelf: 'stretch', marginVertical: 6, backgroundColor: '#dee2e6' },
});

export default CategoryHierarchy;
