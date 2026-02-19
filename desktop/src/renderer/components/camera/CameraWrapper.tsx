import React from 'react';

interface CameraWrapperProps {
  children: React.ReactNode;
}

/**
 * A wrapper component that ensures the camera preview and controls
 * are properly laid out and contained within the viewport.
 */
const CameraWrapper: React.FC<CameraWrapperProps> = ({ children }) => {
  return (
    <div className="camera-page-wrapper w-full h-full overflow-y-auto flex-1 flex flex-col">
      <div className="camera-content-container flex-1 flex flex-col">
        {children}
      </div>
    </div>
  );
};

export default CameraWrapper;
