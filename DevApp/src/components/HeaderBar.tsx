// src/components/HeaderBar.tsx
import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  TextInput,
  ActivityIndicator,
  Alert,
  ScrollView,
  FlatList,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../constants/theme';
import { useGame, GameInfo, GameStatus } from '../context/GameContext';
import { lookupSteamAppInfo } from '../services/steamService';

export default function HeaderBar() {
  const insets = useSafeAreaInsets();
  const { activeGame, allGames, selectGame, addNewGame, updateGame, deleteGame } = useGame();
  const [listModalVisible, setListModalVisible] = useState(false);
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [editingGameId, setEditingGameId] = useState<string | null>(null);

  // Oyun Ekle / Güncelle Form State
  const [newAppId, setNewAppId] = useState('');
  const [newName, setNewName] = useState('');
  const [newGenre, setNewGenre] = useState('');
  const [newStatus, setNewStatus] = useState<GameStatus>('unreleased');
  const [headerPreview, setHeaderPreview] = useState<string | null>(null);
  const [releaseDatePreview, setReleaseDatePreview] = useState<string>('');
  const [lookingUp, setLookingUp] = useState(false);
  const [lookupMessage, setLookupMessage] = useState<string | null>(null);

  const resetForm = useCallback(() => {
    setEditingGameId(null);
    setNewAppId('');
    setNewName('');
    setNewGenre('');
    setNewStatus('unreleased');
    setHeaderPreview(null);
    setReleaseDatePreview('');
    setLookupMessage(null);
  }, []);

  const openCreateModal = useCallback(() => {
    resetForm();
    setListModalVisible(false);
    setAddModalVisible(true);
  }, [resetForm]);

  const openEditModal = useCallback((game: GameInfo) => {
    setEditingGameId(game.id);
    setNewAppId(game.steamAppId || '');
    setNewName(game.name || '');
    setNewGenre(game.genre || '');
    setNewStatus(game.status);
    setHeaderPreview(game.headerImage || null);
    setReleaseDatePreview(game.releaseDateText || '');
    setLookupMessage(null);
    setListModalVisible(false);
    setAddModalVisible(true);
  }, []);

  // Steam API'den Otomatik Doldur
  const handleSteamLookup = async () => {
    if (!newAppId.trim()) {
      setLookupMessage('Lütfen geçerli bir Steam AppID girin.');
      return;
    }
    setLookingUp(true);
    setLookupMessage('Steam mağazası sorgulanıyor...');
    try {
      const data = await lookupSteamAppInfo(newAppId.trim());
      if (data) {
        setNewName(data.name);
        setNewGenre(data.genres || 'Bağımsız');
        setHeaderPreview(data.headerImage || null);
        setReleaseDatePreview(data.releaseDate);

        if (data.name.toLowerCase().includes('demo')) {
          setNewStatus('demo');
        } else if (data.isComingSoon) {
          setNewStatus('unreleased');
        } else {
          setNewStatus('released');
        }
        setLookupMessage(`Bulundu: ${data.name}`);
      } else {
        setLookupMessage('Steam mağazasında bulunamadı. Bilgileri elle girebilirsiniz.');
      }
    } catch {
      setLookupMessage('Bağlantı hatası. Bilgileri elle girebilirsiniz.');
    } finally {
      setLookingUp(false);
    }
  };

  // Yeni Oyunu Kaydet veya Mevcut Oyunu Güncelle (CRUD: Create / Update)
  const handleSaveGame = () => {
    if (!newName.trim()) {
      Alert.alert('Eksik Bilgi', 'Lütfen oyun adını girin.');
      return;
    }

    if (editingGameId) {
      updateGame(editingGameId, {
        name: newName.trim(),
        steamAppId: newAppId.trim(),
        genre: newGenre.trim() || 'Video Oyunu',
        status: newStatus,
        headerImage: headerPreview || undefined,
        releaseDateText: releaseDatePreview || undefined,
        icon: newStatus === 'demo' ? 'flask' : newStatus === 'playtest' ? 'shield-checkmark' : 'game-controller',
      });
    } else {
      addNewGame({
        name: newName.trim(),
        steamAppId: newAppId.trim(),
        genre: newGenre.trim() || 'Video Oyunu',
        status: newStatus,
        isLive: newStatus === 'demo',
        activePlayersCCU: 0,
        totalWishlists: 0,
        headerImage: headerPreview || undefined,
        releaseDateText: releaseDatePreview || undefined,
        icon: newStatus === 'demo' ? 'flask' : newStatus === 'playtest' ? 'shield-checkmark' : 'game-controller',
      });
    }

    setAddModalVisible(false);
    setListModalVisible(false);
    resetForm();
  };

  // Oyun Silme
  const handleDeleteGame = (game: GameInfo) => {
    Alert.alert(
      'Projeyi Sil',
      `"${game.name}" projesini listenizden kaldırmak istediğinize emin misiniz?`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: () => {
            const success = deleteGame(game.id);
            if (!success) {
              Alert.alert('Hata', 'Listenizde en az bir oyun bulunmalıdır.');
            }
          },
        },
      ]
    );
  };

  const getStatusBadge = (status: GameStatus) => {
    switch (status) {
      case 'demo':
        return { label: 'DEMO', color: COLORS.accent, bg: COLORS.accentSoft };
      case 'unreleased':
        return { label: 'YAKINDA', color: COLORS.ocean, bg: COLORS.oceanSoft };
      case 'released':
        return { label: 'YAYINDA', color: COLORS.accent, bg: COLORS.accentSoft };
      case 'playtest':
        return { label: 'PLAYTEST', color: COLORS.textMuted, bg: COLORS.borderSubtle };
    }
  };

  const activeBadge = getStatusBadge(activeGame.status);

  return (
    <>
      <View style={[styles.header, { paddingTop: Math.max(12, insets.top + 6) }]}>
        {/* Sol: Oyun Seçici */}
        <TouchableOpacity
          style={styles.gamePickerBtn}
          activeOpacity={0.7}
          onPress={() => setListModalVisible(true)}
        >
          <View style={styles.iconCircle}>
            <Ionicons
              name={activeGame.status === 'demo' ? 'flask-outline' : 'game-controller-outline'}
              size={16}
              color={COLORS.accent}
            />
          </View>
          <View>
            <View style={styles.nameRow}>
              <Text style={styles.gameName} numberOfLines={1}>
                {activeGame.name}
              </Text>
              <Ionicons name="chevron-down" size={12} color={COLORS.textMuted} style={{ marginLeft: 4 }} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
              <View style={[styles.microBadge, { backgroundColor: activeBadge.bg }]}>
                <Text style={[styles.microBadgeText, { color: activeBadge.color }]}>
                  {activeBadge.label}
                </Text>
              </View>
              <Text style={styles.gameGenre} numberOfLines={1}>
                • {activeGame.genre}
              </Text>
            </View>
          </View>
        </TouchableOpacity>

        {/* Sağ: Canlı CCU Rozeti */}
        <View style={styles.liveBadge}>
          <View style={[styles.pulseDot, { backgroundColor: activeGame.isLive ? COLORS.accent : COLORS.textMuted }]} />
          <Text style={styles.liveText}>
            {activeGame.activePlayersCCU} {activeGame.status === 'demo' ? 'Demo CCU' : 'Online'}
          </Text>
        </View>
      </View>

      {/* 1. OYUN LİSTESİ MODALI (FlatList + CRUD: Read / Update / Delete) */}
      <Modal visible={listModalVisible} transparent animationType="fade">
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setListModalVisible(false)}
        >
          <View style={styles.modalCard} onStartShouldSetResponder={() => true}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Stüdyo & Oyun Seçici</Text>
                <Text style={styles.modalDesc}>Projeyi seçin, düzenleyin veya yeni oyun ekleyin:</Text>
              </View>
              <TouchableOpacity onPress={() => setListModalVisible(false)}>
                <Ionicons name="close" size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            <FlatList
              data={allGames}
              keyExtractor={(item) => item.id}
              style={{ maxHeight: 320 }}
              showsVerticalScrollIndicator={false}
              renderItem={({ item: game }) => {
                const isSelected = game.id === activeGame.id;
                const badge = getStatusBadge(game.status);
                return (
                  <View style={[styles.gameItem, isSelected && styles.gameItemActive]}>
                    <TouchableOpacity
                      style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}
                      onPress={() => {
                        selectGame(game.id);
                        setListModalVisible(false);
                      }}
                    >
                      <View style={[styles.gameItemIcon, isSelected && { backgroundColor: COLORS.primarySoft }]}>
                        <Ionicons
                          name={game.status === 'demo' ? 'flask' : 'cube-outline'}
                          size={16}
                          color={isSelected ? COLORS.accent : COLORS.textMuted}
                        />
                      </View>
                      <View style={{ flex: 1, marginLeft: 10 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                          <Text style={styles.gameItemName} numberOfLines={1}>{game.name}</Text>
                          <View style={[styles.microBadge, { backgroundColor: badge.bg, marginLeft: 6 }]}>
                            <Text style={[styles.microBadgeText, { color: badge.color }]}>{badge.label}</Text>
                          </View>
                        </View>
                        <Text style={styles.gameItemDetail}>
                          AppID: {game.steamAppId || 'Belirtilmedi'} • {game.activePlayersCCU} CCU
                        </Text>
                      </View>
                    </TouchableOpacity>

                    {/* Sağ Kısım: Düzenle (Update), Seçili İşareti ve Silme (Delete) */}
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginLeft: 8, gap: 10 }}>
                      <TouchableOpacity
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        onPress={() => openEditModal(game)}
                      >
                        <Ionicons name="create-outline" size={16} color={COLORS.ocean} />
                      </TouchableOpacity>
                      {isSelected ? (
                        <Ionicons name="checkmark-circle" size={18} color={COLORS.accent} />
                      ) : (
                        <TouchableOpacity
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          onPress={() => handleDeleteGame(game)}
                        >
                          <Ionicons name="trash-outline" size={16} color={COLORS.textMuted} />
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                );
              }}
            />

            {/* Yeni Oyun Ekle Butonu */}
            <TouchableOpacity style={styles.addNewGameBtn} onPress={openCreateModal}>
              <Ionicons name="add-circle-outline" size={16} color={COLORS.accent} />
              <Text style={styles.addNewGameText}>Yeni Oyun / Demo Tanımla</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* 2. OYUN EKLEME / GÜNCELLEME MODALI (CRUD: Create / Update) */}
      <Modal visible={addModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { maxHeight: '90%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingGameId ? 'Oyun Bilgilerini Güncelle' : 'Yeni Oyun / Demo Ekle'}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setAddModalVisible(false);
                  resetForm();
                }}
              >
                <Ionicons name="close" size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Steam AppID & Otomatik Getir */}
              <Text style={styles.inputLabel}>Steam AppID</Text>
              <View style={styles.appIdRow}>
                <TextInput
                  style={[styles.input, { flex: 1, marginBottom: 0 }]}
                  placeholder="Örn: 5302560 veya 4248140"
                  placeholderTextColor={COLORS.textMuted}
                  value={newAppId}
                  onChangeText={setNewAppId}
                  keyboardType="numeric"
                />
                <TouchableOpacity
                  style={styles.lookupBtn}
                  onPress={handleSteamLookup}
                  disabled={lookingUp}
                >
                  {lookingUp ? (
                    <ActivityIndicator size="small" color={COLORS.accent} />
                  ) : (
                    <>
                      <Ionicons name="cloud-download-outline" size={14} color={COLORS.accent} />
                      <Text style={styles.lookupBtnText}>Steam&apos;den Getir</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>

              {lookupMessage && (
                <Text style={styles.lookupFeedback}>{lookupMessage}</Text>
              )}

              {/* Kapak Önizlemesi */}
              {headerPreview && (
                <View style={styles.previewContainer}>
                  <Image source={{ uri: headerPreview }} style={styles.headerImagePreview} />
                </View>
              )}

              {/* Oyun Adı */}
              <Text style={styles.inputLabel}>Oyun Adı</Text>
              <TextInput
                style={styles.input}
                placeholder="Örn: Echophobia Demo"
                placeholderTextColor={COLORS.textMuted}
                value={newName}
                onChangeText={setNewName}
              />

              {/* Tür / Açıklama */}
              <Text style={styles.inputLabel}>Oyun Türü</Text>
              <TextInput
                style={styles.input}
                placeholder="Örn: Asimetrik Korku (1v3)"
                placeholderTextColor={COLORS.textMuted}
                value={newGenre}
                onChangeText={setNewGenre}
              />

              {/* Statü Seçici */}
              <Text style={styles.inputLabel}>Oyunun Steam Statüsü</Text>
              <View style={styles.statusPillsRow}>
                {(
                  [
                    { key: 'demo', label: 'Demo (Yayında)' },
                    { key: 'unreleased', label: 'Yakında / Çıkmadı' },
                    { key: 'released', label: 'Tam Sürüm' },
                    { key: 'playtest', label: 'Playtest' },
                  ] as const
                ).map((item) => (
                  <TouchableOpacity
                    key={item.key}
                    style={[styles.statusPill, newStatus === item.key && styles.statusPillActive]}
                    onPress={() => setNewStatus(item.key)}
                  >
                    <Text
                      style={[
                        styles.statusPillText,
                        newStatus === item.key && styles.statusPillTextActive,
                      ]}
                    >
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Kaydet Butonu */}
              <TouchableOpacity style={styles.saveBtn} onPress={handleSaveGame}>
                <Ionicons name="checkmark" size={16} color="#000" />
                <Text style={styles.saveBtnText}>
                  {editingGameId ? 'Değişiklikleri Kaydet' : 'Projeyi Ekle ve Seç'}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 10,
    backgroundColor: COLORS.bgDark,
  },
  gamePickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 12,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  gameName: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
    maxWidth: 160,
  },
  gameGenre: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginLeft: 4,
    maxWidth: 110,
  },
  microBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  microBadgeText: {
    fontSize: 9,
    fontWeight: '700',
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(19, 222, 200, 0.25)',
  },
  pulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.accent,
    marginRight: 6,
  },
  liveText: {
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  modalCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    color: COLORS.textPrimary,
    fontSize: 17,
    fontWeight: '700',
  },
  modalDesc: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  gameItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    marginBottom: 8,
    backgroundColor: COLORS.bgCardSubtle,
  },
  gameItemActive: {
    borderColor: COLORS.accent,
    backgroundColor: COLORS.bgCardHover,
  },
  gameItemIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: COLORS.borderSubtle,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gameItemName: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  gameItemDetail: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  addNewGameBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.accent,
    marginTop: 10,
    backgroundColor: 'rgba(19, 222, 200, 0.05)',
  },
  addNewGameText: {
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 6,
  },
  inputLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 12,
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
  appIdRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  lookupBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(19, 222, 200, 0.3)',
  },
  lookupBtnText: {
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: '700',
    marginLeft: 4,
  },
  lookupFeedback: {
    color: COLORS.accent,
    fontSize: 11,
    marginTop: 4,
  },
  previewContainer: {
    marginTop: 10,
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  headerImagePreview: {
    width: '100%',
    height: 90,
    resizeMode: 'cover',
  },
  statusPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: COLORS.bgDark,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  statusPillActive: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accent,
  },
  statusPillText: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '500',
  },
  statusPillTextActive: {
    color: COLORS.accent,
    fontWeight: '700',
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.accent,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 20,
    marginBottom: 10,
  },
  saveBtnText: {
    color: '#06090E',
    fontSize: 13,
    fontWeight: '700',
    marginLeft: 6,
  },
});
