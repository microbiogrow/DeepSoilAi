import React, { useState } from 'react';
import { useTheme } from '../contexts/ThemeContext';

interface CreateSlideModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSlideCreated: (newSlide: any) => void;
  sampleId: string;
  nextSlideNumber: number;
}

const CreateSlideModal: React.FC<CreateSlideModalProps> = ({ isOpen, onClose, onSlideCreated, sampleId, nextSlideNumber }) => {
  const { theme } = useTheme();
  const [newSlide, setNewSlide] = useState({
    name: '',
    description: ''
  });
  const [error, setError] = useState<string | null>(null);

  const createSlide = async () => {
    try {
      setError(null);
      const slideData = {
        sample_id: sampleId,
        name: newSlide.name || `Slide ${nextSlideNumber}`,
        slide_number: nextSlideNumber,
        description: newSlide.description || undefined
      };
      const createdSlide = await window.electronAPI.createSlide(slideData);
      onSlideCreated(createdSlide);
      onClose();
    } catch (err) {
      setError('Failed to create slide');
      console.error('Error creating slide:', err);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div 
        className="bg-white rounded-lg p-6 w-full max-w-md mx-4"
        style={{ backgroundColor: theme.colors.surface.primary }}
      >
        <h2 className="text-xl font-semibold mb-4" style={{ color: theme.colors.text.primary }}>
          Add New Slide
        </h2>
        
        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative mb-4" role="alert">
            <strong className="font-bold">Error:</strong>
            <span className="block sm:inline"> {error}</span>
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: theme.colors.text.primary }}>
              Slide Name *
            </label>
            <input
              type="text"
              value={newSlide.name}
              onChange={(e) => setNewSlide(prev => ({ ...prev, name: e.target.value }))}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              style={{ 
                backgroundColor: theme.colors.surface.secondary,
                color: theme.colors.text.primary,
                borderColor: theme.colors.border.primary
              }}
              placeholder={`e.g., Slide ${nextSlideNumber}`}
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: theme.colors.text.primary }}>
              Description (Optional)
            </label>
            <textarea
              value={newSlide.description}
              onChange={(e) => setNewSlide(prev => ({ ...prev, description: e.target.value }))}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              style={{ 
                backgroundColor: theme.colors.surface.secondary,
                color: theme.colors.text.primary,
                borderColor: theme.colors.border.primary
              }}
              placeholder="Enter any notes about this slide"
              rows={3}
            />
          </div>
        </div>
        
        <div className="flex justify-end space-x-3 mt-6">
          <button
            onClick={onClose}
            className="px-4 py-2 text-gray-600 hover:text-gray-800"
          >
            Cancel
          </button>
          <button
            onClick={createSlide}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            Create Slide
          </button>
        </div>
      </div>
    </div>
  );
};

export default CreateSlideModal;
