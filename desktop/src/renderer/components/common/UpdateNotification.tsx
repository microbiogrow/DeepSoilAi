import React, { useState, useEffect } from 'react';

interface UpdateNotificationProps {
  onClose?: () => void;
  onUpdate?: () => void;
}

/**
 * UpdateNotification component
 * This component displays update notifications when a new version is available
 */
const UpdateNotification: React.FC<UpdateNotificationProps> = ({ onClose, onUpdate }) => {
  const [updateStatus, setUpdateStatus] = useState<{
    updateAvailable: boolean;
    updateDownloaded: boolean;
  } | null>(null);
  
  const [isVisible, setIsVisible] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  
  useEffect(() => {
    // Check if electron API is available (won't be in development)
    if (!window.electron?.updates) {
      return;
    }
    
    // Get current update status
    const checkStatus = async () => {
      try {
        if (window.electron?.updates) {
          const status = await window.electron.updates.getUpdateStatus();
          setUpdateStatus(status);
          setIsVisible(status.updateAvailable);
        }
      } catch (error) {
        console.error('Error checking update status:', error);
      }
    };
    
    // Listen for update events
    const setupListeners = () => {
      if (!window.electron?.updates) return;
      
      window.electron.updates.onUpdateAvailable((info: any) => {
        setUpdateStatus(prev => ({ ...prev, updateAvailable: true } as any));
        setIsVisible(true);
      });
      
      window.electron.updates.onUpdateDownloaded((info: any) => {
        setUpdateStatus(prev => ({ ...prev, updateDownloaded: true } as any));
        setIsDownloading(false);
      });
      
      window.electron.updates.onDownloadProgress((progressObj: any) => {
        setDownloadProgress(progressObj.percent || 0);
      });
    };
    
    checkStatus();
    setupListeners();
    
    // Check for updates periodically
    const intervalId = setInterval(checkStatus, 30 * 60 * 1000); // 30 minutes
    
    return () => {
      clearInterval(intervalId);
    };
  }, []);
  
  // Handle update installation
  const handleUpdate = async () => {
    if (!window.electron?.updates) return;
    
    if (updateStatus?.updateDownloaded) {
      // Install the update
      try {
        await window.electron.updates.installUpdate();
        if (onUpdate) onUpdate();
      } catch (error) {
        console.error('Error installing update:', error);
      }
    } else {
      // Start the download
      try {
        setIsDownloading(true);
        await window.electron.updates.downloadUpdate();
      } catch (error) {
        console.error('Error downloading update:', error);
        setIsDownloading(false);
      }
    }
  };
  
  // Handle closing the notification
  const handleClose = () => {
    setIsVisible(false);
    if (onClose) onClose();
  };
  
  // Don't render if no update or notification is hidden
  if (!updateStatus?.updateAvailable || !isVisible) {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 bg-white dark:bg-gray-800 shadow-lg rounded-lg p-4 max-w-sm">
      <div className="flex items-start">
        <div className="flex-shrink-0 pt-0.5">
          {updateStatus.updateDownloaded ? (
            <span role="img" aria-label="Ready" className="text-xl">✅</span>
          ) : (
            <span role="img" aria-label="Update" className="text-xl">🔄</span>
          )}
        </div>
        
        <div className="ml-3 w-0 flex-1">
          <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
            {updateStatus.updateDownloaded
              ? 'Update Ready to Install'
              : 'New Version Available'}
          </p>
          
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            {updateStatus.updateDownloaded
              ? 'The update has been downloaded and is ready to install.'
              : 'A new version is available. Would you like to download it?'}
          </p>
          
          {isDownloading && (
            <div className="mt-2">
              <div className="w-full bg-gray-200 rounded-full h-2.5 dark:bg-gray-700">
                <div className="bg-blue-600 h-2.5 rounded-full" style={{ width: `${downloadProgress}%` }}></div>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                Downloading: {Math.round(downloadProgress)}%
              </p>
            </div>
          )}
          
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={handleUpdate}
              disabled={isDownloading}
              className={`px-3 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 ${
                isDownloading ? 'opacity-50 cursor-not-allowed' : ''
              }`}
            >
              {updateStatus.updateDownloaded
                ? 'Install Now'
                : isDownloading
                  ? 'Downloading...'
                  : 'Download'}
            </button>
            
            <button
              type="button"
              onClick={handleClose}
              className="px-3 py-1.5 text-xs font-medium text-gray-700 dark:text-gray-200 bg-transparent hover:bg-gray-100 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 rounded-md"
            >
              {updateStatus.updateDownloaded ? 'Later' : 'Ignore'}
            </button>
          </div>
        </div>
        
        <div className="ml-4 flex-shrink-0 flex">
          <button
            className="bg-white dark:bg-gray-800 rounded-md inline-flex text-gray-400 hover:text-gray-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            onClick={handleClose}
          >
            <span className="sr-only">Close</span>
            <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path
                fillRule="evenodd"
                d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                clipRule="evenodd"
              />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
};

export default UpdateNotification;
