import React, { useState, useRef, useEffect } from 'react';
import {
  Monitor,
  Tablet,
  Smartphone,
  Undo2,
  Redo2,
  Eye,
  EyeOff,
  Settings,
  HelpCircle,
  History,
  Database,
  ArrowLeft,
  UploadCloud,
  CheckCircle2,
  Loader2,
  AlertTriangle,
  ChevronDown,
  Sliders,
  Check,
  Globe,
  ExternalLink,
} from 'lucide-react';
import type { Breakpoint, FrameDimension } from '../../../types/builder';
import type { Site } from '../../../types/site';
import { FRAME_PRESETS, DEFAULT_FRAME } from '../../../types/builder';
import type { SaveStatus } from '../hooks/useAutosave';

interface BuilderTopBarProps {
  pageTitle: string;
  onTitleChange: (title: string) => void;
  currentSite?: Site | null;
  parentPageTitle?: string | null;
  livePageUrl?: string | null;
  onOpenPublishSite?: () => void;
  activeBreakpoint: Breakpoint;
  onBreakpointChange: (bp: Breakpoint) => void;
  activeFrame?: FrameDimension;
  onFrameChange?: (frame: FrameDimension) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  isPreviewMode: boolean;
  onTogglePreview: () => void;
  saveStatus: SaveStatus;
  lastSavedAt: Date | null;
  pageStatus?: 'draft' | 'pending_review' | 'approved' | 'published';
  onOpenSettings: () => void;
  onOpenHistory: () => void;
  onOpenCollections: () => void;
  onOpenShortcuts?: () => void;
  onSaveDraft: () => void;
  onPublish: () => void;
  onBackToCMS: () => void;
}

