import React from 'react';
import { X, Keyboard } from 'lucide-react';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUT_GROUPS = [
  {
    title: 'History & Editing',
    shortcuts: [
      { key: 'Ctrl + Z', desc: 'Undo last action' },
      { key: 'Ctrl + Y / Ctrl + Shift + Z', desc: 'Redo last undone action' },
      { key: 'Ctrl + D', desc: 'Duplicate selected element' },
      { key: 'Ctrl + C', desc: 'Copy selected element to clipboard' },
      { key: 'Ctrl + V', desc: 'Paste copied element into container' },
      { key: 'Delete / Backspace', desc: 'Remove selected element' },
    ],
  },
  {
    title: 'Canvas Navigation & Precision',
    shortcuts: [
      { key: 'Arrow Keys', desc: 'Nudge element by 1px' },
      { key: 'Shift + Arrow Keys', desc: 'Nudge element by 10px' },
      { key: 'Escape', desc: 'Deselect active canvas element' },
      { key: 'Enter / Space', desc: 'Select focused element on canvas' },
      { key: 'Drag handle', desc: 'Drag move handle to freeform reposition' },
    ],
  },
];

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0a3d73]/40 backdrop-blur-xs select-none animate-in fade-in duration-150">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-[#cfe3f7] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#cfe3f7] flex items-center justify-between bg-[#f4f9ff]">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#e6f2ff] flex items-center justify-center text-[#0b6bcb]">
              <Keyboard className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-serif text-sm font-semibold text-[#0a3d73]">Keyboard Shortcuts</h3>
              <p className="text-[11px] text-[#4a6382]">Quick keystrokes for visual layout and editing</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#4a6382] hover:text-[#0a3d73] hover:bg-[#e6f2ff] transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Shortcuts List */}
        <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.title} className="space-y-2">
              <h4 className="text-[11px] font-mono uppercase tracking-wider font-semibold text-[#0b6bcb]">
                {group.title}
              </h4>
              <div className="divide-y divide-[#cfe3f7] rounded-xl border border-[#cfe3f7] bg-[#f4f9ff]/50 overflow-hidden">
                {group.shortcuts.map((item) => (
                  <div key={item.key} className="flex items-center justify-between px-3 py-2 text-xs">
                    <span className="text-[#0a3d73]">{item.desc}</span>
                    <kbd className="px-2 py-0.5 rounded-md bg-white border border-[#cfe3f7] text-[11px] font-mono text-[#0a3d73] font-medium shadow-2xs">
                      {item.key}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#cfe3f7] bg-[#f4f9ff] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-[#0a3d73] hover:bg-[#082d56] text-white text-xs font-semibold transition cursor-pointer"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};
