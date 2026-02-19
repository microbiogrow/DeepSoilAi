import React, { useState, useEffect } from 'react';

interface TestResult {
  timestamp: string;
  message: string;
  type: 'info' | 'success' | 'error';
}

const Phase2Diagnostics: React.FC = () => {
  const [testResults, setTestResults] = useState<TestResult[]>([]);
  const [frameCount, setFrameCount] = useState(0);
  const [isListening, setIsListening] = useState(false);

  const addResult = (message: string, type: TestResult['type'] = 'info') => {
    setTestResults(prev => [...prev, {
      timestamp: new Date().toLocaleTimeString(),
      message,
      type
    }]);
  };

  useEffect(() => {
    addResult('🔍 Phase 2 Diagnostics Component Loaded', 'info');
    testElectronAPI();
  }, []);

  const testElectronAPI = () => {
    addResult('Testing electronAPI object availability...', 'info');
    
    if (typeof window.electronAPI === 'undefined') {
      addResult('❌ ERROR: window.electronAPI is not available!', 'error');
      return;
    }
    
    addResult('✅ SUCCESS: window.electronAPI is available', 'success');
    
    // Test specific methods
    const methods = ['setFrameCallback', 'onCameraFrame', 'getCameraStatus', 'startCameraPreview'] as const;
    methods.forEach(method => {
      if (typeof (window.electronAPI as any)[method] === 'function') {
        addResult(`✅ Method ${method} is available`, 'success');
      } else {
        addResult(`❌ Method ${method} is NOT available`, 'error');
      }
    });
  };

  const testSetFrameCallback = async () => {
    addResult('Testing setFrameCallback method...', 'info');
    
    try {
      addResult('Calling window.electronAPI.setFrameCallback("diagnostic-test")...', 'info');
      await window.electronAPI.setFrameCallback('diagnostic-test');
      addResult('✅ SUCCESS: setFrameCallback completed without error', 'success');
    } catch (error) {
      addResult(`❌ ERROR: ${(error as Error).message}`, 'error');
      console.error('setFrameCallback error:', error);
    }
  };

  const testFrameListener = () => {
    addResult('Testing onCameraFrame event listener...', 'info');
    
    try {
      const frameHandler = (event: any, frameData: any) => {
        setFrameCount(prev => prev + 1);
        if (frameCount < 5) { // Only log first 5 frames to avoid spam
          addResult(`📸 Frame received! Data exists: ${!!frameData}`, 'success');
          if (frameData) {
            addResult(`Frame: ${frameData.width}x${frameData.height}, ${frameData.data?.length || 0} bytes`, 'info');
          }
        }
      };
      
      window.electronAPI.onCameraFrame(frameHandler);
      addResult('✅ SUCCESS: Frame listener registered', 'success');
      setIsListening(true);
    } catch (error) {
      addResult(`❌ ERROR: ${(error as Error).message}`, 'error');
      console.error('onCameraFrame error:', error);
    }
  };

  const stopFrameListener = () => {
    try {
      window.electronAPI.removeAllListeners('camera:frame-data');
      addResult('🛑 Frame listener stopped', 'info');
      setIsListening(false);
      setFrameCount(0);
    } catch (error) {
      addResult(`❌ ERROR stopping listener: ${(error as Error).message}`, 'error');
    }
  };

  const testCameraStatus = async () => {
    addResult('Testing camera status...', 'info');
    
    try {
      const status = await window.electronAPI.getCameraStatus();
      addResult(`✅ Camera Status received`, 'success');
      addResult(`Connected: ${status.isConnected}, Preview: ${status.isPreviewActive}`, 'info');
    } catch (error) {
      addResult(`❌ ERROR: ${(error as Error).message}`, 'error');
    }
  };

  const testCompletePipeline = async () => {
    addResult('🔬 Testing complete frame pipeline...', 'info');
    
    try {
      // Step 1: Check camera status
      const status = await window.electronAPI.getCameraStatus();
      addResult(`Step 1 - Camera: ${status.isConnected ? 'Connected' : 'Disconnected'}`, 'info');
      
      // Step 2: Start preview if needed
      if (!status.isConnected) {
        addResult('Step 2 - Starting camera preview...', 'info');
        await window.electronAPI.startCameraPreview();
        addResult('✅ Camera preview started', 'success');
      }
      
      // Step 3: Register frame callback
      addResult('Step 3 - Registering frame callback...', 'info');
      await window.electronAPI.setFrameCallback('pipeline-test');
      addResult('✅ Frame callback registered', 'success');
      
      // Step 4: Set up listener and wait for frames
      addResult('Step 4 - Setting up frame listener...', 'info');
      let pipelineFrameCount = 0;
      
      const pipelineHandler = (event: any, frameData: any) => {
        pipelineFrameCount++;
        if (pipelineFrameCount <= 3) {
          addResult(`📸 Pipeline Frame ${pipelineFrameCount}: ${frameData ? 'RECEIVED' : 'NULL'}`, 'success');
        }
      };
      
      window.electronAPI.onCameraFrame(pipelineHandler);
      addResult('✅ Pipeline listener active', 'success');
      
      // Wait for frames
      setTimeout(() => {
        if (pipelineFrameCount > 0) {
          addResult(`🎉 SUCCESS: Pipeline working! Received ${pipelineFrameCount} frames`, 'success');
        } else {
          addResult('❌ FAILURE: No frames received in pipeline test', 'error');
        }
      }, 3000);
      
    } catch (error) {
      addResult(`❌ Pipeline ERROR: ${(error as Error).message}`, 'error');
    }
  };

  const clearResults = () => {
    setTestResults([]);
    setFrameCount(0);
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-4">🔍 Phase 2: Secure IPC Diagnostics</h1>
      
      <div className="mb-4 space-x-2">
        <button 
          onClick={testSetFrameCallback}
          className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
        >
          Test setFrameCallback
        </button>
        <button 
          onClick={testFrameListener}
          className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600"
          disabled={isListening}
        >
          Start Frame Listener
        </button>
        <button 
          onClick={stopFrameListener}
          className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600"
          disabled={!isListening}
        >
          Stop Frame Listener
        </button>
        <button 
          onClick={testCameraStatus}
          className="px-4 py-2 bg-purple-500 text-white rounded hover:bg-purple-600"
        >
          Test Camera Status
        </button>
        <button 
          onClick={testCompletePipeline}
          className="px-4 py-2 bg-yellow-500 text-white rounded hover:bg-yellow-600"
        >
          Test Complete Pipeline
        </button>
        <button 
          onClick={clearResults}
          className="px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600"
        >
          Clear Results
        </button>
      </div>

      {isListening && (
        <div className="mb-4 p-3 bg-blue-100 border border-blue-300 rounded">
          <p className="text-blue-800">🎧 Frame listener active - Frames received: {frameCount}</p>
        </div>
      )}

      <div className="space-y-2 max-h-96 overflow-y-auto">
        {testResults.map((result, index) => (
          <div 
            key={index}
            className={`p-3 rounded border ${
              result.type === 'success' ? 'bg-green-100 border-green-300 text-green-800' :
              result.type === 'error' ? 'bg-red-100 border-red-300 text-red-800' :
              'bg-blue-100 border-blue-300 text-blue-800'
            }`}
          >
            <strong>[{result.timestamp}]</strong> {result.message}
          </div>
        ))}
      </div>
    </div>
  );
};

export default Phase2Diagnostics;