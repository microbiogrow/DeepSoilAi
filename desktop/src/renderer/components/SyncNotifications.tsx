import React, { useState, useEffect } from 'react';
import Toast from './common/Toast';
import QuotaExceededModal from './QuotaExceededModal';

/**
 * SyncNotifications - Handles UI notifications for sync events
 * 
 * Listens for account-switched and quota-exceeded events from main process
 * and displays appropriate UI (toasts, modals) to the user.
 * 
 * Drop this component into Layout or App root.
 */
const SyncNotifications: React.FC = () => {
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' | 'warning' } | null>(null);
  const [quotaModal, setQuotaModal] = useState<{
    message: string;
    currentCount?: number;
    maxAllowed?: number;
    upgradeUrl: string;
  } | null>(null);

  useEffect(() => {
    const anyWindow: any = window;

    // Listen for account switch notifications
    const unsubAccountSwitched = anyWindow?.electronAPI?.onAccountSwitched?.(
      (info: { previousEmail: string; currentEmail: string; message: string }) => {
        console.log('🔄 Account switched:', info.message);
        setToast({
          message: `Switched to ${info.currentEmail}`,
          type: 'info',
        });
        
        // Auto-dismiss after 5 seconds
        setTimeout(() => setToast(null), 5000);
      }
    );

    // Listen for quota exceeded notifications
    const unsubQuotaExceeded = anyWindow?.electronAPI?.onQuotaExceeded?.(
      (info: { error?: string; message: string; currentCount?: number; maxAllowed?: number; upgradeUrl: string }) => {
        console.warn('⚠️ Quota exceeded:', info.message);
        setQuotaModal({
          message: info.message,
          currentCount: info.currentCount,
          maxAllowed: info.maxAllowed,
          upgradeUrl: info.upgradeUrl,
        });
      }
    );

    return () => {
      // Cleanup listeners if available
      if (unsubAccountSwitched) unsubAccountSwitched();
      if (unsubQuotaExceeded) unsubQuotaExceeded();
    };
  }, []);

  return (
    <>
      {/* Toast Notification */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      {/* Quota Exceeded Modal */}
      {quotaModal && (
        <QuotaExceededModal
          isOpen={true}
          onClose={() => setQuotaModal(null)}
          message={quotaModal.message}
          currentCount={quotaModal.currentCount}
          maxAllowed={quotaModal.maxAllowed}
          upgradeUrl={quotaModal.upgradeUrl}
        />
      )}
    </>
  );
};

export default SyncNotifications;