export const BuilderTopBar: React.FC<BuilderTopBarProps> = ({
  pageTitle,
  onTitleChange,
  currentSite = null,
  parentPageTitle = null,
  livePageUrl = null,
  onOpenPublishSite,
  activeBreakpoint,
  onBreakpointChange,
  activeFrame = DEFAULT_FRAME,
  onFrameChange,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  isPreviewMode,
  onTogglePreview,
  saveStatus,
  lastSavedAt,
  pageStatus = 'draft',
  onOpenSettings,
  onOpenHistory,
  onOpenCollections,
  onOpenShortcuts,
  onSaveDraft,
  onPublish,
  onBackToCMS,
}) => {
  const [isFrameMenuOpen, setIsFrameMenuOpen] = useState(false);
  const [customW, setCustomW] = useState(String(activeFrame.width));
  const [customH, setCustomH] = useState(String(activeFrame.height));
  const frameMenuRef = useRef<HTMLDivElement>(null);

  // Close frame menu when clicking outside
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (frameMenuRef.current && !frameMenuRef.current.contains(e.target as Node)) {
        setIsFrameMenuOpen(false);
      }
    };
    if (isFrameMenuOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isFrameMenuOpen]);

  const getDeviceIcon = (category?: string, className = "w-4 h-4 text-[#0b6bcb]") => {
    switch (category) {
      case 'mobile':
        return <Smartphone className={className} />;
      case 'tablet':
        return <Tablet className={className} />;
      default:
        return <Monitor className={className} />;
    }
  };

  const handleSelectPreset = (preset: FrameDimension) => {
    if (onFrameChange) {
      onFrameChange(preset);
    }
    onBreakpointChange(preset.category);
    setIsFrameMenuOpen(false);
  };

  const handleApplyCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const w = parseInt(customW, 10);
    const h = parseInt(customH, 10);
    if (!w || !h || w < 320 || h < 320) return;

    const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
    const divisor = gcd(w, h);
    const aspect = divisor > 0 ? `${Math.round(w / divisor)}:${Math.round(h / divisor)}` : 'custom';

    const bpCategory: Breakpoint = w >= 1024 ? 'desktop' : w >= 768 ? 'tablet' : 'mobile';
    const customFrame: FrameDimension = {
      id: `custom-${w}x${h}`,
      name: `Custom (${w}×${h})`,
      width: w,
      height: h,
      aspectRatio: aspect,
      category: bpCategory,
    };
    if (onFrameChange) {
      onFrameChange(customFrame);
    }
    onBreakpointChange(bpCategory);
    setIsFrameMenuOpen(false);
  };
  return (
    <header className="h-14 bg-[#ffffff] border-b border-[#cfe3f7] px-4 flex items-center justify-between shadow-xs select-none shrink-0 z-30">
      {/* Left: Back + Title + Status Badge */}
      <div className="flex items-center gap-3">
        <button
          onClick={onBackToCMS}
          title="Back to CMS Workspace"
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#cfe3f7] text-xs font-semibold text-[#0a3d73] hover:bg-[#f4f9ff] transition cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#0b6bcb]" />
          <span className="hidden sm:inline">CMS</span>
        </button>

        <div className="h-5 w-px bg-[#cfe3f7]" />

        <div className="flex items-center gap-1.5">
          {currentSite ? (
            <div className="flex items-center gap-1.5 text-xs text-[#4a6382]">
              <div
                className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#e6f2ff] border border-[#cfe3f7] font-semibold text-[#0a3d73] shrink-0"
                title={`Site: ${currentSite.name}`}
              >
                <Globe className="w-3.5 h-3.5 text-[#0b6bcb]" />
                <span className="truncate max-w-[100px]">{currentSite.name}</span>
              </div>
              <span className="text-[#8ba7c7] font-semibold">›</span>
              {parentPageTitle && (
                <>
                  <span
                    className="text-[#0a3d73] font-medium truncate max-w-[90px] hidden md:inline"
                    title={`Parent Page: ${parentPageTitle}`}
                  >
                    {parentPageTitle}
                  </span>
                  <span className="text-[#8ba7c7] font-semibold hidden md:inline">›</span>
                </>
              )}
              <input
                type="text"
                value={pageTitle}
                onChange={(e) => onTitleChange(e.target.value)}
                className="text-xs sm:text-sm font-semibold text-[#0a3d73] bg-transparent hover:bg-[#f4f9ff] focus:bg-white px-1.5 py-0.5 rounded border border-transparent hover:border-[#cfe3f7] focus:border-[#0b6bcb] focus:outline-hidden transition max-w-[140px] truncate"
                placeholder="Untitled Page"
              />
            </div>
          ) : (
            <input
              type="text"
              value={pageTitle}
              onChange={(e) => onTitleChange(e.target.value)}
              className="text-xs sm:text-sm font-semibold text-[#0a3d73] bg-transparent hover:bg-[#f4f9ff] focus:bg-white px-2 py-1 rounded border border-transparent hover:border-[#cfe3f7] focus:border-[#0b6bcb] focus:outline-hidden transition max-w-[180px] sm:max-w-xs truncate"
              placeholder="Untitled Page"
            />
          )}

          {/* Status Badge */}
          <span
            className={`text-[10px] uppercase font-mono px-2 py-0.5 rounded font-semibold border ${
              pageStatus === 'published'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-slate-50 text-slate-600 border-slate-200'
            }`}
          >
            {pageStatus === 'published' ? 'Published' : 'Draft'}
          </span>
        </div>
      </div>

      {/* Center: Frame Resolution Selector */}
      <div className="flex items-center gap-2">
        {/* Unified Device Frame Resolution Selector */}
        <div className="relative" ref={frameMenuRef}>
          <button
            type="button"
            onClick={() => setIsFrameMenuOpen((prev) => !prev)}
            className="group flex items-center gap-2 h-8 px-3 rounded-lg border border-[#cfe3f7] hover:border-[#0b6bcb] bg-[#f4f9ff] hover:bg-white hover:shadow-xs transition-all cursor-pointer select-none whitespace-nowrap"
            title="Select Device Frame Resolution"
          >
            <div className="flex items-center gap-1.5 text-[#0b6bcb] shrink-0">
              {getDeviceIcon(activeFrame.category || activeBreakpoint, "w-4 h-4 text-[#0b6bcb]")}
              <span className="font-semibold text-xs text-[#0a3d73] hidden sm:inline whitespace-nowrap">
                {activeFrame.name}
              </span>
            </div>
            <span className="font-mono text-xs font-bold text-[#0b6bcb] bg-white px-2 py-0.5 rounded border border-[#cfe3f7] shadow-2xs whitespace-nowrap">
              {activeFrame.width} × {activeFrame.height}
            </span>
            {activeFrame.aspectRatio && (
              <span className="text-[11px] font-medium text-[#4a6382] bg-white px-1.5 py-0.5 rounded border border-[#cfe3f7] whitespace-nowrap hidden md:inline">
                {activeFrame.aspectRatio}
              </span>
            )}
            <ChevronDown className="w-3.5 h-3.5 text-[#4a6382] group-hover:text-[#0b6bcb] transition shrink-0" />
          </button>

          {isFrameMenuOpen && (
            <div className="absolute top-full mt-2 left-1/2 -translate-x-1/2 w-80 bg-white rounded-xl shadow-xl border border-[#cfe3f7] p-3 z-50 text-xs animate-in fade-in zoom-in-95 duration-100">
              <div className="px-2 py-1 text-[11px] font-bold text-[#4a6382] uppercase tracking-wider">
                Screen Frame Presets
              </div>
              <div className="flex flex-col gap-1 mt-1.5">
                {FRAME_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset)}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg text-left transition cursor-pointer ${
                      activeFrame.id === preset.id
                        ? 'bg-[#e6f2ff] text-[#0b6bcb] font-bold border border-[#b9daf7]'
                        : 'hover:bg-[#f4f9ff] text-[#0a3d73]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      {getDeviceIcon(preset.category, activeFrame.id === preset.id ? "w-4.5 h-4.5 text-[#0b6bcb]" : "w-4.5 h-4.5 text-[#4a6382]")}
                      <span className="text-xs font-semibold">{preset.name}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs opacity-75">{preset.width}×{preset.height}</span>
                      {activeFrame.id === preset.id && <Check className="w-4 h-4 text-[#0b6bcb]" />}
                    </div>
                  </button>
                ))}
              </div>

              <div className="h-px bg-[#cfe3f7] my-2.5" />

              {/* Custom Frame Resolution Input */}
              <form onSubmit={handleApplyCustom} className="p-2.5 bg-[#f4f9ff] rounded-lg border border-[#e2edf8]">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#0a3d73] mb-2">
                  <Sliders className="w-3.5 h-3.5 text-[#0b6bcb]" />
                  <span>Custom Resolution</span>
                </div>
                <div className="flex items-center gap-2 mb-2.5">
                  <input
                    type="number"
                    value={customW}
                    onChange={(e) => setCustomW(e.target.value)}
                    placeholder="Width"
                    min={320}
                    max={3840}
                    className="w-1/2 px-2.5 py-1.5 rounded-lg bg-white border border-[#cfe3f7] text-xs font-mono text-[#0a3d73] focus:border-[#0b6bcb] focus:outline-hidden"
                  />
                  <span className="text-[#4a6382] font-mono font-bold">×</span>
                  <input
                    type="number"
                    value={customH}
                    onChange={(e) => setCustomH(e.target.value)}
                    placeholder="Height"
                    min={320}
                    max={2160}
                    className="w-1/2 px-2.5 py-1.5 rounded-lg bg-white border border-[#cfe3f7] text-xs font-mono text-[#0a3d73] focus:border-[#0b6bcb] focus:outline-hidden"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2 rounded-lg bg-[#0b6bcb] hover:bg-[#0a3d73] text-white text-xs font-bold transition cursor-pointer text-center shadow-xs"
                >
                  Apply Custom Size
                </button>
              </form>
            </div>
          )}
        </div>

        <div className="h-4 w-px bg-[#cfe3f7] hidden sm:block" />

        {/* Undo / Redo */}
        <div className="flex items-center gap-0.5">
          <button
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            className="p-1.5 rounded-md text-[#4a6382] hover:text-[#0a3d73] hover:bg-[#f4f9ff] disabled:opacity-30 disabled:hover:bg-transparent transition cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Ctrl+Y)"
            className="p-1.5 rounded-md text-[#4a6382] hover:text-[#0a3d73] hover:bg-[#f4f9ff] disabled:opacity-30 disabled:hover:bg-transparent transition cursor-pointer"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Right: Autosave Status, Modals, Draft/Publish Actions */}
      <div className="flex items-center gap-2">
        {/* Autosave Status Badge */}
        <div
          title={lastSavedAt ? `Last saved at ${lastSavedAt.toLocaleTimeString()}` : 'Autosave active'}
          className="hidden lg:flex items-center gap-1.5 text-[11px] text-[#4a6382] px-2 py-1 rounded bg-[#f4f9ff] border border-[#cfe3f7]"
        >
          {saveStatus === 'saving' ? (
            <>
              <Loader2 className="w-3 h-3 text-[#0b6bcb] animate-spin" />
              <span>Saving...</span>
            </>
          ) : saveStatus === 'error' ? (
            <>
              <AlertTriangle className="w-3 h-3 text-red-500" />
              <span className="text-red-600">Save Failed</span>
            </>
          ) : saveStatus === 'unsaved' ? (
            <span className="text-amber-600 font-medium">● Unsaved</span>
          ) : (
            <>
              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
              <span>Saved</span>
            </>
          )}
        </div>

        {/* CMS Collections */}
        <button
          onClick={onOpenCollections}
          title="CMS Collections & Datasets"
          className="p-1.5 rounded-md text-[#4a6382] hover:text-[#0a3d73] hover:bg-[#f4f9ff] transition cursor-pointer"
        >
          <Database className="w-4 h-4" />
        </button>

        {/* History */}
        <button
          onClick={onOpenHistory}
          title="Version History & Restore"
          className="p-1.5 rounded-md text-[#4a6382] hover:text-[#0a3d73] hover:bg-[#f4f9ff] transition cursor-pointer"
        >
          <History className="w-4 h-4" />
        </button>

        {/* SEO Settings */}
        <button
          onClick={onOpenSettings}
          title="Page SEO & URL Settings"
          className="p-1.5 rounded-md text-[#4a6382] hover:text-[#0a3d73] hover:bg-[#f4f9ff] transition cursor-pointer"
        >
          <Settings className="w-4 h-4" />
        </button>

        {/* Shortcuts Cheat Sheet */}
        {onOpenShortcuts && (
          <button
            onClick={onOpenShortcuts}
            title="Keyboard Shortcuts Cheat Sheet"
            className="p-1.5 rounded-md text-[#4a6382] hover:text-[#0a3d73] hover:bg-[#f4f9ff] transition cursor-pointer"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
        )}

        {/* Open Live Page Button (when published) */}
        {pageStatus === 'published' && livePageUrl && (
          <a
            href={livePageUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Open published live page in new tab"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 transition cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5 text-emerald-600" />
            <span className="hidden sm:inline">Live Page</span>
          </a>
        )}

        {/* Preview Toggle */}
        <button
          onClick={onTogglePreview}
          title={isPreviewMode ? 'Exit Preview' : 'Preview Site'}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
            isPreviewMode
              ? 'bg-[#0a3d73] text-white border-[#0a3d73]'
              : 'border-[#cfe3f7] bg-white text-[#4a6382] hover:text-[#0a3d73] hover:bg-[#f4f9ff]'
          }`}
        >
          {isPreviewMode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">{isPreviewMode ? 'Edit' : 'Preview'}</span>
        </button>

        {/* Save Draft */}
        <button
          onClick={onSaveDraft}
          className="px-3 py-1.5 rounded-lg border border-[#cfe3f7] bg-white hover:bg-[#f4f9ff] text-xs font-semibold text-[#0a3d73] transition cursor-pointer"
        >
          Save Draft
        </button>

        {/* Unified Publish Action (Single Page or Multipage Site) */}
        <button
          onClick={currentSite && onOpenPublishSite ? onOpenPublishSite : onPublish}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0b6bcb] hover:bg-[#0a3d73] text-white text-xs font-semibold shadow-xs transition cursor-pointer"
          title="Publish live"
        >
          <UploadCloud className="w-3.5 h-3.5" />
          <span>Publish</span>
        </button>
      </div>
    </header>
  );
};
