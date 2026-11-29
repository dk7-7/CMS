import React, { useState } from 'react';
import type { ComponentNode } from '../../../types/builder';
import { Info, ChevronDown, ChevronRight } from 'lucide-react';

interface TypographyInspectorProps {
  selectedNode: ComponentNode;
  activeStyles: Record<string, any>;
  handleStyleChange: (prop: string, value: any) => void;
  renderOverrideDot: (key: string) => React.ReactNode;
}

export const TypographyInspector: React.FC<TypographyInspectorProps> = ({
  selectedNode,
  activeStyles,
  handleStyleChange,
  renderOverrideDot,
}) => {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const isContainer = ['section', 'container', 'columns', 'grid', 'divider', 'spacer', 'image'].includes(selectedNode.type);

  return (
    <div className="space-y-4">
      {/* Container cascade context indicator */}
      {isContainer && (
        <div className="p-2.5 rounded-lg bg-[#e6f2ff] border border-[#cfe3f7] text-[11px] text-[#0a3d73] space-y-1">
          <div className="font-semibold flex items-center gap-1">
            <Info className="w-3.5 h-3.5 text-[#0b6bcb]" />
            <span>Inherited Typography</span>
          </div>
          <p className="text-[#4a6382] leading-tight">
            Styles set here cascade to child text elements that inherit font properties.
          </p>
        </div>
      )}

      <div>
        <label className="block text-xs font-medium text-[#0a3d73] mb-1">Font Family</label>
        <select
          value={activeStyles.fontFamily || 'Inter, system-ui, sans-serif'}
          onChange={(e) => handleStyleChange('fontFamily', e.target.value)}
          className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
        >
          <option value="Inter, system-ui, sans-serif">Modern Sans (Inter / system-ui)</option>
          <option value="system-ui, sans-serif">System UI</option>
          <option value="Playfair Display, Georgia, serif">Editorial Serif (Playfair)</option>
          <option value="ui-monospace, monospace">Code Monospace</option>
        </select>
      </div>

      {/* Font Size & Weight */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-xs font-medium text-[#0a3d73]">Font Size</label>
            {renderOverrideDot('fontSize')}
          </div>
          <input
            type="text"
            value={activeStyles.fontSize || ''}
            onChange={(e) => handleStyleChange('fontSize', e.target.value)}
            className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
            placeholder="1rem, 24px, 3.5rem"
          />
        </div>
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-xs font-medium text-[#0a3d73]">Font Weight</label>
            {renderOverrideDot('fontWeight')}
          </div>
          <select
            value={activeStyles.fontWeight || '400'}
            onChange={(e) => handleStyleChange('fontWeight', e.target.value)}
            className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
          >
            <option value="300">Light (300)</option>
            <option value="400">Regular (400)</option>
            <option value="500">Medium (500)</option>
            <option value="600">Semibold (600)</option>
            <option value="700">Bold (700)</option>
            <option value="800">Extrabold (800)</option>
          </select>
        </div>
      </div>

      {/* Text Alignment */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="block text-xs font-medium text-[#0a3d73]">Alignment</label>
          {renderOverrideDot('textAlign')}
        </div>
        <div className="grid grid-cols-4 gap-1 p-1 bg-[#f4f9ff] border border-[#cfe3f7] rounded-lg text-xs text-center">
          {(['left', 'center', 'right', 'justify'] as const).map((align) => (
            <button
              key={align}
              type="button"
              onClick={() => handleStyleChange('textAlign', align)}
              className={`py-1 rounded capitalize transition cursor-pointer font-medium ${
                activeStyles.textAlign === align
                  ? 'bg-[#0b6bcb] text-white shadow-xs'
                  : 'text-[#4a6382] hover:text-[#0a3d73]'
              }`}
            >
              {align}
            </button>
          ))}
        </div>
      </div>

      {/* Text Color */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="block text-xs font-medium text-[#0a3d73]">Text Color</label>
          {renderOverrideDot('color')}
        </div>
        <div className="flex items-center gap-2">
          <input
            type="color"
            value={activeStyles.color || '#0a3d73'}
            onChange={(e) => handleStyleChange('color', e.target.value)}
            className="w-8 h-8 rounded border border-[#cfe3f7] cursor-pointer"
          />
          <input
            type="text"
            value={activeStyles.color || '#0a3d73'}
            onChange={(e) => handleStyleChange('color', e.target.value)}
            className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb] font-mono"
          />
        </div>
      </div>

      {/* Progressive Disclosure: Advanced Typography */}
      <div className="pt-2 border-t border-[#cfe3f7]">
        <button
          type="button"
          onClick={() => setShowAdvanced(!showAdvanced)}
          className="flex items-center justify-between w-full text-xs font-medium text-[#0a3d73] hover:text-[#0b6bcb] py-1 cursor-pointer"
        >
          <span>Advanced Typography</span>
          {showAdvanced ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        </button>

        {showAdvanced && (
          <div className="grid grid-cols-2 gap-2 pt-2">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-medium text-[#0a3d73]">Line Height</label>
                {renderOverrideDot('lineHeight')}
              </div>
              <input
                type="text"
                value={activeStyles.lineHeight || ''}
                onChange={(e) => handleStyleChange('lineHeight', e.target.value)}
                className="w-full px-2.5 py-1 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
                placeholder="1.2, 1.5, 28px"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-medium text-[#0a3d73]">Letter Spacing</label>
                {renderOverrideDot('letterSpacing')}
              </div>
              <input
                type="text"
                value={activeStyles.letterSpacing || ''}
                onChange={(e) => handleStyleChange('letterSpacing', e.target.value)}
                className="w-full px-2.5 py-1 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
                placeholder="-0.02em, 0.05em"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
