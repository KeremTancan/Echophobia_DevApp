// src/constants/theme.ts
// Echophobia & Indie DevApp Soft Modern Palette

export const COLORS = {
  // Core user palette
  primary: '#193CB5',     // Deep Royal Blue
  ocean: '#169AC0',       // Ocean Blue
  accent: '#13DEC8',      // Vibrant Neon Mint / Turquoise
  textLight: '#F8F9F9',   // Crisp Off-White
  slate: '#164E65',       // Dark Slate / Teal Blue

  // Soft Backgrounds & Surfaces
  bgDark: '#06090E',      // Ultra clean deep black
  bgCard: '#0C111B',      // Softer card background
  bgCardHover: '#111827', // Subtle elevated surface
  bgCardSubtle: '#090D15',// Deep inset card surface

  // Soft Borders & Separators (Gentle, low eye fatigue)
  borderSubtle: '#131A27', // Very gentle border
  borderSoft: '#1A2536',   // Soft border
  borderActive: '#164E65', // Focused border

  // Soft Tints for badges / chips (no harsh solid boxes)
  accentSoft: 'rgba(19, 222, 200, 0.10)',
  oceanSoft: 'rgba(22, 154, 192, 0.12)',
  primarySoft: 'rgba(25, 60, 181, 0.14)',
  dangerSoft: 'rgba(255, 77, 109, 0.12)',
  slateSoft: 'rgba(22, 78, 101, 0.30)',

  // Status & Highlights
  success: '#13DEC8',
  danger: '#FF5C7A',
  warning: '#FFBE3B',
  info: '#169AC0',

  // Typography
  textPrimary: '#F8F9F9',
  textSecondary: '#94A3B8',
  textMuted: '#627289',
};

export const GRADIENTS = {
  primary: ['#193CB5', '#169AC0'],
  accent: ['#169AC0', '#13DEC8'],
  cardGlow: ['#164E65', '#0C111B'],
  softDark: ['#0C111B', '#06090E'],
};
