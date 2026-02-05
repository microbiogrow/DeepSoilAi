import * as React from 'react';
import { useTheme } from '../theme/ThemeContext';

export interface ModalProps {
  open: boolean;
  title?: string;
  onClose: () => void;
  children: React.ReactNode;
  actions?: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({ open, title, onClose, children, actions }) => {
  const theme = useTheme();

  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && open) onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const overlayStyle: React.CSSProperties = {
    position: 'fixed',
    inset: 0,
    background: 'rgba(0,0,0,0.5)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  };

  const dialogStyle: React.CSSProperties = {
    background: theme.colors.surface.primary,
    color: theme.colors.text.primary,
    border: `1px solid ${theme.colors.border.primary}`,
    borderRadius: theme.radii.lg,
    boxShadow: `0 0 0 2px ${theme.colors.accent}22, 0 12px 24px rgba(0,0,0,0.25)`,
    width: 'min(520px, 92vw)',
    maxWidth: '92vw',
    padding: theme.spacing.lg,
  };

  const headerStyle: React.CSSProperties = {
    marginBottom: theme.spacing.md,
    fontSize: theme.typography.sizes.lg,
  };

  const footerStyle: React.CSSProperties = {
    marginTop: theme.spacing.md,
    display: 'flex',
    gap: theme.spacing.sm,
    justifyContent: 'flex-end',
  };

  function onOverlayClick(e: React.MouseEvent<HTMLDivElement>) {
    if (e.target === e.currentTarget) onClose();
  }

  return (
    <div style={overlayStyle} onClick={onOverlayClick}>
      <div role="dialog" aria-modal="true" aria-labelledby={title ? 'modal-title' : undefined} style={dialogStyle}>
        {title ? <div id="modal-title" style={headerStyle}>{title}</div> : null}
        <div>{children}</div>
        {actions ? <div style={footerStyle}>{actions}</div> : null}
      </div>
    </div>
  );
};
