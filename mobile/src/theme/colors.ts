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

  background: '#0B1210',
  surface: '#16251B',
  surfaceVariant: '#1F3327',

  text: '#E7F0E7',
  textSecondary: '#A8B9AA',
  textMuted: '#7C8E80',

  border: '#2A3D32',
  divider: '#213329',

  error: '#E57373',
  warning: '#FFB74D',
  success: '#81C784',
  info: '#64B5F6',

  white: '#FFFFFF',
  black: '#000000',
  transparent: 'transparent',

  // Stage-specific colors
  stageNew: '#B0BEC5',
  stagePrep: '#64B5F6',
  stageActive: '#81C784',
  stagePreCook: '#FFB74D',
  stageThermophilic: '#FF7043',
  stageMesophilic: '#BA68C8',
  stageMaturation: '#A1887F',
  stageFinished: '#66BB6A',
} as const;

export type ColorKey = keyof typeof colors;
