// src/app/tasks.tsx
import React, { useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  ActivityIndicator,
  ScrollView,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { COLORS } from '../constants/theme';
import { useGame } from '../context/GameContext';
import { useDevTasks } from '../hooks/useDevTasks';
import { DevTask, TaskCategory, TaskPriority, TaskStatus } from '../types/models';

const STATUS_META: Record<TaskStatus, { label: string; color: string; bg: string; icon: keyof typeof Ionicons.glyphMap }> = {
  open: { label: 'Açık', color: COLORS.danger, bg: COLORS.dangerSoft, icon: 'radio-button-off' },
  in_progress: { label: 'Devam Ediyor', color: COLORS.warning, bg: COLORS.warningSoft, icon: 'time-outline' },
  done: { label: 'Çözüldü', color: COLORS.success, bg: COLORS.successSoft, icon: 'checkmark-circle' },
};

const PRIORITY_META: Record<TaskPriority, { label: string; color: string }> = {
  critical: { label: 'Kritik', color: COLORS.danger },
  high: { label: 'Yüksek', color: COLORS.warning },
  medium: { label: 'Orta', color: COLORS.accent },
  low: { label: 'Düşük', color: COLORS.textMuted },
};

const CATEGORY_META: Record<TaskCategory, { label: string; icon: keyof typeof Ionicons.glyphMap }> = {
  bug: { label: 'Bug', icon: 'bug-outline' },
  balance: { label: 'Denge', icon: 'scale-outline' },
  feature: { label: 'Özellik', icon: 'sparkles-outline' },
  steam: { label: 'Steam', icon: 'logo-steam' },
};

export default function DevTasksScreen() {
  const insets = useSafeAreaInsets();
  const { activeGame } = useGame();
  const [scopeAllGames, setScopeAllGames] = useState(true);

  const activeGameId = activeGame?.id || 'general';
  const activeGameName = activeGame?.name || 'Genel';

  const {
    tasks,
    loading,
    stats,
    addTask,
    updateTask,
    cycleTaskStatus,
    deleteTask,
    refreshTasks,
  } = useDevTasks(scopeAllGames || !activeGame ? undefined : activeGameId);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all');
  const [refreshing, setRefreshing] = useState(false);

  // Create / Edit Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [editingTask, setEditingTask] = useState<DevTask | null>(null);
  const [titleInput, setTitleInput] = useState('');
  const [descInput, setDescInput] = useState('');
  const [priorityInput, setPriorityInput] = useState<TaskPriority>('medium');
  const [categoryInput, setCategoryInput] = useState<TaskCategory>('bug');
  const [statusInput, setStatusInput] = useState<TaskStatus>('open');
  const [formError, setFormError] = useState<string | null>(null);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        CATEGORY_META[item.category].label.toLowerCase().includes(q)
      );
    });
  }, [tasks, searchQuery, statusFilter]);

  const openCreateModal = useCallback(() => {
    setEditingTask(null);
    setTitleInput('');
    setDescInput('');
    setPriorityInput('medium');
    setCategoryInput('bug');
    setStatusInput('open');
    setFormError(null);
    setModalVisible(true);
  }, []);

  const openEditModal = useCallback((task: DevTask) => {
    setEditingTask(task);
    setTitleInput(task.title);
    setDescInput(task.description);
    setPriorityInput(task.priority);
    setCategoryInput(task.category);
    setStatusInput(task.status);
    setFormError(null);
    setModalVisible(true);
  }, []);

  const handleSaveTask = useCallback(() => {
    if (titleInput.trim().length < 3) {
      setFormError('Görev başlığı en az 3 karakter olmalıdır.');
      return;
    }

    if (editingTask) {
      updateTask(editingTask.id, {
        title: titleInput.trim(),
        description: descInput.trim(),
        priority: priorityInput,
        category: categoryInput,
        status: statusInput,
      });
    } else {
      addTask({
        gameId: activeGameId,
        title: titleInput.trim(),
        description: descInput.trim(),
        priority: priorityInput,
        category: categoryInput,
        status: statusInput,
      });
    }

    setModalVisible(false);
  }, [
    titleInput,
    descInput,
    priorityInput,
    categoryInput,
    statusInput,
    editingTask,
    activeGameId,
    addTask,
    updateTask,
  ]);

  const confirmDelete = useCallback(
    (task: DevTask) => {
      Alert.alert(
        'Kaydı Sil',
        `"${task.title}" görevini kalıcı olarak silmek istiyor musunuz?`,
        [
          { text: 'Vazgeç', style: 'cancel' },
          {
            text: 'Sil',
            style: 'destructive',
            onPress: () => deleteTask(task.id),
          },
        ]
      );
    },
    [deleteTask]
  );

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshTasks();
    setRefreshing(false);
  }, [refreshTasks]);

  const renderTaskItem = useCallback(
    ({ item }: { item: DevTask }) => {
      const sMeta = STATUS_META[item.status];
      const pMeta = PRIORITY_META[item.priority];
      const cMeta = CATEGORY_META[item.category];

      return (
        <View style={styles.taskCard}>
          <View style={styles.taskTopRow}>
            {/* Tek dokunuşla durum güncelle */}
            <TouchableOpacity
              style={[styles.statusBadge, { backgroundColor: sMeta.bg }]}
              onPress={() => cycleTaskStatus(item.id)}
              activeOpacity={0.75}
            >
              <Ionicons name={sMeta.icon} size={13} color={sMeta.color} />
              <Text style={[styles.statusBadgeText, { color: sMeta.color }]}>{sMeta.label}</Text>
            </TouchableOpacity>

            <View style={styles.taskBadgesRight}>
              <View style={styles.categoryPill}>
                <Ionicons name={cMeta.icon} size={11} color={COLORS.textSecondary} />
                <Text style={styles.categoryPillText}>{cMeta.label}</Text>
              </View>
              <Text style={[styles.priorityText, { color: pMeta.color }]}>• {pMeta.label}</Text>
            </View>
          </View>

          <Text
            style={[
              styles.taskTitle,
              item.status === 'done' && { textDecorationLine: 'line-through', color: COLORS.textMuted },
            ]}
          >
            {item.title}
          </Text>

          {!!item.description && <Text style={styles.taskDesc}>{item.description}</Text>}

          <View style={styles.taskFooter}>
            <Text style={styles.taskDate}>
              Güncellendi: {new Date(item.updatedAt).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })}
            </Text>
            <View style={styles.taskActions}>
              <TouchableOpacity
                style={styles.actionIconBtn}
                onPress={() => openEditModal(item)}
              >
                <Ionicons name="create-outline" size={16} color={COLORS.ocean} />
                <Text style={[styles.actionBtnText, { color: COLORS.ocean }]}>Düzenle</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.actionIconBtn}
                onPress={() => confirmDelete(item)}
              >
                <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
                <Text style={[styles.actionBtnText, { color: COLORS.danger }]}>Sil</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      );
    },
    [cycleTaskStatus, openEditModal, confirmDelete]
  );

  const listHeader = useMemo(
    () => (
      <View style={styles.headerBlock}>
        {/* Özet Sayaçlar */}
        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>{stats.total}</Text>
            <Text style={styles.statLbl}>Toplam</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statVal, { color: COLORS.danger }]}>{stats.open}</Text>
            <Text style={styles.statLbl}>Açık</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statVal, { color: COLORS.warning }]}>{stats.inProgress}</Text>
            <Text style={styles.statLbl}>Devam</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statVal, { color: COLORS.success }]}>{stats.done}</Text>
            <Text style={styles.statLbl}>Çözüldü</Text>
          </View>
        </View>

        {/* Arama Kutusu */}
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={16} color={COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Görev, bug veya kategori ara..."
            placeholderTextColor={COLORS.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={16} color={COLORS.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        {/* Kapsam & Durum Filtreleri */}
        <View style={styles.filterRow}>
          {(['all', 'open', 'in_progress', 'done'] as const).map((st) => {
            const active = statusFilter === st;
            const label =
              st === 'all'
                ? 'Tümü'
                : st === 'open'
                ? 'Açık'
                : st === 'in_progress'
                ? 'Devam'
                : 'Çözüldü';
            return (
              <TouchableOpacity
                key={st}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => setStatusFilter(st)}
              >
                <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
          <TouchableOpacity
            style={[styles.scopeChip, !scopeAllGames && styles.filterChipActive]}
            onPress={() => setScopeAllGames((prev) => !prev)}
          >
            <Text style={[styles.filterChipText, !scopeAllGames && styles.filterChipTextActive]}>
              {scopeAllGames ? 'Tüm Oyunlar' : activeGameName}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    ),
    [stats, searchQuery, statusFilter, scopeAllGames, activeGameName]
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Stack Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={20} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.topTitle}>Görev & Bug Takibi</Text>
          <Text style={styles.topSubtitle}>CRUD Modülü • Yerel Kalıcı Depolama</Text>
        </View>
        <TouchableOpacity style={styles.addBtn} onPress={openCreateModal}>
          <Ionicons name="add" size={18} color={COLORS.bgDark} />
          <Text style={styles.addBtnText}>Yeni</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator color={COLORS.accent} />
          <Text style={styles.emptyText}>Görevler yükleniyor...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredTasks}
          keyExtractor={(item) => item.id}
          renderItem={renderTaskItem}
          ListHeaderComponent={listHeader}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(28, insets.bottom + 16) },
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={COLORS.accent} />
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons name="clipboard-outline" size={32} color={COLORS.textMuted} />
              <Text style={styles.emptyTitle}>Kayıt Bulunamadı</Text>
              <Text style={styles.emptyText}>
                Arama kriterlerinize uygun görev yok veya yeni bir geliştirici kaydı ekleyebilirsiniz.
              </Text>
              <TouchableOpacity style={styles.emptyAddBtn} onPress={openCreateModal}>
                <Text style={styles.emptyAddBtnText}>+ Yeni Görev / Bug Ekle</Text>
              </TouchableOpacity>
            </View>
          }
        />
      )}

      {/* Ekle / Güncelle Modalı */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingTask ? 'Görevi Güncelle' : 'Yeni Görev / Bug Ekle'}
              </Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.inputLabel}>Başlık *</Text>
              <TextInput
                style={styles.input}
                placeholder="Örn: Lobby ses çakışması düzeltmesi"
                placeholderTextColor={COLORS.textMuted}
                value={titleInput}
                maxLength={120}
                onChangeText={(t) => {
                  setTitleInput(t);
                  if (formError) setFormError(null);
                }}
              />

              <Text style={styles.inputLabel}>Açıklama</Text>
              <TextInput
                style={[styles.input, { height: 78, textAlignVertical: 'top' }]}
                placeholder="Hata adımları, harita veya çözüm notu..."
                placeholderTextColor={COLORS.textMuted}
                value={descInput}
                onChangeText={setDescInput}
                maxLength={500}
                multiline
              />

              <Text style={styles.inputLabel}>Kategori</Text>
              <View style={styles.pillRow}>
                {(['bug', 'balance', 'feature', 'steam'] as TaskCategory[]).map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.optionPill, categoryInput === cat && styles.optionPillActive]}
                    onPress={() => setCategoryInput(cat)}
                  >
                    <Text
                      style={[
                        styles.optionPillText,
                        categoryInput === cat && styles.optionPillTextActive,
                      ]}
                    >
                      {CATEGORY_META[cat].label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.inputLabel}>Öncelik</Text>
              <View style={styles.pillRow}>
                {(['low', 'medium', 'high', 'critical'] as TaskPriority[]).map((prio) => (
                  <TouchableOpacity
                    key={prio}
                    style={[styles.optionPill, priorityInput === prio && styles.optionPillActive]}
                    onPress={() => setPriorityInput(prio)}
                  >
                    <Text
                      style={[
                        styles.optionPillText,
                        priorityInput === prio && styles.optionPillTextActive,
                      ]}
                    >
                      {PRIORITY_META[prio].label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.inputLabel}>Durum</Text>
              <View style={styles.pillRow}>
                {(['open', 'in_progress', 'done'] as TaskStatus[]).map((st) => (
                  <TouchableOpacity
                    key={st}
                    style={[styles.optionPill, statusInput === st && styles.optionPillActive]}
                    onPress={() => setStatusInput(st)}
                  >
                    <Text
                      style={[
                        styles.optionPillText,
                        statusInput === st && styles.optionPillTextActive,
                      ]}
                    >
                      {STATUS_META[st].label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {formError && <Text style={styles.formError}>{formError}</Text>}

              <View style={styles.modalBtnRow}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setModalVisible(false)}
                >
                  <Text style={styles.cancelBtnText}>Vazgeç</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.saveBtn} onPress={handleSaveTask}>
                  <Ionicons name="checkmark" size={16} color={COLORS.bgDark} />
                  <Text style={styles.saveBtnText}>
                    {editingTask ? 'Değişiklikleri Kaydet' : 'Kaydı Ekle'}
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bgDark,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
    gap: 10,
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    justifyContent: 'center',
    alignItems: 'center',
  },
  topTitle: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  topSubtitle: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 1,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.accent,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    gap: 4,
  },
  addBtnText: {
    color: COLORS.bgDark,
    fontSize: 12,
    fontWeight: '800',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  headerBlock: {
    marginBottom: 12,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  statBox: {
    flex: 1,
    backgroundColor: COLORS.bgCard,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  statVal: {
    color: COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '800',
  },
  statLbl: {
    color: COLORS.textMuted,
    fontSize: 10,
    marginTop: 2,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bgCard,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    paddingHorizontal: 12,
    height: 40,
    marginBottom: 10,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 13,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  filterChip: {
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  scopeChip: {
    backgroundColor: COLORS.bgCardSubtle,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  filterChipActive: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accent,
  },
  filterChipText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  filterChipTextActive: {
    color: COLORS.accent,
  },
  taskCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  taskTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  taskBadgesRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  categoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.bgCardSubtle,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  categoryPillText: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: '600',
  },
  priorityText: {
    fontSize: 11,
    fontWeight: '700',
  },
  taskTitle: {
    color: COLORS.textPrimary,
    fontSize: 14.5,
    fontWeight: '700',
    marginBottom: 4,
  },
  taskDesc: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 10,
  },
  taskFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
  },
  taskDate: {
    color: COLORS.textMuted,
    fontSize: 10.5,
  },
  taskActions: {
    flexDirection: 'row',
    gap: 12,
  },
  actionIconBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  actionBtnText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  centerBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  emptyTitle: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
    marginTop: 10,
  },
  emptyText: {
    color: COLORS.textMuted,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 4,
  },
  emptyAddBtn: {
    marginTop: 14,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accent,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  emptyAddBtnText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.78)',
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    maxHeight: '88%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  inputLabel: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 10,
    marginBottom: 6,
  },
  input: {
    backgroundColor: COLORS.bgDark,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    color: COLORS.textPrimary,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  optionPill: {
    backgroundColor: COLORS.bgDark,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  optionPillActive: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accent,
  },
  optionPillText: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    fontWeight: '600',
  },
  optionPillTextActive: {
    color: COLORS.accent,
  },
  formError: {
    color: COLORS.danger,
    fontSize: 11.5,
    marginTop: 10,
    fontWeight: '600',
  },
  modalBtnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: COLORS.bgCardSubtle,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
  },
  cancelBtnText: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    fontWeight: '600',
  },
  saveBtn: {
    flex: 1.6,
    backgroundColor: COLORS.accent,
    paddingVertical: 11,
    borderRadius: 10,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  saveBtnText: {
    color: COLORS.bgDark,
    fontSize: 12.5,
    fontWeight: '800',
  },
});
