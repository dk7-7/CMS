import React, { useState } from 'react';
import type { ComponentNode } from '../../../types/builder';
import { ChevronDown, ChevronRight } from 'lucide-react';

interface LayoutInspectorProps {
  selectedNode: ComponentNode;
  activeStyles: Record<string, any>;
  handleStyleChange: (prop: string, value: any) => void;
  renderOverrideDot: (key: string) => React.ReactNode;
}

export const LayoutInspector: React.FC<LayoutInspectorProps> = ({
  selectedNode: _selectedNode,
  activeStyles,
  handleStyleChange,
  renderOverrideDot,
}) => {
  const [showAdvanced, setShowAdvanced] = useState(false);

  return (
    <div className="space-y-4">
      {/* Positioning Mode */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="block text-xs font-medium text-[#0a3d73]">Positioning Mode</label>
          {renderOverrideDot('position')}
        </div>
        <div className="grid grid-cols-2 gap-1 p-1 bg-[#f4f9ff] border border-[#cfe3f7] rounded-lg text-xs text-center">
          <button
            type="button"
            onClick={() => {
              handleStyleChange('position', 'relative');
              handleStyleChange('left', undefined);
              handleStyleChange('top', undefined);
              handleStyleChange('width', undefined);
            }}
            className={`py-1.5 rounded transition cursor-pointer font-medium ${
              activeStyles.position !== 'absolute'
                ? 'bg-[#0b6bcb] text-white shadow-xs'
                : 'text-[#4a6382] hover:text-[#0a3d73]'
            }`}
          >
            In-Flow (Stacked)
          </button>
          <button
            type="button"
            onClick={() => handleStyleChange('position', 'absolute')}
            className={`py-1.5 rounded transition cursor-pointer font-medium ${
              activeStyles.position === 'absolute'
                ? 'bg-[#0b6bcb] text-white shadow-xs'
                : 'text-[#4a6382] hover:text-[#0a3d73]'
            }`}
          >
            Freeform (Canvas)
          </button>
        </div>
      </div>

      {/* Freeform X/Y Offsets */}
      {activeStyles.position === 'absolute' && (
        <div className="grid grid-cols-2 gap-2 p-2.5 bg-[#f4f9ff] border border-[#cfe3f7] rounded-lg">
          <div>
            <label className="block text-[11px] font-medium text-[#0a3d73] mb-1">X Offset (Left)</label>
            <input
              type="text"
              value={activeStyles.left || ''}
              onChange={(e) => handleStyleChange('left', e.target.value)}
              className="w-full px-2.5 py-1 text-xs rounded border border-[#cfe3f7] bg-white text-[#0a3d73] placeholder:text-[#6a87aa] focus:outline-none focus:border-[#0b6bcb] font-mono"
              placeholder="e.g. 100px"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#0a3d73] mb-1">Y Offset (Top)</label>
            <input
              type="text"
              value={activeStyles.top || ''}
              onChange={(e) => handleStyleChange('top', e.target.value)}
              className="w-full px-2.5 py-1 text-xs rounded border border-[#cfe3f7] bg-white text-[#0a3d73] placeholder:text-[#6a87aa] focus:outline-none focus:border-[#0b6bcb] font-mono"
              placeholder="e.g. 80px"
            />
          </div>
        </div>
      )}

      {/* Dimensions */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-xs font-medium text-[#0a3d73]">Width</label>
            {renderOverrideDot('width')}
          </div>
          <input
            type="text"
            value={activeStyles.width || ''}
            onChange={(e) => handleStyleChange('width', e.target.value)}
            className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
            placeholder="auto, 100%, 300px"
          />
        </div>
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-xs font-medium text-[#0a3d73]">Height</label>
            {renderOverrideDot('minHeight')}
          </div>
          <input
            type="text"
            value={activeStyles.minHeight || activeStyles.height || ''}
            onChange={(e) => handleStyleChange('minHeight', e.target.value)}
            className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
            placeholder="auto, 480px"
          />
        </div>
      </div>

      {/* Padding & Spacing */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-xs font-medium text-[#0a3d73] mb-1">Padding Y</label>
          <input
            type="text"
            value={activeStyles.paddingTop || ''}
            onChange={(e) => {
              handleStyleChange('paddingTop', e.target.value);
              handleStyleChange('paddingBottom', e.target.value);
            }}
            className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
            placeholder="80px, 2rem"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#0a3d73] mb-1">Padding X</label>
          <input
            type="text"
            value={activeStyles.paddingLeft || ''}
            onChange={(e) => {
              handleStyleChange('paddingLeft', e.target.value);
              handleStyleChange('paddingRight', e.target.value);
            }}
            className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
            placeholder="24px, 1.5rem"
          />
        </div>
      </div>

      {/* Progressive Disclosure: Advanced Box Model */}
      <div className="pt-2 border-t border-[#cfe3f7]">
        <button
          type="button"
          onClick={() => setShowAdvanced(!showAdvanced)}
          className="flex items-center justify-between w-full text-xs font-medium text-[#0a3d73] hover:text-[#0b6bcb] py-1 cursor-pointer"
        >
          <span>Advanced Box Model</span>
          {showAdvanced ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        </button>

        {showAdvanced && (
          <div className="grid grid-cols-2 gap-2 pt-2">
            <div>
              <label className="block text-[11px] font-medium text-[#0a3d73] mb-1">Margin Bottom</label>
              <input
                type="text"
                value={activeStyles.marginBottom || ''}
                onChange={(e) => handleStyleChange('marginBottom', e.target.value)}
                className="w-full px-2.5 py-1 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
                placeholder="16px, 24px"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#0a3d73] mb-1">Z-Index Layer</label>
              <input
                type="number"
                value={activeStyles.zIndex ?? 1}
                onChange={(e) => handleStyleChange('zIndex', parseInt(e.target.value, 10))}
                className="w-full px-2.5 py-1 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
