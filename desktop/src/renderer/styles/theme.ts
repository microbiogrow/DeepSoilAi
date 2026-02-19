export interface Theme {
  name: string;
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    background: {
      primary: string;
      secondary: string;
      tertiary: string;
    };
    surface: {
      primary: string;
      secondary: string;
      tertiary: string;
    };
    text: {
      primary: string;
      secondary: string;
      tertiary: string;
      inverse: string;
    };
    border: {
      primary: string;
      secondary: string;
    };
    status: {
      success: string;
      warning: string;
      error: string;
      info: string;
    };
  };
  spacing: {
    xs: string;
    sm: string;
    md: string;
    lg: string;
    xl: string;
    xxl: string;
  };
  borderRadius: {
    sm: string;
    md: string;
    lg: string;
    xl: string;
  };
  shadows: {
    sm: string;
    md: string;
    lg: string;
    xl: string;
  };
}

export const darkTheme: Theme = {
  name: 'dark',
  colors: {
    primary: '#3B82F6', // Blue
    secondary: '#8B5CF6', // Purple
    accent: '#10B981', // Green
    background: {
      primary: '#1a1a1a', // Charcoal
      secondary: '#242424', // Gunmetal
      tertiary: '#2e2e2e', // Light Gunmetal
    },
    surface: {
      primary: '#242424', // Gunmetal
      secondary: '#2e2e2e', // Light Gunmetal
      tertiary: '#383838', // Medium Gray
    },
    text: {
      primary: '#F8FAFC', // Slate 50
      secondary: '#CBD5E1', // Slate 300
      tertiary: '#94A3B8', // Slate 400
      inverse: '#1a1a1a', // Charcoal
    },
    border: {
      primary: '#3a3a3a', // Dark Gray
      secondary: '#4a4a4a', // Medium Dark Gray
    },
    status: {
      success: '#10B981', // Green
      warning: '#F59E0B', // Amber
      error: '#EF4444', // Red
      info: '#3B82F6', // Blue
    },
  },
  spacing: {
    xs: '0.25rem',
    sm: '0.5rem',
    md: '1rem',
    lg: '1.5rem',
    xl: '2rem',
    xxl: '3rem',
  },
  borderRadius: {
    sm: '0.25rem',
    md: '0.5rem',
    lg: '0.75rem',
    xl: '1rem',
  },
  shadows: {
    sm: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
    md: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
    lg: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
    xl: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
  },
};

export const lightTheme: Theme = {
  name: 'light',
  colors: {
    primary: '#3B82F6', // Blue
    secondary: '#8B5CF6', // Purple
    accent: '#10B981', // Green
    background: {
      primary: '#FFFFFF', // White
      secondary: '#F8FAFC', // Slate 50
      tertiary: '#F1F5F9', // Slate 100
    },
    surface: {
      primary: '#FFFFFF', // White
      secondary: '#F8FAFC', // Slate 50
      tertiary: '#F1F5F9', // Slate 100
    },
    text: {
      primary: '#0F172A', // Slate 900
      secondary: '#475569', // Slate 600
      tertiary: '#64748B', // Slate 500
      inverse: '#FFFFFF', // White
    },
    border: {
      primary: '#E2E8F0', // Slate 200
      secondary: '#CBD5E1', // Slate 300
    },
    status: {
      success: '#10B981', // Green
      warning: '#F59E0B', // Amber
      error: '#EF4444', // Red
      info: '#3B82F6', // Blue
    },
  },
  spacing: {
    xs: '0.25rem',
    sm: '0.5rem',
    md: '1rem',
    lg: '1.5rem',
    xl: '2rem',
    xxl: '3rem',
  },
  borderRadius: {
    sm: '0.25rem',
    md: '0.5rem',
    lg: '0.75rem',
    xl: '1rem',
  },
  shadows: {
    sm: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
    md: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
    lg: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
    xl: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
  },
};

export const themes = {
  dark: darkTheme,
  light: lightTheme,
};

export type ThemeName = keyof typeof themes; 