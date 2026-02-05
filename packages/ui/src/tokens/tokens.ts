export const designTokens = {
  color: {
    primary: { value: '#3B82F6' },
    secondary: { value: '#8B5CF6' },
    accent: { value: '#10B981' },
    background: {
      primary: { value: '#1a1a1a' },
      secondary: { value: '#242424' },
      tertiary: { value: '#2e2e2e' },
    },
    surface: {
      primary: { value: '#242424' },
      secondary: { value: '#2e2e2e' },
      tertiary: { value: '#383838' },
    },
    text: {
      primary: { value: '#F8FAFC' },
      secondary: { value: '#CBD5E1' },
      tertiary: { value: '#94A3B8' },
      inverse: { value: '#1a1a1a' },
    },
    border: {
      primary: { value: '#3a3a3a' },
      secondary: { value: '#4a4a4a' },
    },
    status: {
      success: { value: '#10B981' },
      warning: { value: '#F59E0B' },
      error: { value: '#EF4444' },
      info: { value: '#3B82F6' },
    },
  },
  typography: {
    fontFamily: {
      value:
        'system-ui, -apple-system, Segoe UI, Roboto, Ubuntu, Cantarell, Noto Sans, Helvetica Neue, Arial, sans-serif',
    },
    sizes: {
      xs: { value: '0.75rem' },
      sm: { value: '0.875rem' },
      md: { value: '1rem' },
      lg: { value: '1.25rem' },
      xl: { value: '1.5rem' },
    },
    lineHeights: {
      tight: { value: '1.2' },
      normal: { value: '1.5' },
      relaxed: { value: '1.7' },
    },
  },
  spacing: {
    xs: { value: '0.25rem' },
    sm: { value: '0.5rem' },
    md: { value: '1rem' },
    lg: { value: '1.5rem' },
    xl: { value: '2rem' },
    xxl: { value: '3rem' },
  },
  radii: {
    sm: { value: '0.25rem' },
    md: { value: '0.5rem' },
    lg: { value: '0.75rem' },
    xl: { value: '1rem' },
  },
  shadows: {
    sm: { value: '0 1px 2px 0 rgba(0,0,0,0.05)' },
    md: {
      value:
        '0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -1px rgba(0,0,0,0.06)',
    },
    lg: {
      value:
        '0 10px 15px -3px rgba(0,0,0,0.1), 0 4px 6px -2px rgba(0,0,0,0.05)',
    },
    xl: {
      value:
        '0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -5px rgba(0,0,0,0.04)',
    },
  },
  breakpoints: {
    sm: { value: '640px' },
    md: { value: '768px' },
    lg: { value: '1024px' },
    xl: { value: '1280px' },
    ['2xl']: { value: '1536px' },
  },
};
