import React from 'react';
import { useTheme } from '../contexts/ThemeContext';

interface QuotaExceededModalProps {
  isOpen: boolean;
  onClose: () => void;
  message: string;
  currentCount?: number;
  maxAllowed?: number;
  upgradeUrl: string;
}

const QuotaExceededModal: React.FC<QuotaExceededModalProps> = ({
  isOpen,
  onClose,
  message,
  currentCount,
  maxAllowed,
  upgradeUrl,
}) => {
  const { theme } = useTheme();

  if (!isOpen) return null;

  const handleUpgrade = () => {
    // Open upgrade URL in external browser
    if ((window as any).electronAPI?.openExternalUrl) {
      (window as any).electronAPI.openExternalUrl(upgradeUrl);
    } else {
      window.open(upgradeUrl, '_blank');
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div
        className="bg-white rounded-lg p-6 w-full max-w-md mx-4 shadow-xl"
        style={{ backgroundColor: theme.colors.surface.primary }}
      >
        {/* Header */}
        <div className="flex items-center gap-3 mb-4">
          <div className="flex-shrink-0 w-12 h-12 rounded-full bg-orange-100 flex items-center justify-center">
            <span className="text-2xl">⚠️</span>
          </div>
          <div>
            <h2 className="text-xl font-semibold" style={{ color: theme.colors.text.primary }}>
              Sample Limit Reached
            </h2>
            <p className="text-sm" style={{ color: theme.colors.text.secondary }}>
              Free tier quota exceeded
            </p>
          </div>
        </div>

        {/* Message */}
        <div
          className="bg-orange-50 border border-orange-200 rounded-lg p-4 mb-4"
          style={{
            backgroundColor: theme.name === 'dark' ? '#3b2816' : '#fff7ed',
            borderColor: theme.name === 'dark' ? '#d97706' : '#fed7aa',
          }}
        >
          <p style={{ color: theme.colors.text.primary }}>{message}</p>
          {currentCount !== undefined && maxAllowed !== undefined && (
            <div className="mt-2 text-sm font-medium" style={{ color: theme.colors.text.secondary }}>
              Usage: {currentCount} / {maxAllowed} samples
            </div>
          )}
        </div>

        {/* Benefits */}
        <div className="mb-6">
          <p className="text-sm font-medium mb-2" style={{ color: theme.colors.text.primary }}>
            Upgrade to unlock:
          </p>
          <ul className="space-y-1 text-sm" style={{ color: theme.colors.text.secondary }}>
            <li className="flex items-center gap-2">
              <span className="text-green-500">✓</span>
              <span>Unlimited samples</span>
            </li>
            <li className="flex items-center gap-2">
              <span className="text-green-500">✓</span>
              <span>Priority cloud sync</span>
            </li>
            <li className="flex items-center gap-2">
              <span className="text-green-500">✓</span>
              <span>Advanced analytics</span>
            </li>
            <li className="flex items-center gap-2">
              <span className="text-green-500">✓</span>
              <span>Team collaboration</span>
            </li>
          </ul>
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 rounded-lg border transition-colors"
            style={{
              backgroundColor: theme.colors.surface.secondary,
              borderColor: theme.colors.border.primary,
              color: theme.colors.text.secondary,
            }}
          >
            Maybe Later
          </button>
          <button
            onClick={handleUpgrade}
            className="flex-1 px-4 py-2 rounded-lg font-medium transition-colors"
            style={{
              backgroundColor: '#3b82f6',
              color: 'white',
            }}
          >
            Upgrade Now
          </button>
        </div>

        {/* Fine print */}
        <p className="mt-4 text-xs text-center" style={{ color: theme.colors.text.tertiary }}>
          You can continue using DeepSoilAI Desktop offline with your existing samples
        </p>
      </div>
    </div>
  );
};

export default QuotaExceededModal;
