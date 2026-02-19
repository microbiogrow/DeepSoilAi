import React from 'react';
import { useTheme } from '../../contexts/ThemeContext';

export interface ToastProps {
  message: string;
  type: 'success' | 'error' | 'info' | 'warning';
  onClose?: () => void;
}

const Toast: React.FC<ToastProps> = ({ message, type, onClose }) => {
  const { theme } = useTheme();

  const getColors = () => {
    switch (type) {
      case 'success':
        return { bg: '#163b1b', border: theme.colors.status.success };
      case 'error':
        return { bg: '#3b1616', border: theme.colors.status.error };
      case 'warning':
        return { bg: '#3b2816', border: '#d97706' };
      case 'info':
      default:
        return { bg: '#1f2937', border: '#3b82f6' };
    }
  };

  const colors = getColors();
  const icon = type === 'success' ? '✅' : type === 'error' ? '❌' : type === 'warning' ? '⚠️' : 'ℹ️';

  return (
    <div
      className="fixed bottom-6 right-6 px-4 py-3 rounded-lg shadow-lg border flex items-center gap-2 animate-slide-in"
      style={{
        backgroundColor: colors.bg,
        color: theme.colors.text.primary,
        borderColor: colors.border,
        zIndex: 1000,
        maxWidth: '400px',
      }}
      role="status"
      aria-live="polite"
    >
      <span className="text-lg">{icon}</span>
      <span className="flex-1">{message}</span>
      {onClose && (
        <button
          onClick={onClose}
          className="ml-2 text-gray-400 hover:text-white transition-colors"
          aria-label="Close"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      )}
    </div>
  );
};

export default Toast;
