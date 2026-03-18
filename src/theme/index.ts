// src/theme/index.ts
// Sistema de tema com suporte a claro e escuro
// Use useTheme() nos componentes para cores reativas ao tema ativo

import { useContext } from 'react';
import { ThemeContext } from '../context/ThemeContext';

// ─────────────────────────────────────────────
// TEMA CLARO
// ─────────────────────────────────────────────
export const LightColors = {
  primary:      '#FFD54F',
  primaryDark:  '#FFC107',
  primaryLight: '#FFF8E1',

  background: '#FFFFFF',
  surface:    '#FAFAFA',
  cardBg:     '#FFFFFF',
  cardDark:   '#1A1A1A',

  textPrimary:   '#1A1A1A',
  textSecondary: '#666666',
  textMuted:     '#999999',
  textInverse:   '#FFFFFF',
  textOnCard:    '#FFFFFF',

  despesa:      '#E74C3C',
  despesaLight: '#FDEDEC',
  renda:        '#27AE60',
  rendaLight:   '#EAFAF1',

  border:       '#EFEFEF',
  borderStrong: '#E0E0E0',
  divider:      '#F5F5F5',

  shadow:       'rgba(0,0,0,0.06)',
  shadowMedium: 'rgba(0,0,0,0.10)',
  overlay:      'rgba(0,0,0,0.4)',

  cat_compras:     '#8E44AD',
  cat_comida:      '#E67E22',
  cat_mercado:     '#27AE60',
  cat_transporte:  '#2980B9',
  cat_combustivel: '#D35400',
  cat_casa:        '#16A085',
  cat_saude:       '#E74C3C',
  cat_lazer:       '#9B59B6',
  cat_contas:      '#2C3E50',
  cat_renda:       '#27AE60',
  cat_outros:      '#95A5A6',
} as const;

// ─────────────────────────────────────────────
// TEMA ESCURO — totalmente consistente
// ─────────────────────────────────────────────
export const DarkColors = {
  primary:      '#c9a227',
  primaryDark:  '#a8841a',
  primaryLight: '#2a2410',

  background: '#0f0f0d',
  surface:    '#1a1a16',
  cardBg:     '#1f1f1a',
  cardDark:   '#252520',

  textPrimary:   '#f0edd8',
  textSecondary: '#8a8878',
  textMuted:     '#555548',
  textInverse:   '#0f0f0d',
  textOnCard:    '#f0edd8',

  despesa:      '#e05c4a',
  despesaLight: '#2a1510',
  renda:        '#4caf7a',
  rendaLight:   '#0f2018',

  border:       '#2a2a24',
  borderStrong: '#3a3a30',
  divider:      '#1f1f1a',

  shadow:       'rgba(0,0,0,0.5)',
  shadowMedium: 'rgba(0,0,0,0.7)',
  overlay:      'rgba(0,0,0,0.75)',

  cat_compras:     '#9B59B6',
  cat_comida:      '#E67E22',
  cat_mercado:     '#2ecc71',
  cat_transporte:  '#3498DB',
  cat_combustivel: '#E67E22',
  cat_casa:        '#1ABC9C',
  cat_saude:       '#e05c4a',
  cat_lazer:       '#9B59B6',
  cat_contas:      '#7F8C8D',
  cat_renda:       '#2ecc71',
  cat_outros:      '#636363',
} as const;

export type AppColors = typeof LightColors;

// ─────────────────────────────────────────────
// HOOK — use em qualquer componente
// ─────────────────────────────────────────────
export function useTheme() {
  const ctx = useContext(ThemeContext);
  return {
    isDark: ctx.isDark,
    toggleTheme: ctx.toggleTheme,
    Colors: ctx.isDark ? DarkColors : LightColors,
  };
}

// Colors estático para compatibilidade com imports diretos
// (será sobrescrito pelo useTheme nos componentes)
export const Colors = LightColors;

// ─────────────────────────────────────────────
// TOKENS FIXOS
// ─────────────────────────────────────────────
export const Spacing = {
  xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48,
} as const;

export const FontSize = {
  xs: 11, sm: 13, md: 15, lg: 17, xl: 20,
  xxl: 26, xxxl: 32, display: 40,
} as const;

export const FontWeight = {
  regular:   '400' as const,
  medium:    '500' as const,
  semiBold:  '600' as const,
  bold:      '700' as const,
  extraBold: '800' as const,
};

export const BorderRadius = {
  sm: 8, md: 12, lg: 16, xl: 24, full: 999,
} as const;

export const Shadow = {
  sm: {
    shadowColor: 'rgba(0,0,0,0.12)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1, shadowRadius: 4, elevation: 2,
  },
  md: {
    shadowColor: 'rgba(0,0,0,0.18)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1, shadowRadius: 8, elevation: 4,
  },
  lg: {
    shadowColor: 'rgba(0,0,0,0.24)',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1, shadowRadius: 16, elevation: 8,
  },
} as const;
