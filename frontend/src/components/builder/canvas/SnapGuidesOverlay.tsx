import React from 'react';
import type { AlignmentGuide } from '../../../types/builder';

interface SnapGuidesOverlayProps {
  guides: AlignmentGuide[];
}

export const SnapGuidesOverlay: React.FC<SnapGuidesOverlayProps> = ({ guides }) => {
  if (!guides || guides.length === 0) return null;

  return (
    <div className="absolute inset-0 pointer-events-none z-50 overflow-hidden">
      {guides.map((guide, idx) => {
        if (guide.type === 'vertical') {
          return (
            <div
              key={idx}
              className="absolute border-l border-dashed border-[#0b6bcb] shadow-xs"
              style={{
                left: `${guide.coordinate}px`,
                top: `${guide.start}px`,
                height: `${Math.max(1, guide.end - guide.start)}px`,
                width: '1px',
              }}
            >
              {/* Coordinate indicator pip */}
              <div className="absolute -top-3 -translate-x-1/2 px-1 py-0.2 rounded bg-[#0b6bcb] text-[9px] font-mono text-white leading-tight">
                {Math.round(guide.coordinate)}px
              </div>
            </div>
          );
        } else {
          return (
            <div
              key={idx}
              className="absolute border-t border-dashed border-[#0b6bcb] shadow-xs"
              style={{
                top: `${guide.coordinate}px`,
                left: `${guide.start}px`,
                width: `${Math.max(1, guide.end - guide.start)}px`,
                height: '1px',
              }}
            >
              {/* Coordinate indicator pip */}
              <div className="absolute -left-7 -translate-y-1/2 px-1 py-0.2 rounded bg-[#0b6bcb] text-[9px] font-mono text-white leading-tight">
                {Math.round(guide.coordinate)}px
              </div>
            </div>
          );
        }
      })}
    </div>
  );
};
