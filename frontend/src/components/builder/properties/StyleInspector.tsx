import React, { useMemo } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { ComponentNode } from '../../../types/builder';

const FORBIDDEN_CSS_PATTERNS = [
  /@import/i,
  /expression\s*\(/i,
  /javascript\s*:/i,
  /behavior\s*:/i,
  /-moz-binding/i,
];

export function getStyleViolations(styles: Record<string, any>): string[] {
  const violations: string[] = [];
  for (const [key, val] of Object.entries(styles)) {
    if (val === undefined || val === null || val === '') continue;
    const strVal = String(val);
    for (const pat of FORBIDDEN_CSS_PATTERNS) {
      if (pat.test(strVal)) {
        violations.push(`Unsafe pattern in '${key}'`);
      }
    }
    if (strVal.includes('{') || strVal.includes('}')) {
      violations.push(`Invalid brace '{' or '}' in '${key}'`);
    }
  }
  return violations;
}

interface StyleInspectorProps {
  selectedNode: ComponentNode;
  activeStyles: Record<string, any>;
  handleStyleChange: (prop: string, value: any) => void;
  renderOverrideDot: (key: string) => React.ReactNode;
}

export const StyleInspector: React.FC<StyleInspectorProps> = ({
  selectedNode: _selectedNode,
  activeStyles,
  handleStyleChange,
  renderOverrideDot,
}) => {
  const violations = useMemo(() => getStyleViolations(activeStyles), [activeStyles]);

  return (
    <div className="space-y-4">
      {/* Shift-Left CSS Allowlist Linting Warning Banner */}
      {violations.length > 0 && (
        <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
          <div className="space-y-1">
            <p className="font-semibold text-red-800">CSS Allowlist Warning</p>
            <ul className="list-disc list-inside text-[11px] space-y-0.5">
              {violations.map((v, i) => (
                <li key={i}>{v}</li>
              ))}
            </ul>
            <p className="text-[10px] text-red-600">These will be rejected by the backend CSS compiler at publish time.</p>
          </div>
        </div>
      )}
      {/* Background Color */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="block text-xs font-medium text-[#0a3d73]">Background Color</label>
          {renderOverrideDot('backgroundColor')}
        </div>
        <div className="flex items-center gap-2">
          <input
            type="color"
            value={activeStyles.backgroundColor || '#ffffff'}
            onChange={(e) => handleStyleChange('backgroundColor', e.target.value)}
            className="w-8 h-8 rounded border border-[#cfe3f7] cursor-pointer"
          />
          <input
            type="text"
            value={activeStyles.backgroundColor || ''}
            onChange={(e) => handleStyleChange('backgroundColor', e.target.value)}
            className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb] font-mono"
            placeholder="#ffffff or transparent"
          />
        </div>
      </div>

      {/* Corner Radius & Border Width */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-xs font-medium text-[#0a3d73]">Corner Radius</label>
            {renderOverrideDot('borderRadius')}
          </div>
          <input
            type="text"
            value={activeStyles.borderRadius || ''}
            onChange={(e) => handleStyleChange('borderRadius', e.target.value)}
            className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
            placeholder="8px, 12px, 9999px"
          />
        </div>
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-xs font-medium text-[#0a3d73]">Border Width</label>
            {renderOverrideDot('borderWidth')}
          </div>
          <input
            type="text"
            value={activeStyles.borderWidth || ''}
            onChange={(e) => {
              handleStyleChange('borderWidth', e.target.value);
              if (!activeStyles.borderStyle) handleStyleChange('borderStyle', 'solid');
            }}
            className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
            placeholder="1px, 2px"
          />
        </div>
      </div>

      {/* Border Style & Color */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-xs font-medium text-[#0a3d73] mb-1">Border Style</label>
          <select
            value={activeStyles.borderStyle || 'none'}
            onChange={(e) => handleStyleChange('borderStyle', e.target.value)}
            className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
          >
            <option value="none">None</option>
            <option value="solid">Solid</option>
            <option value="dashed">Dashed</option>
            <option value="dotted">Dotted</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-[#0a3d73] mb-1">Border Color</label>
          <div className="flex items-center gap-1.5">
            <input
              type="color"
              value={activeStyles.borderColor || '#cfe3f7'}
              onChange={(e) => handleStyleChange('borderColor', e.target.value)}
              className="w-7 h-7 rounded border border-[#cfe3f7] cursor-pointer shrink-0"
            />
            <input
              type="text"
              value={activeStyles.borderColor || ''}
              onChange={(e) => handleStyleChange('borderColor', e.target.value)}
              className="w-full px-2 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] font-mono"
              placeholder="#cfe3f7"
            />
          </div>
        </div>
      </div>

      {/* Elevation / Box Shadow */}
      <div>
        <label className="block text-xs font-medium text-[#0a3d73] mb-1">Box Shadow</label>
        <select
          value={activeStyles.boxShadow || 'none'}
          onChange={(e) => handleStyleChange('boxShadow', e.target.value === 'none' ? undefined : e.target.value)}
          className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
        >
          <option value="none">None</option>
          <option value="0 1px 3px 0 rgba(0, 0, 0, 0.05)">Subtle (2xs)</option>
          <option value="0 4px 6px -1px rgba(0, 0, 0, 0.08)">Soft Shadow (Medium)</option>
          <option value="0 10px 15px -3px rgba(0, 0, 0, 0.1)">Floating Card (Large)</option>
          <option value="0 20px 25px -5px rgba(0, 0, 0, 0.15)">Deep Hero Elevation</option>
        </select>
      </div>
    </div>
  );
};
