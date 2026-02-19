import React, { useState, useEffect } from 'react';
import { useTheme } from '../contexts/ThemeContext';

interface SelectableItem {
  id: string;
  name: string;
}

interface SelectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  items: SelectableItem[];
  onSelect: (item: SelectableItem) => void;
  onCreateNew?: () => void;
  isLoading?: boolean;
  selectedItem?: SelectableItem | null;
}

const SelectionModal: React.FC<SelectionModalProps> = ({
  isOpen,
  onClose,
  title,
  items,
  onSelect,
  onCreateNew,
  isLoading = false,
  selectedItem = null,
}) => {
  const { theme, themeName } = useTheme();
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (isOpen) {
      setSearchTerm('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const filteredItems = items.filter(item => 
    item.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
      <div 
        className="rounded-xl shadow-2xl w-full max-w-lg max-h-[80vh] flex flex-col"
        style={{ backgroundColor: theme.colors.surface.primary }}
      >
        {/* Header */}
        <div 
          className="flex items-center justify-between p-4 border-b"
          style={{ borderColor: theme.colors.border.primary }}
        >
          <h2 className="text-lg font-semibold" style={{ color: theme.colors.text.primary }}>{title}</h2>
          <button onClick={onClose} className="text-2xl" style={{ color: theme.colors.text.secondary }}>&times;</button>
        </div>

        {/* Search Bar */}
        <div className="p-4 border-b" style={{ borderColor: theme.colors.border.primary }}>
          <input
            type="text"
            placeholder="Search..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
            style={{
              backgroundColor: theme.colors.surface.secondary,
              borderColor: theme.colors.border.primary,
              color: theme.colors.text.primary,
            }}
          />
        </div>

        {/* Item List */}
        <div className="flex-grow overflow-y-auto p-4">
          {isLoading ? (
            <div className="flex items-center justify-center h-full">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
            </div>
          ) : filteredItems.length > 0 ? (
            <div className="space-y-2">
              {filteredItems.map((item) => {
                const isSelected = selectedItem?.id === item.id;
                const baseClasses = 'w-full text-left px-4 py-3 rounded-2xl border transition-all focus-visible:ring-2 focus-visible:outline-none';
                const stateClasses = isSelected
                  ? 'hover:ring-1 hover:ring-[var(--color-primary)]'
                  : 'hover:ring-1 hover:ring-[var(--color-primary)]';
                const styleSelected = {
                  borderColor: 'var(--color-primary)',
                  color: 'var(--color-primary)',
                  backgroundColor: 'color-mix(in oklab, var(--color-primary) 10%, transparent)'
                } as React.CSSProperties;
                const styleNormal = {
                  borderColor: theme.colors.border.primary,
                  color: theme.colors.text.primary,
                  backgroundColor: theme.colors.surface.secondary,
                } as React.CSSProperties;
                return (
                  <button
                    key={item.id}
                    onClick={() => onSelect(item)}
                    className={`${baseClasses} ${stateClasses}`}
                    style={isSelected ? styleSelected : styleNormal}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">{item.name}</span>
                      {isSelected && (
                        <span className="text-xs" style={{ color: 'var(--color-primary)' }}>Selected</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-8" style={{ color: theme.colors.text.secondary }}>
              <p>No items found.</p>
            </div>
          )}
        </div>

        {/* Footer with Create New button */}
        {onCreateNew && (
          <div className="p-4 border-t" style={{ borderColor: theme.colors.border.primary }}>
            <button
              onClick={onCreateNew}
              className="w-full px-4 py-2 rounded-md border transition-all hover:ring-1 hover:ring-[var(--color-primary)] font-semibold"
              style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary, backgroundColor: theme.colors.surface.primary }}
            >
              + Create New
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default SelectionModal;
