import React, { useEffect } from 'react';

// Remove the global declaration to avoid conflicts with existing types
export interface DebugInfo {
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  category: string;
  message: string;
  data?: string;
}

export class PackagedDebugger {
  private static instance: PackagedDebugger;
  private logs: DebugInfo[] = [];
  private maxLogs = 1000;

  static getInstance(): PackagedDebugger {
    if (!PackagedDebugger.instance) {
      PackagedDebugger.instance = new PackagedDebugger();
    }
    return PackagedDebugger.instance;
  }

  log(level: 'info' | 'warn' | 'error', category: string, message: string, data?: any) {
    const logEntry: DebugInfo = {
      timestamp: new Date().toISOString(),
      level,
      category,
      message,
      data: data ? JSON.stringify(data, null, 2) : undefined
    };
    
    this.logs.push(logEntry);
    
    if (this.logs.length > this.maxLogs) {
      this.logs = this.logs.slice(-this.maxLogs);
    }
    
    const prefix = `[${logEntry.timestamp}] [${category.toUpperCase()}]`;
    switch (level) {
      case 'error':
        console.error(`🔴 ${prefix}`, message, data);
        break;
      case 'warn':
        console.warn(`🟡 ${prefix}`, message, data);
        break;
      default:
        console.log(`🔵 ${prefix}`, message, data);
    }
    
    // Only try to log to main if the API exists
    if (window.electronAPI?.logToMain) {
      window.electronAPI.logToMain(`${prefix} ${message}`, data).catch(console.error);
    }
  }

  async runFullDiagnostic() {
    this.log('info', 'DIAGNOSTIC', 'Starting full system diagnostic');
    
    // Check if we're in a packaged build
    const isPackaged = window.electronAPI?.isPackaged || false;
    this.log('info', 'ENV', `Running in ${isPackaged ? 'PACKAGED' : 'DEVELOPMENT'} mode`);
    
    // Check if React root exists
    const reactRoot = document.querySelector('#root');
    this.log('info', 'DOM', `React root element: ${reactRoot ? 'FOUND' : 'MISSING'}`);
    
    // Check stylesheets
    const stylesheets = Array.from(document.styleSheets);
    this.log('info', 'ASSETS', `Stylesheets loaded: ${stylesheets.length}`);
    
    // Check camera API availability and connection
    if (window.electronAPI?.checkCameraConnection) {
      try {
        const cameraConnected = await window.electronAPI.checkCameraConnection();
        this.log('info', 'CAMERA', `Camera connection: ${cameraConnected ? 'CONNECTED' : 'DISCONNECTED'}`);
      } catch (error) {
        this.log('error', 'CAMERA', 'Camera check failed', error);
      }
    } else {
      this.log('warn', 'CAMERA', 'Camera API not available');
    }
    
    return this.exportLogs();
  }

  exportLogs() {
    return {
      logs: this.logs,
      summary: {
        total: this.logs.length,
        errors: this.logs.filter(l => l.level === 'error').length,
        warnings: this.logs.filter(l => l.level === 'warn').length,
        info: this.logs.filter(l => l.level === 'info').length
      }
    };
  }
}

// React hook for easy use in components
export const usePackagedDebugger = () => {
  const debugInstance = PackagedDebugger.getInstance();
  
  React.useEffect(() => {
    debugInstance.runFullDiagnostic();
  }, []);

  return debugInstance;
};