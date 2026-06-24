import React, { useEffect, useState } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import CameraSettingsComponent from '../components/CameraSettings';
import StorageSettings from '../components/StorageSettings';
import EquipmentSettingsPanel from '../components/EquipmentSettingsPanel';
import AccountPanel from '../components/AccountPanel';
import ApiKeyManager from '../components/ApiKeyManager';
import ConnectedFarms from '../components/ConnectedFarms';

const Settings: React.FC = () => {
  const { theme, toggleTheme, themeName } = useTheme();
  const getTabFromUrl = (): 'camera' | 'general' | 'storage' | 'api-keys' => {
    try {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get('tab');
      if (tab === 'camera' || tab === 'general' || tab === 'storage' || tab === 'api-keys') return tab;
    } catch {}
    return 'camera';
  };
  const [activeTab, setActiveTab] = useState<'camera' | 'general' | 'storage' | 'api-keys'>(getTabFromUrl);
  const [microscopeSettings, setMicroscopeSettings] = useState<any>({});
  const anyWindow = window as any;
  const [apiKeyPresent, setApiKeyPresent] = useState<boolean>(false);
  const [apiKeyInput, setApiKeyInput] = useState<string>('');
  const [apiKeyStatus, setApiKeyStatus] = useState<string>('');

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        if (anyWindow?.electronAPI?.getApiKeyPresent) {
          const r = await anyWindow.electronAPI.getApiKeyPresent();
          if (mounted) setApiKeyPresent(Boolean(r?.keyPresent));
        }
      } catch {
        if (mounted) setApiKeyPresent(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  const tabs = [
    { id: 'camera', label: 'Camera', icon: '📷' },
    { id: 'general', label: 'General', icon: '⚙️' },
    { id: 'storage', label: 'Storage', icon: '💾' },
    { id: 'api-keys', label: 'API Keys', icon: '🔑' },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold" style={{ color: theme.colors.text.primary }}>
          Settings
        </h1>
        <p className="mt-2" style={{ color: theme.colors.text.secondary }}>
          Configure application settings, camera connections, and preferences.
        </p>
      </div>

      {/* Settings Tabs */}
      <div 
        className="rounded-lg shadow-sm border"
        style={{ 
          backgroundColor: theme.colors.surface.primary,
          borderColor: theme.colors.border.primary
        }}
      >
        {/* Tab Navigation */}
        <div className="flex border-b" style={{ borderColor: theme.colors.border.primary }}>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center space-x-2 px-6 py-4 text-sm font-medium transition-colors ${
                activeTab === tab.id
                  ? 'border-b-2 border-blue-500 text-blue-600'
                  : 'hover:bg-gray-50'
              }`}
              style={{
                color: activeTab === tab.id ? '#3b82f6' : theme.colors.text.secondary
              }}
            >
              <span>{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className="p-6">
          {activeTab === 'camera' && (
            <div>
              <h2 className="text-xl font-semibold mb-4" style={{ color: theme.colors.text.primary }}>
                Camera Configuration
              </h2>
              <p className="mb-6" style={{ color: theme.colors.text.secondary }}>
                Configure your microscope camera connections and settings. Once connected here, your camera will be available for capture operations.
              </p>
              <CameraSettingsComponent />
              {/* Microscope / Equipment Settings (unified with Dashboard equipment) */}
              <div className="mt-8">
                <h2 className="text-xl font-semibold mb-3" style={{ color: theme.colors.text.primary }}>
                  Microscope Equipment
                </h2>
                <p className="mb-4 text-sm" style={{ color: theme.colors.text.secondary }}>
                  Configure microscope and camera make/model, objectives, and slide/coverslip defaults. These act as global defaults and stamp into new samples, slides, frames, and media.
                </p>
                <div className="rounded-lg border p-3" style={{ backgroundColor: theme.colors.surface.secondary, borderColor: theme.colors.border.primary }}>
                  <EquipmentSettingsPanel />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'general' && (
            <div className="space-y-6">
              <h2 className="text-xl font-semibold" style={{ color: theme.colors.text.primary }}>
                General Settings
              </h2>
              {/* Account Management */}
              <div 
                className="p-4 rounded-lg border"
                style={{ 
                  backgroundColor: theme.colors.surface.secondary,
                  borderColor: theme.colors.border.primary
                }}
              >
                <h3 className="text-lg font-medium mb-3" style={{ color: theme.colors.text.primary }}>
                  Account
                </h3>
                <AccountPanel />
              </div>
              
              {/* Theme Settings */}
              <div 
                className="p-4 rounded-lg border"
                style={{ 
                  backgroundColor: theme.colors.surface.secondary,
                  borderColor: theme.colors.border.primary
                }}
              >
                <h3 className="text-lg font-medium mb-3" style={{ color: theme.colors.text.primary }}>
                  Appearance
                </h3>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium" style={{ color: theme.colors.text.primary }}>
                      Theme
                    </p>
                    <p className="text-sm" style={{ color: theme.colors.text.secondary }}>
                      Choose between light and dark theme
                    </p>
                  </div>
                  <button
                    onClick={toggleTheme}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      themeName === 'dark' ? 'bg-blue-600' : 'bg-gray-200'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        themeName === 'dark' ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
                <p className="text-sm mt-2" style={{ color: theme.colors.text.secondary }}>
                  Current theme: <span className="font-medium capitalize">{themeName}</span>
                </p>
              </div>

              {/* Application Settings */}
              <div 
                className="p-4 rounded-lg border"
                style={{ 
                  backgroundColor: theme.colors.surface.secondary,
                  borderColor: theme.colors.border.primary
                }}
              >
                <h3 className="text-lg font-medium mb-3" style={{ color: theme.colors.text.primary }}>
                  Application
                </h3>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium" style={{ color: theme.colors.text.primary }}>
                        Auto-save captures
                      </p>
                      <p className="text-sm" style={{ color: theme.colors.text.secondary }}>
                        Automatically save captured images and videos
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      defaultChecked
                      className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                    />
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium" style={{ color: theme.colors.text.primary }}>
                        Grid overlay
                      </p>
                      <p className="text-sm" style={{ color: theme.colors.text.secondary }}>
                        Show grid overlay on camera preview
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      defaultChecked
                      className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'storage' && (
            <StorageSettings />
          )}

          {activeTab === 'api-keys' && (
            <div>
              <h2 className="text-xl font-semibold mb-4" style={{ color: theme.colors.text.primary }}>
                API Keys &amp; Farm Connections
              </h2>
              <p className="mb-6 text-sm" style={{ color: theme.colors.text.secondary }}>
                Manage all API keys in one place: your lab&apos;s cloud sync authorization, your personal API keys, and connected farmer accounts.
              </p>

              {/* Lab Cloud Sync Key */}
              <div 
                className="p-4 rounded-lg border mb-6"
                style={{ 
                  backgroundColor: theme.colors.surface.secondary,
                  borderColor: theme.colors.border.primary
                }}
              >
                <h3 className="text-lg font-medium mb-2" style={{ color: theme.colors.text.primary }}>
                  🏢 Lab Cloud Sync Key
                </h3>
                <p className="text-sm mb-3" style={{ color: theme.colors.text.secondary }}>
                  A provisioned key that authorizes this desktop app to sync with the cloud backend.
                  Stored securely in macOS Keychain.
                  <span className="ml-2 px-1.5 py-0.5 rounded text-xs font-medium" style={{
                    backgroundColor: apiKeyPresent ? '#dcfce7' : '#fee2e2',
                    color: apiKeyPresent ? '#166534' : '#991b1b',
                  }}>
                    {apiKeyPresent ? '✓ Configured' : '✗ Not set'}
                  </span>
                </p>
                <div className="flex items-center space-x-3">
                  <input
                    type="password"
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    placeholder={apiKeyPresent ? '•••••••••••••••• (key is set)' : 'Enter API key (e.g., dsa_pk_live_...)'}
                    className="flex-1 rounded border px-3 py-2"
                    style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary, backgroundColor: theme.colors.surface.primary }}
                  />
                  <button
                    onClick={async () => {
                      setApiKeyStatus('');
                      const key = apiKeyInput.trim();
                      if (!key) { setApiKeyStatus('Please enter a key'); return; }
                      try {
                        // Apply key immediately (works even without Keychain)
                        if (anyWindow?.electronAPI?.setApiKey) {
                          const r = await anyWindow.electronAPI.setApiKey(key);
                          if (!r?.ok) { setApiKeyStatus(r?.error || 'Failed to apply key'); return; }
                        } else {
                          setApiKeyStatus('Bridge unavailable');
                          return;
                        }
                        setApiKeyPresent(true);
                        setApiKeyInput('');
                        setApiKeyStatus('Key applied');
                        // Persist to Keychain as best-effort (may fail in some environments)
                        try {
                          if (anyWindow?.electronAPI?.storeApiKey) {
                            const sr = await anyWindow.electronAPI.storeApiKey(key);
                            if (sr?.ok) {
                              setApiKeyStatus('Key saved to Keychain');
                            }
                          }
                        } catch {
                          setApiKeyStatus('Key applied (Keychain save skipped)');
                        }
                      } catch (e: any) {
                        setApiKeyStatus(e?.message || 'Error applying key');
                      }
                    }}
                    className="px-4 py-2 rounded bg-blue-600 text-white text-sm font-medium"
                  >
                    Save
                  </button>
                  <button
                    onClick={async () => {
                      setApiKeyStatus('');
                      try {
                        if (anyWindow?.electronAPI?.removeApiKey) {
                          const r = await anyWindow.electronAPI.removeApiKey();
                          if (r?.ok) {
                            setApiKeyPresent(false);
                            setApiKeyInput('');
                            setApiKeyStatus('Key removed');
                          } else {
                            setApiKeyStatus(r?.error || 'Failed to remove');
                          }
                        } else {
                          setApiKeyStatus('Bridge unavailable');
                        }
                      } catch (e: any) {
                        setApiKeyStatus(e?.message || 'Error removing key');
                      }
                    }}
                    className="px-4 py-2 rounded border text-sm"
                    style={{ color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                  >
                    Remove
                  </button>
                </div>
                {apiKeyStatus && (
                  <p className="text-xs mt-2" style={{ color: theme.colors.text.secondary }}>
                    {apiKeyStatus}
                  </p>
                )}
              </div>

              {/* Two-column: Lab Key (read-only) | Connected Farms (add/manage) */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="p-4 rounded border" style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.secondary }}>
                  <h3 className="text-base font-semibold mb-3" style={{ color: theme.colors.text.primary }}>
                    🔑 Your Keys
                  </h3>
                  <p className="text-xs mb-3" style={{ color: theme.colors.text.secondary }}>
                    Keys generated on the cloud web app. Manage and revoke here.
                  </p>
                  <ApiKeyManager />
                </div>
                <div className="p-4 rounded border" style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.secondary }}>
                  <h3 className="text-base font-semibold mb-3" style={{ color: theme.colors.text.primary }}>
                    🌾 Connected Farms
                  </h3>
                  <ConnectedFarms />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Settings; 