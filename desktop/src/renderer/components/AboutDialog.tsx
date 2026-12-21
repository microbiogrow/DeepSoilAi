import React, { useState, useEffect } from 'react';

interface AboutDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

interface AppInfo {
  version: string;
  appName: string;
  electronVersion: string;
  nodeVersion: string;
  platform: string;
  arch: string;
}

const AboutDialog: React.FC<AboutDialogProps> = ({ isOpen, onClose }) => {
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);

  useEffect(() => {
    const fetchAppInfo = async () => {
      if (window.electron?.appInfo) {
        const info = await window.electron.appInfo.getInfo();
        setAppInfo(info);
      }
    };

    if (isOpen) {
      fetchAppInfo();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-80 max-w-md">
        <div className="flex flex-col items-center mb-4">
          <h2 className="text-xl font-bold mb-4">About MBG GrowLab</h2>
          
          {/* App logo placeholder */}
          <div className="w-24 h-24 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center mb-4">
            <span className="text-3xl">🔬</span>
          </div>
          
          {appInfo ? (
            <div className="text-center">
              <p className="font-bold text-lg">{appInfo.appName}</p>
              <p className="text-xs italic text-gray-500 dark:text-gray-500 mb-1">Put some Know in your Grow!</p>
              <p className="text-gray-600 dark:text-gray-400">Version {appInfo.version}</p>
              
              <div className="mt-4 text-left text-sm">
                <p><span className="font-medium">Electron:</span> {appInfo.electronVersion}</p>
                <p><span className="font-medium">Node:</span> {appInfo.nodeVersion}</p>
                <p><span className="font-medium">Platform:</span> {appInfo.platform}</p>
                <p><span className="font-medium">Architecture:</span> {appInfo.arch}</p>
              </div>
              
              <p className="mt-4 text-xs text-gray-500 dark:text-gray-400">
                © {new Date().getFullYear()} Micro Bio Grow LLC. All rights reserved.
              </p>
            </div>
          ) : (
            <p>Loading application information...</p>
          )}
        </div>
        
        <div className="flex justify-end">
          <button 
            onClick={onClose}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default AboutDialog;
