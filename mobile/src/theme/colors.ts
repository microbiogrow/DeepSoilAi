/**
 * DeepSoilAI color palette.
 * Primary green: #1A4D2E (deep forest green)
 */

export const colors = {
  primary: '#1A4D2E',
  primaryLight: '#2D7A46',
  primaryDark: '#0F2E1B',

  secondary: '#F5A623', // warm amber/accent
  secondaryLight: '#F7C15E',

  background: '#FAFBF9',
  surface: '#FFFFFF',
  surfaceVariant: '#F0F4EF',

  text: '#1C1C1C',
  textSecondary: '#5C6B5E',
  textMuted: '#8A9A8C',

  border: '#DDE5DC',
  divider: '#EBF0EA',

  error: '#D32F2F',
  warning: '#ED6C02',
  success: '#2E7D32',
  info: '#0288D1',

  white: '#FFFFFF',
  black: '#000000',
  transparent: 'transparent',

  // Stage-specific colors
  stageNew: '#90A4AE',
  stagePrep: '#42A5F5',
  stageActive: '#66BB6A',
  stagePreCook: '#FFA726',
  stageThermophilic: '#EF5350',
  stageMesophilic: '#AB47BC',
  stageMaturation: '#8D6E63',
  stageFinished: '#43A047',
} as const;

export type ColorKey = keyof typeof colors;
