// src/components/HeaderBar.tsx
import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../constants/theme';
import { useGame, GameInfo } from '../context/GameContext';

export default function HeaderBar() {
  const { activeGame, allGames, selectGame } = useGame();
  const [modalVisible, setModalVisible] = useState(false);

  return (
    <>
      <View style={styles.header}>
        {/* Sol: Oyun Seçici */}
        <TouchableOpacity
          style={styles.gamePickerBtn}
          activeOpacity={0.7}
          onPress={() => setModalVisible(true)}
        >
          <View style={styles.iconCircle}>
            <Ionicons name="game-controller" size={15} color={COLORS.accent} />
          </View>
          <View>
            <View style={styles.nameRow}>
              <Text style={styles.gameName}>{activeGame.name}</Text>
              <Ionicons name="chevron-down" size={12} color={COLORS.textMuted} style={{ marginLeft: 4 }} />
            </View>
            <Text style={styles.gameGenre}>{activeGame.genre}</Text>
          </View>
        </TouchableOpacity>

        {/* Sağ: Soft CCU Rozeti */}
        <View style={styles.liveBadge}>
          <View style={styles.pulseDot} />
          <Text style={styles.liveText}>{activeGame.activePlayersCCU} Online</Text>
        </View>
      </View>

      {/* Oyun Seçim Modalı */}
      <Modal visible={modalVisible} transparent animationType="fade">
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setModalVisible(false)}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Oyun Değiştir</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalDesc}>
              Analiz panelini görüntülemek istediğiniz projeyi seçin:
            </Text>

            {allGames.map((game: GameInfo) => {
              const isSelected = game.id === activeGame.id;
              return (
                <TouchableOpacity
                  key={game.id}
                  style={[
                    styles.gameItem,
                    isSelected && styles.gameItemActive,
                  ]}
                  onPress={() => {
                    selectGame(game.id);
                    setModalVisible(false);
                  }}
                >
                  <View style={[styles.gameItemIcon, isSelected && { backgroundColor: COLORS.primarySoft }]}>
                    <Ionicons
                      name="cube-outline"
                      size={18}
                      color={isSelected ? COLORS.accent : COLORS.textMuted}
                    />
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={styles.gameItemName}>{game.name}</Text>
                    <Text style={styles.gameItemDetail}>
                      {game.genre} • {game.activePlayersCCU} CCU
                    </Text>
                  </View>
                  {isSelected && <Ionicons name="checkmark-circle" size={18} color={COLORS.accent} />}
                </TouchableOpacity>
              );
            })}

            <TouchableOpacity style={styles.addNewGameBtn}>
              <Ionicons name="add" size={16} color={COLORS.accent} />
              <Text style={styles.addNewGameText}>Yeni Proje Tanımla</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 10,
    backgroundColor: COLORS.bgDark,
  },
  gamePickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconCircle: {
    width: 32,
    height: 32,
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
    letterSpacing: 0.2,
  },
  gameGenre: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 1,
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
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    paddingHorizontal: 24,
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
  },
  modalTitle: {
    color: COLORS.textPrimary,
    fontSize: 17,
    fontWeight: '700',
  },
  modalDesc: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 4,
    marginBottom: 16,
  },
  gameItem: {
    flexDirection: 'row',
    alignItems: 'center',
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
    width: 34,
    height: 34,
    borderRadius: 10,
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
    borderColor: COLORS.borderSoft,
    marginTop: 8,
  },
  addNewGameText: {
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 6,
  },
});
