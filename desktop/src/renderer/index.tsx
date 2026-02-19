import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import App from './App';
import { ThemeProvider } from './contexts/ThemeContext';
import { SyncProvider } from './contexts/SyncContext';
import { WorkspaceProvider } from './contexts/WorkspaceContext';
import './styles/global.css';

// Create the root element and render the app
const root = ReactDOM.createRoot(
  document.getElementById('root') as HTMLElement
);

/**
 * Main application entry point
 * This component sets up the React application with routing and global styles
 */
root.render(
  <React.StrictMode>
    <ThemeProvider>
      <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <WorkspaceProvider>
          <SyncProvider>
            <App />
          </SyncProvider>
        </WorkspaceProvider>
      </Router>
    </ThemeProvider>
  </React.StrictMode>
); 