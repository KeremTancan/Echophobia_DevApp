// src/constants/theme.ts
// Soft Steam Navy Design System — Eye-friendly, calm tonal hierarchy

export const COLORS = {
  // Core Palette (from reference visual system)
  accent: '#30ACFF',       // Calm Steam Sky Blue (Primary interactive highlight)
  ocean: '#5A81B1',        // Muted Steel Blue (Secondary accent & subtle labels)
  primary: '#26456D',      // Deep Slate Navy (Secondary filled surfaces & pills)
  slate: '#26456D',        // Slate Navy
  textLight: '#F0F5FA',    // Soft Off-White (High readability, low glare)

  // Soft Layered Navy Surfaces (No harsh pitch black, no noisy borders)
  bgDark: '#0E1B2B',       // Primary Canvas Background
  bgCard: '#152840',       // Primary Elevated Card Surface
  bgCardHover: '#1C3554',  // Active / Pressed / Highlighted Surface
  bgCardSubtle: '#112136', // Inset / Secondary Metric Surface

  // Ultra-Soft Separators (Low contrast, low eye fatigue)
  borderSubtle: 'rgba(90, 129, 177, 0.16)',
  borderSoft: 'rgba(90, 129, 177, 0.28)',
  borderActive: 'rgba(48, 172, 255, 0.45)',

  // Gentle Translucent Tints
  accentSoft: 'rgba(48, 172, 255, 0.13)',
  oceanSoft: 'rgba(90, 129, 177, 0.16)',
  primarySoft: 'rgba(38, 69, 109, 0.35)',
  successSoft: 'rgba(68, 173, 49, 0.14)',
  warningSoft: 'rgba(236, 161, 31, 0.14)',
  dangerSoft: 'rgba(220, 60, 60, 0.14)',
  slateSoft: 'rgba(38, 69, 109, 0.30)',

  // Semantic Accents (Exact palette tokens)
  success: '#44AD31',      // Calm Green
  warning: '#ECA11F',      // Warm Amber
  danger: '#DC3C3C',       // Clean Crimson
  info: '#30ACFF',         // Sky Blue

  // Typography Hierarchy
  textPrimary: '#F0F5FA',
  textSecondary: '#9AB4D2',
  textMuted: '#5A81B1',
};

export const GRADIENTS = {
  primary: ['#26456D', '#152840'],
  accent: ['#30ACFF', '#5A81B1'],
  cardGlow: ['#1C3554', '#152840'],
  softDark: ['#152840', '#0E1B2B'],
};
