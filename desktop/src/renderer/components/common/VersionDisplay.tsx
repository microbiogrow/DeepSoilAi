import React, { useState, useEffect } from 'react';

interface AppInfo {
  version: string;
  appName: string;
  electronVersion: string;
  nodeVersion: string;
  platform: string;
  arch: string;
}

const VersionDisplay: React.FC = () => {
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);

  useEffect(() => {
    const fetchAppInfo = async () => {
      if (window.electron?.appInfo) {
        const info = await window.electron.appInfo.getInfo();
        setAppInfo(info);
      }
    };

    fetchAppInfo();
  }, []);

  if (!appInfo) return null;

  return (
    <div className="version-display text-xs text-gray-500 py-1 px-2">
      <p>Version {appInfo.version}</p>
    </div>
  );
};

export default VersionDisplay;
