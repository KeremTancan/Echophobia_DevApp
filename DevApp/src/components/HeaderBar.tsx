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
import { router } from 'expo-router';
import { COLORS } from '../constants/theme';
import { useGame, GameInfo, GameStatus } from '../context/GameContext';
import { verifyPartnerAppOwnership } from '../services/steamService';

export default function HeaderBar() {
  const insets = useSafeAreaInsets();
  const {
    activeGame,
    allGames,
    steamworksApiKey,
    isApiKeyConfigured,
    partnerIdentity,
    setPartnerIdentity,
    selectGame,
    addNewGame,
    updateGame,
    deleteGame,
  } = useGame();

  const [listModalVisible, setListModalVisible] = useState(false);
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [editingGameId, setEditingGameId] = useState<string | null>(null);

  // Oyun Ekle / Güncelle Form State (Sıkı Partner Sahiplik Doğrulamalı)
  const [newAppId, setNewAppId] = useState('');
  const [newName, setNewName] = useState('');
  const [newGenre, setNewGenre] = useState('');
  const [newStatus, setNewStatus] = useState<GameStatus>('unreleased');
  const [headerPreview, setHeaderPreview] = useState<string | null>(null);
  const [releaseDatePreview, setReleaseDatePreview] = useState<string>('');
  const [verifiedParentAppId, setVerifiedParentAppId] = useState<string | undefined>(undefined);
  const [verifiedPackageId, setVerifiedPackageId] = useState<number | undefined>(undefined);
  const [verifiedPartnerId, setVerifiedPartnerId] = useState<string | undefined>(undefined);
  const [isOwnershipVerified, setIsOwnershipVerified] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifyMessage, setVerifyMessage] = useState<string | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const resetForm = useCallback(() => {
    setEditingGameId(null);
    setNewAppId('');
    setNewName('');
    setNewGenre('');
    setNewStatus('unreleased');
    setHeaderPreview(null);
    setReleaseDatePreview('');
    setVerifiedParentAppId(undefined);
    setVerifiedPackageId(undefined);
    setVerifiedPartnerId(undefined);
    setIsOwnershipVerified(false);
    setVerifyMessage(null);
    setVerifyError(null);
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
    setVerifiedParentAppId(game.parentAppId);
    setVerifiedPackageId(game.partnerPackageId);
    setVerifiedPartnerId(game.partnerId);
    setIsOwnershipVerified(true);
    setVerifyMessage('Mevcut doğrulanmış proje (AppID değiştirilirse yeniden doğrulama gerekir).');
    setVerifyError(null);
    setListModalVisible(false);
    setAddModalVisible(true);
  }, []);

  const handleAppIdChange = (text: string) => {
    const digitsOnly = text.replace(/[^0-9]/g, '').slice(0, 10);
    setNewAppId(digitsOnly);
    setIsOwnershipVerified(false);
    setVerifyMessage(null);
    setVerifyError(null);
  };

  // Steamworks Partner Sahiplik Doğrulaması (Başkasının oyunu kesin olarak engellenir)
  const handleVerifyOwnership = async () => {
    setVerifyError(null);
    setVerifyMessage(null);

    const trimmedId = newAppId.trim();
    if (!trimmedId) {
      setVerifyError('Lütfen geçerli bir Steam AppID girin.');
      return;
    }

    const duplicate = allGames.find(
      (g) => g.steamAppId === trimmedId && g.id !== editingGameId
    );
    if (duplicate) {
      setVerifyError(`"${duplicate.name}" (${trimmedId}) zaten listenizde kayıtlı.`);
      return;
    }

    setVerifying(true);
    try {
      const result = await verifyPartnerAppOwnership(steamworksApiKey, trimmedId);

      if (!result.verified || !result.appInfo) {
        setIsOwnershipVerified(false);
        setVerifyError(
          result.error ||
            'Bu AppID bağlı Steamworks Partner hesabınıza ait değil. Yalnızca kendi oyunlarınızı ekleyebilirsiniz.'
        );
        return;
      }

      setNewName(result.appInfo.name);
      setNewGenre(result.appInfo.genres || 'Bağımsız');
      setHeaderPreview(result.appInfo.headerImage || null);
      setReleaseDatePreview(result.appInfo.releaseDate);
      setNewStatus(result.detectedStatus || 'unreleased');
      setVerifiedParentAppId(result.parentAppId);
      setVerifiedPackageId(result.partnerPackageId);
      setVerifiedPartnerId(result.partnerIdentity?.partnerId);
      setIsOwnershipVerified(true);

      if (result.partnerIdentity) {
        setPartnerIdentity(result.partnerIdentity);
      }

      const partnerLabel = result.partnerIdentity
        ? ` • Partner #${result.partnerIdentity.partnerId}`
        : '';
      setVerifyMessage(`Sahiplik doğrulandı: ${result.appInfo.name}${partnerLabel}`);
    } catch {
      setIsOwnershipVerified(false);
      setVerifyError('Valve doğrulama sunucusuna ulaşılamadı. İnternet bağlantınızı kontrol edin.');
    } finally {
      setVerifying(false);
    }
  };

  // Yalnızca Partner sahipliği doğrulanmış oyunu kaydet
  const handleSaveGame = () => {
    if (!isOwnershipVerified) {
      setVerifyError(
        'Önce "Partner Hesabında Doğrula" butonuna basarak bu AppID\'nin kendi geliştirici hesabınıza ait olduğunu doğrulayın.'
      );
      return;
    }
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
        parentAppId: verifiedParentAppId,
        partnerPackageId: verifiedPackageId,
        partnerId: verifiedPartnerId || partnerIdentity?.partnerId,
        headerImage: headerPreview || undefined,
        releaseDateText: releaseDatePreview || undefined,
        icon:
          newStatus === 'demo'
            ? 'flask'
            : newStatus === 'playtest'
            ? 'shield-checkmark'
            : 'game-controller',
      });
    } else {
      addNewGame({
        name: newName.trim(),
        steamAppId: newAppId.trim(),
        genre: newGenre.trim() || 'Video Oyunu',
        status: newStatus,
        parentAppId: verifiedParentAppId,
        partnerPackageId: verifiedPackageId,
        partnerId: verifiedPartnerId || partnerIdentity?.partnerId,
        isLive: newStatus === 'demo',
        activePlayersCCU: 0,
        totalWishlists: 0,
        headerImage: headerPreview || undefined,
        releaseDateText: releaseDatePreview || undefined,
        icon:
          newStatus === 'demo'
            ? 'flask'
            : newStatus === 'playtest'
            ? 'shield-checkmark'
            : 'game-controller',
      });
    }

    setAddModalVisible(false);
    setListModalVisible(false);
    resetForm();
  };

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
            deleteGame(game.id);
          },
        },
      ]
    );
  };

  const getStatusBadge = (status: GameStatus) => {
    switch (status) {
      case 'demo':
        return { label: 'DEMO', color: COLORS.success, bg: COLORS.successSoft };
      case 'unreleased':
        return { label: 'YAKINDA', color: COLORS.accent, bg: COLORS.accentSoft };
      case 'released':
        return { label: 'YAYINDA', color: COLORS.success, bg: COLORS.successSoft };
      case 'playtest':
        return { label: 'PLAYTEST', color: COLORS.warning, bg: COLORS.warningSoft };
    }
  };

  const activeBadge = activeGame ? getStatusBadge(activeGame.status) : null;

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
              name={
                !activeGame
                  ? 'add-outline'
                  : activeGame.status === 'demo'
                  ? 'flask-outline'
                  : activeGame.status === 'playtest'
                  ? 'shield-checkmark-outline'
                  : 'game-controller-outline'
              }
              size={16}
              color={COLORS.accent}
            />
          </View>

          {activeGame && activeBadge ? (
            <View style={{ flex: 1 }}>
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
          ) : (
            <View style={{ flex: 1 }}>
              <View style={styles.nameRow}>
                <Text style={styles.gameName} numberOfLines={1}>
                  Oyun Ekle
                </Text>
                <Ionicons name="chevron-down" size={12} color={COLORS.textMuted} style={{ marginLeft: 4 }} />
              </View>
              <Text style={styles.gameGenre} numberOfLines={1}>
                Partner hesabınızdan proje doğrulayın
              </Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Sağ: Canlı CCU veya Partner Durum Rozeti */}
        {activeGame ? (
          <View style={styles.liveBadge}>
            <View
              style={[
                styles.pulseDot,
                { backgroundColor: activeGame.activePlayersCCU > 0 ? COLORS.success : COLORS.textMuted },
              ]}
            />
            <Text style={styles.liveText}>
              {activeGame.activePlayersCCU} {activeGame.status === 'demo' ? 'Demo CCU' : 'Online'}
            </Text>
          </View>
        ) : (
          <TouchableOpacity style={styles.liveBadge} onPress={openCreateModal}>
            <Ionicons name="add" size={14} color={COLORS.accent} />
            <Text style={[styles.liveText, { marginLeft: 3 }]}>Ekle</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* 1. OYUN LİSTESİ MODALI */}
      <Modal visible={listModalVisible} transparent animationType="fade">
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setListModalVisible(false)}
        >
          <View style={styles.modalCard} onStartShouldSetResponder={() => true}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Stüdyo Projelerim</Text>
                <Text style={styles.modalDesc}>
                  {partnerIdentity
                    ? `${partnerIdentity.partnerName} (Partner #${partnerIdentity.partnerId})`
                    : 'Yalnızca kendi Partner hesabınızdaki oyunlar'}
                </Text>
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
              ListEmptyComponent={
                <View style={styles.emptyListBox}>
                  <Ionicons name="shield-checkmark-outline" size={26} color={COLORS.textMuted} />
                  <Text style={styles.emptyListTitle}>Henüz doğrulanmış oyun yok</Text>
                  <Text style={styles.emptyListSub}>
                    Steamworks Partner API anahtarınızı bağlayıp kendi oyunlarınızı AppID ile doğrulayarak ekleyebilirsiniz.
                  </Text>
                </View>
              }
              renderItem={({ item: game }) => {
                const isSelected = activeGame?.id === game.id;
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
                          <Text style={styles.gameItemName} numberOfLines={1}>
                            {game.name}
                          </Text>
                          <View style={[styles.microBadge, { backgroundColor: badge.bg, marginLeft: 6 }]}>
                            <Text style={[styles.microBadgeText, { color: badge.color }]}>
                              {badge.label}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.gameItemDetail}>
                          AppID: {game.steamAppId} • {game.activePlayersCCU} CCU
                        </Text>
                      </View>
                    </TouchableOpacity>

                    <View style={{ flexDirection: 'row', alignItems: 'center', marginLeft: 8, gap: 10 }}>
                      <TouchableOpacity
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        onPress={() => openEditModal(game)}
                      >
                        <Ionicons name="create-outline" size={16} color={COLORS.ocean} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        onPress={() => handleDeleteGame(game)}
                      >
                        <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              }}
            />

            <TouchableOpacity style={styles.addNewGameBtn} onPress={openCreateModal}>
              <Ionicons name="shield-checkmark-outline" size={16} color={COLORS.accent} />
              <Text style={styles.addNewGameText}>Partner Hesabımdan Oyun Ekle</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* 2. OYUN EKLEME / GÜNCELLEME MODALI (SIKI PARTNER DOĞRULAMALI) */}
      <Modal visible={addModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { maxHeight: '90%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingGameId ? 'Projeyi Güncelle' : 'Partner Hesabından Oyun Ekle'}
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

            {!isApiKeyConfigured ? (
              <View style={styles.lockBox}>
                <Ionicons name="lock-closed-outline" size={28} color={COLORS.accent} />
                <Text style={styles.lockTitle}>Steamworks Partner Doğrulaması Gerekli</Text>
                <Text style={styles.lockDesc}>
                  Başka geliştiricilerin oyunlarının eklenmesini önlemek ve gizli Steamworks verilerinizi çekebilmek için önce kendi Steamworks Partner Finansal API Anahtarınızı bağlamalısınız.
                </Text>
                <TouchableOpacity
                  style={styles.goKeyBtn}
                  onPress={() => {
                    setAddModalVisible(false);
                    router.push('/(tabs)/more');
                  }}
                >
                  <Ionicons name="key-outline" size={16} color={COLORS.bgDark} />
                  <Text style={styles.goKeyBtnText}>Araçlar&apos;da API Anahtarını Bağla</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false}>
                <Text style={styles.securityHint}>
                  Yalnızca bağlı Steamworks Partner hesabınıza ait oyunlar, demolar ve playtest uygulamaları doğrulanarak eklenebilir.
                </Text>

                {/* Steam AppID & Partner Sahiplik Doğrulama */}
                <Text style={styles.inputLabel}>Steam AppID *</Text>
                <View style={styles.appIdRow}>
                  <TextInput
                    style={[styles.input, { flex: 1, marginBottom: 0 }]}
                    placeholder="Örn: 1234560"
                    placeholderTextColor={COLORS.textMuted}
                    value={newAppId}
                    onChangeText={handleAppIdChange}
                    keyboardType="numeric"
                  />
                  <TouchableOpacity
                    style={styles.lookupBtn}
                    onPress={handleVerifyOwnership}
                    disabled={verifying}
                  >
                    {verifying ? (
                      <ActivityIndicator size="small" color={COLORS.accent} />
                    ) : (
                      <>
                        <Ionicons name="shield-checkmark-outline" size={14} color={COLORS.accent} />
                        <Text style={styles.lookupBtnText}>Doğrula</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>

                {verifyMessage && (
                  <View style={styles.verifySuccessBox}>
                    <Ionicons name="checkmark-circle" size={15} color={COLORS.success} />
                    <Text style={styles.verifySuccessText}>{verifyMessage}</Text>
                  </View>
                )}

                {verifyError && (
                  <View style={styles.verifyErrorBox}>
                    <Ionicons name="close-circle" size={15} color={COLORS.danger} />
                    <Text style={styles.verifyErrorText}>{verifyError}</Text>
                  </View>
                )}

                {headerPreview && (
                  <View style={styles.previewContainer}>
                    <Image source={{ uri: headerPreview }} style={styles.headerImagePreview} />
                  </View>
                )}

                {isOwnershipVerified && (
                  <>
                    <Text style={styles.inputLabel}>Oyun Adı</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Oyun adı"
                      placeholderTextColor={COLORS.textMuted}
                      value={newName}
                      onChangeText={setNewName}
                      maxLength={80}
                    />

                    <Text style={styles.inputLabel}>Oyun Türü</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Örn: Aksiyon, Bağımsız"
                      placeholderTextColor={COLORS.textMuted}
                      value={newGenre}
                      onChangeText={setNewGenre}
                      maxLength={80}
                    />

                    <Text style={styles.inputLabel}>Steam Yayın Türü</Text>
                    <View style={styles.statusPillsRow}>
                      {(
                        [
                          { key: 'unreleased', label: 'Çıkış Öncesi' },
                          { key: 'demo', label: 'Demo' },
                          { key: 'playtest', label: 'Playtest' },
                          { key: 'released', label: 'Tam Sürüm' },
                        ] as const
                      ).map((item) => (
                        <TouchableOpacity
                          key={item.key}
                          style={[
                            styles.statusPill,
                            newStatus === item.key && styles.statusPillActive,
                          ]}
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
                  </>
                )}

                <TouchableOpacity
                  style={[styles.saveBtn, !isOwnershipVerified && styles.saveBtnDisabled]}
                  onPress={handleSaveGame}
                  disabled={!isOwnershipVerified}
                >
                  <Ionicons
                    name={isOwnershipVerified ? 'checkmark' : 'lock-closed-outline'}
                    size={16}
                    color={isOwnershipVerified ? COLORS.bgDark : COLORS.textMuted}
                  />
                  <Text
                    style={[
                      styles.saveBtnText,
                      !isOwnershipVerified && { color: COLORS.textMuted },
                    ]}
                  >
                    {editingGameId ? 'Değişiklikleri Kaydet' : 'Doğrulanmış Projeyi Ekle'}
                  </Text>
                </TouchableOpacity>
              </ScrollView>
            )}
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
    maxWidth: 170,
  },
  gameGenre: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginLeft: 4,
    maxWidth: 140,
  },
  microBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  microBadgeText: {
    fontSize: 9,
    fontWeight: '700',
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bgCard,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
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
    backgroundColor: 'rgba(6, 12, 22, 0.8)',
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
    fontSize: 16.5,
    fontWeight: '700',
  },
  modalDesc: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    marginTop: 2,
  },
  emptyListBox: {
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 10,
    gap: 6,
  },
  emptyListTitle: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
    marginTop: 4,
  },
  emptyListSub: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    textAlign: 'center',
    lineHeight: 16,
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
    borderColor: COLORS.borderActive,
    marginTop: 10,
    backgroundColor: COLORS.accentSoft,
  },
  addNewGameText: {
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 6,
  },
  lockBox: {
    alignItems: 'center',
    paddingVertical: 14,
    gap: 10,
  },
  lockTitle: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  lockDesc: {
    color: COLORS.textSecondary,
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
  },
  goKeyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.accent,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 12,
    marginTop: 6,
  },
  goKeyBtnText: {
    color: COLORS.bgDark,
    fontSize: 12.5,
    fontWeight: '700',
  },
  securityHint: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    lineHeight: 16,
    marginBottom: 4,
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
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 10,
  },
  lookupBtnText: {
    color: COLORS.accent,
    fontSize: 11.5,
    fontWeight: '700',
    marginLeft: 5,
  },
  verifySuccessBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.successSoft,
    padding: 10,
    borderRadius: 10,
    marginTop: 10,
  },
  verifySuccessText: {
    color: COLORS.success,
    fontSize: 11.5,
    fontWeight: '600',
    flex: 1,
  },
  verifyErrorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: COLORS.dangerSoft,
    padding: 10,
    borderRadius: 10,
    marginTop: 10,
  },
  verifyErrorText: {
    color: COLORS.danger,
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: '600',
    flex: 1,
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
  saveBtnDisabled: {
    backgroundColor: COLORS.bgCardSubtle,
  },
  saveBtnText: {
    color: COLORS.bgDark,
    fontSize: 13,
    fontWeight: '700',
    marginLeft: 6,
  },
});
