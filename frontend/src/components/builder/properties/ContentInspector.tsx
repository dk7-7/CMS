import React, { useState, useRef } from 'react';
import type { ComponentNode, NavbarItem } from '../../../types/builder';
import type { PageHierarchyNode } from '../../../types/site';
import { LinkPicker } from './LinkPicker';
import {
  Plus,
  Trash2,
  Sparkles,
  UploadCloud,
  RefreshCw,
  Lock,
  Unlock,
  Image as ImageIcon,
  Video as VideoIcon,
  Check,
  EyeOff,
  Loader2,
  Sliders,
  FolderOpen,
} from 'lucide-react';
import { MediaManagerModal } from '../modals/MediaManagerModal';
import { mediaApi } from '../../../lib/mediaApi';
import type { MediaItem } from '../../../types/media';

interface ContentInspectorProps {
  selectedNode: ComponentNode;
  activeStyles: Record<string, any>;
  handleStyleChange: (prop: string, value: any) => void;
  handlePropChange: (prop: string, value: any) => void;
  onOpenMediaPicker?: (onSelectUrl: (url: string) => void) => void;
  pagesTree?: PageHierarchyNode[];
  rootNode?: ComponentNode | null;
  siteId?: string | null;
  siteSlug?: string;
  onMoveToSite?: () => void;
  onCreateSite?: () => void;
}

export const ContentInspector: React.FC<ContentInspectorProps> = ({
  selectedNode,
  activeStyles,
  handleStyleChange,
  handlePropChange,
  onOpenMediaPicker,
  pagesTree = [],
  rootNode = null,
  siteId = null,
  siteSlug = '',
  onMoveToSite,
  onCreateSite,
}) => {
  // Modal & Upload states
  const [mediaModalOpen, setMediaModalOpen] = useState(false);
  const [mediaModalTarget, setMediaModalTarget] = useState<'image' | 'video' | 'bgMedia' | 'poster'>('image');
  const [isSuggestingAlt, setIsSuggestingAlt] = useState(false);
  const [isDirectUploading, setIsDirectUploading] = useState(false);
  const directFileInputRef = useRef<HTMLInputElement>(null);
  const [uploadTargetKind, setUploadTargetKind] = useState<'image' | 'video' | 'bgMedia' | 'poster'>('image');

  const triggerDirectUpload = (target: 'image' | 'video' | 'bgMedia' | 'poster') => {
    setUploadTargetKind(target);
    if (directFileInputRef.current) {
      directFileInputRef.current.accept = target === 'video' ? 'video/mp4,video/webm' : 'image/jpeg,image/png,image/webp,image/avif,image/gif';
      directFileInputRef.current.click();
    }
  };

  const handleDirectFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const file = files[0];
    setIsDirectUploading(true);
    try {
      const uploaded = await mediaApi.uploadMedia(file);
      applyMediaAsset(uploaded, uploadTargetKind);
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to upload media file');
    } finally {
      setIsDirectUploading(false);
      if (directFileInputRef.current) directFileInputRef.current.value = '';
    }
  };

  const applyMediaAsset = (media: MediaItem, target: 'image' | 'video' | 'bgMedia' | 'poster') => {
    if (target === 'image') {
      handlePropChange('src', media.url);
      handlePropChange('mediaId', media.id);
      handlePropChange('width', media.width);
      handlePropChange('height', media.height);
      handlePropChange('blurhash', media.blurhash);
      handlePropChange('variants', media.variants);
      if (!selectedNode.props.alt && media.alt_text) {
        handlePropChange('alt', media.alt_text);
      }
    } else if (target === 'video') {
      handlePropChange('src', media.url);
      handlePropChange('mediaId', media.id);
      handlePropChange('poster', media.poster_url);
      handlePropChange('duration', media.duration_s);
      handlePropChange('width', media.width);
      handlePropChange('height', media.height);
    } else if (target === 'poster') {
      handlePropChange('poster', media.url);
    } else if (target === 'bgMedia') {
      handlePropChange('bgMedia', {
        type: media.kind,
        url: media.url,
        mediaId: media.id,
        poster: media.poster_url,
        overlayColor: selectedNode.props.bgMedia?.overlayColor || 'rgba(10, 61, 115, 0.4)',
      });
    }
  };

  const handleSuggestAlt = async () => {
    setIsSuggestingAlt(true);
    try {
      const mediaId = selectedNode.props.mediaId;
      if (mediaId) {
        const suggestion = await mediaApi.suggestAltText(mediaId);
        if (suggestion) {
          handlePropChange('alt', suggestion);
          return;
        }
      }
      const fallback = `Photograph of ${selectedNode.name || 'visual element'}`;
      handlePropChange('alt', fallback);
    } catch (err) {
      console.warn('Alt suggestion error:', err);
    } finally {
      setIsSuggestingAlt(false);
    }
  };
  return (
    <div className="space-y-4">
      {/* SECTION PROPS */}
      {selectedNode.type === 'section' && (
        <div className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[#0a3d73] mb-1">Content Alignment</label>
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#f4f9ff] border border-[#cfe3f7] rounded-lg text-xs text-center">
              {(['left', 'center', 'right'] as const).map((align) => (
                <button
                  key={align}
                  type="button"
                  onClick={() => {
                    const alignFlex = align === 'left' ? 'flex-start' : align === 'right' ? 'flex-end' : 'center';
                    handleStyleChange('alignItems', alignFlex);
                    handleStyleChange('textAlign', align);
                  }}
                  className={`py-1.5 rounded capitalize transition cursor-pointer font-medium ${
                    activeStyles.textAlign === align || (align === 'center' && !activeStyles.textAlign)
                      ? 'bg-[#0b6bcb] text-white shadow-xs'
                      : 'text-[#4a6382] hover:text-[#0a3d73]'
                  }`}
                >
                  {align}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-[#0a3d73] mb-1">Min Height</label>
              <input
                type="text"
                value={activeStyles.minHeight || '480px'}
                onChange={(e) => handleStyleChange('minHeight', e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
                placeholder="480px, 100vh"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0a3d73] mb-1">Max Width</label>
              <input
                type="text"
                value={activeStyles.maxWidth || '1200px'}
                onChange={(e) => handleStyleChange('maxWidth', e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
                placeholder="1200px, 100%"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-[#0a3d73] mb-1">Vertical Padding</label>
              <input
                type="text"
                value={activeStyles.paddingTop || '80px'}
                onChange={(e) => {
                  handleStyleChange('paddingTop', e.target.value);
                  handleStyleChange('paddingBottom', e.target.value);
                }}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
                placeholder="80px"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0a3d73] mb-1">Horizontal Padding</label>
              <input
                type="text"
                value={activeStyles.paddingLeft || '24px'}
                onChange={(e) => {
                  handleStyleChange('paddingLeft', e.target.value);
                  handleStyleChange('paddingRight', e.target.value);
                }}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
                placeholder="24px"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#0a3d73] mb-1">Children Gap</label>
            <input
              type="text"
              value={activeStyles.gap || '20px'}
              onChange={(e) => handleStyleChange('gap', e.target.value)}
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
              placeholder="16px, 24px"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#0a3d73] mb-1">Background Color</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={activeStyles.backgroundColor || '#f4f9ff'}
                onChange={(e) => handleStyleChange('backgroundColor', e.target.value)}
                className="w-8 h-8 rounded border border-[#cfe3f7] cursor-pointer"
              />
              <input
                type="text"
                value={activeStyles.backgroundColor || '#f4f9ff'}
                onChange={(e) => handleStyleChange('backgroundColor', e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb] font-mono"
              />
            </div>
          </div>

          {/* Section Background Media (Image or Looping Video) */}
          <div className="p-3 bg-[#f4f9ff] border border-[#cfe3f7] rounded-xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#0a3d73] flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-[#0b6bcb]" />
                Background Media
              </span>
              {selectedNode.props.bgMedia && (
                <button
                  type="button"
                  onClick={() => handlePropChange('bgMedia', null)}
                  className="text-[11px] text-red-500 hover:text-red-700 font-medium cursor-pointer"
                >
                  Remove
                </button>
              )}
            </div>

            {selectedNode.props.bgMedia ? (
              <div className="space-y-2">
                <div className="text-[11px] text-[#4a6382] font-mono truncate bg-white p-2 rounded-lg border border-[#cfe3f7]">
                  <span className="uppercase font-bold text-[#0b6bcb] mr-1.5">[{selectedNode.props.bgMedia.type}]</span>
                  {selectedNode.props.bgMedia.url}
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#0a3d73] mb-1">Contrast Overlay Color</label>
                  <input
                    type="text"
                    value={selectedNode.props.bgMedia.overlayColor || 'rgba(10, 61, 115, 0.4)'}
                    onChange={(e) =>
                      handlePropChange('bgMedia', {
                        ...selectedNode.props.bgMedia,
                        overlayColor: e.target.value,
                      })
                    }
                    className="w-full px-2.5 py-1 text-xs font-mono rounded border border-[#cfe3f7] bg-white text-[#0a3d73] focus:border-[#0b6bcb]"
                    placeholder="rgba(10, 61, 115, 0.4)"
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMediaModalTarget('bgMedia');
                    setMediaModalOpen(true);
                  }}
                  className="py-1.5 px-2 rounded-lg border border-[#cfe3f7] bg-white hover:bg-[#e6f2ff] text-xs font-semibold text-[#0a3d73] flex items-center justify-center gap-1 transition cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-[#0b6bcb]" />
                  <span>Choose Media</span>
                </button>
                <button
                  type="button"
                  onClick={() => triggerDirectUpload('bgMedia')}
                  disabled={isDirectUploading}
                  className="py-1.5 px-2 rounded-lg border border-[#0b6bcb] bg-[#0b6bcb] hover:bg-[#0a3d73] text-white text-xs font-semibold flex items-center justify-center gap-1 transition cursor-pointer disabled:opacity-50"
                >
                  {isDirectUploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UploadCloud className="w-3.5 h-3.5" />}
                  <span>Upload Media</span>
                </button>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#0a3d73] mb-1">
              Section Anchor ID (for in-page #links)
            </label>
            <div className="flex items-center gap-1.5">
              <span className="text-[#0b6bcb] font-mono font-bold text-xs">#</span>
              <input
                type="text"
                value={selectedNode.props.anchorId || selectedNode.props.id || ''}
                onChange={(e) => handlePropChange('anchorId', e.target.value.replace(/^#/, ''))}
                placeholder="e.g. features, pricing, contact"
                className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-hidden focus:border-[#0b6bcb]"
              />
            </div>
            <p className="text-[10px] text-[#71879d] mt-1">Allows buttons and links to jump directly to this section.</p>
          </div>
        </div>
      )}

      {/* CONTAINER / COLUMNS / GRID PROPS */}
      {(selectedNode.type === 'container' || selectedNode.type === 'columns' || selectedNode.type === 'grid') && (
        <div className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-[#0a3d73] mb-1">Display Mode</label>
              <select
                value={activeStyles.display || (selectedNode.type === 'grid' ? 'grid' : 'flex')}
                onChange={(e) => handleStyleChange('display', e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
              >
                <option value="flex">Flexbox</option>
                <option value="grid">CSS Grid</option>
                <option value="block">Block</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0a3d73] mb-1">Direction / Flow</label>
              <select
                value={activeStyles.flexDirection || 'row'}
                onChange={(e) => handleStyleChange('flexDirection', e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
              >
                <option value="row">Row (Horizontal)</option>
                <option value="column">Column (Vertical)</option>
                <option value="row-reverse">Row Reverse</option>
                <option value="column-reverse">Column Reverse</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-[#0a3d73] mb-1">Gap Between Items</label>
              <input
                type="text"
                value={activeStyles.gap || '16px'}
                onChange={(e) => handleStyleChange('gap', e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
                placeholder="16px, 24px"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0a3d73] mb-1">Alignment</label>
              <select
                value={activeStyles.alignItems || 'center'}
                onChange={(e) => handleStyleChange('alignItems', e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
              >
                <option value="flex-start">Start</option>
                <option value="center">Center</option>
                <option value="flex-end">End</option>
                <option value="stretch">Stretch</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* DIVIDER PROPS */}
      {selectedNode.type === 'divider' && (
        <div className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-[#0a3d73] mb-1">Thickness</label>
              <input
                type="text"
                value={selectedNode.props.thickness || '1px'}
                onChange={(e) => handlePropChange('thickness', e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
                placeholder="1px, 2px"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0a3d73] mb-1">Style</label>
              <select
                value={selectedNode.props.variant || 'solid'}
                onChange={(e) => handlePropChange('variant', e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
              >
                <option value="solid">Solid</option>
                <option value="dashed">Dashed</option>
                <option value="dotted">Dotted</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#0a3d73] mb-1">Divider Color</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={selectedNode.props.color || '#cfe3f7'}
                onChange={(e) => handlePropChange('color', e.target.value)}
                className="w-8 h-8 rounded border border-[#cfe3f7] cursor-pointer"
              />
              <input
                type="text"
                value={selectedNode.props.color || '#cfe3f7'}
                onChange={(e) => handlePropChange('color', e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb] font-mono"
              />
            </div>
          </div>
        </div>
      )}

      {/* SPACER PROPS */}
      {selectedNode.type === 'spacer' && (
        <div>
          <label className="block text-xs font-medium text-[#0a3d73] mb-1">Height</label>
          <input
            type="text"
            value={selectedNode.props.height || '32px'}
            onChange={(e) => handlePropChange('height', e.target.value)}
            className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
            placeholder="32px, 48px, 64px"
          />
        </div>
      )}

      {/* HEADING PROPS */}
      {selectedNode.type === 'heading' && (
        <div className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[#0a3d73] mb-1">Heading Text</label>
            <textarea
              rows={3}
              value={selectedNode.props.text || ''}
              onChange={(e) => handlePropChange('text', e.target.value)}
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#0a3d73] mb-1">Heading Tag Level</label>
            <select
              value={selectedNode.props.level || 2}
              onChange={(e) => handlePropChange('level', parseInt(e.target.value, 10))}
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
            >
              <option value={1}>H1 (Main Page Title)</option>
              <option value={2}>H2 (Major Section Title)</option>
              <option value={3}>H3 (Subheading)</option>
              <option value={4}>H4 (Card Headline)</option>
              <option value={5}>H5 (Small Headline)</option>
              <option value={6}>H6 (Eyebrow Tag)</option>
            </select>
          </div>
        </div>
      )}

      {/* PARAGRAPH TEXT PROPS */}
      {selectedNode.type === 'text' && (
        <div>
          <label className="block text-xs font-medium text-[#0a3d73] mb-1">Paragraph Content</label>
          <textarea
            rows={5}
            value={selectedNode.props.content !== undefined ? selectedNode.props.content : selectedNode.props.text || ''}
            onChange={(e) => {
              if (selectedNode.props.content !== undefined) {
                handlePropChange('content', e.target.value);
              } else {
                handlePropChange('text', e.target.value);
              }
            }}
            className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
            placeholder="Enter paragraph text..."
          />
        </div>
      )}

      {/* BUTTON PROPS */}
      {selectedNode.type === 'button' && (
        <div className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[#0a3d73] mb-1">Button Label</label>
            <input
              type="text"
              value={selectedNode.props.label || ''}
              onChange={(e) => handlePropChange('label', e.target.value)}
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#0a3d73] mb-1">Button Variant</label>
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#f4f9ff] border border-[#cfe3f7] rounded-lg text-xs text-center">
              {(['primary', 'secondary', 'outline'] as const).map((variant) => (
                <button
                  key={variant}
                  type="button"
                  onClick={() => {
                    handlePropChange('variant', variant);
                    if (variant === 'primary') {
                      handleStyleChange('backgroundColor', '#0b6bcb');
                      handleStyleChange('color', '#ffffff');
                      handleStyleChange('borderWidth', '0px');
                    } else if (variant === 'secondary') {
                      handleStyleChange('backgroundColor', '#e6f2ff');
                      handleStyleChange('color', '#0a3d73');
                      handleStyleChange('borderWidth', '1px');
                      handleStyleChange('borderColor', '#cfe3f7');
                    } else {
                      handleStyleChange('backgroundColor', 'transparent');
                      handleStyleChange('color', '#0b6bcb');
                      handleStyleChange('borderWidth', '1px');
                      handleStyleChange('borderColor', '#0b6bcb');
                    }
                  }}
                  className={`py-1 rounded capitalize transition cursor-pointer font-medium ${
                    (selectedNode.props.variant || 'primary') === variant
                      ? 'bg-[#0b6bcb] text-white shadow-xs'
                      : 'text-[#4a6382] hover:text-[#0a3d73]'
                  }`}
                >
                  {variant}
                </button>
              ))}
            </div>
          </div>
          <LinkPicker
            value={selectedNode.props.link || selectedNode.props.href}
            onChange={(newLink) => {
              handlePropChange('link', newLink);
              if (newLink?.target) handlePropChange('target', newLink.target);
            }}
            pagesTree={pagesTree}
            rootNode={rootNode}
            siteId={siteId}
            siteSlug={siteSlug}
            onMoveToSite={onMoveToSite}
            onCreateSite={onCreateSite}
          />
        </div>
      )}

      {/* IMAGE PROPS */}
      {selectedNode.type === 'image' && (
        <div className="space-y-4">
          {/* Quick Media Action Bar */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setMediaModalTarget('image');
                setMediaModalOpen(true);
              }}
              className="flex-1 py-1.5 px-3 rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] hover:bg-[#e6f2ff] text-xs font-semibold text-[#0a3d73] flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5 text-[#0b6bcb]" />
              <span>Choose from Library</span>
            </button>
            <button
              type="button"
              onClick={() => triggerDirectUpload('image')}
              disabled={isDirectUploading}
              className="py-1.5 px-3 rounded-lg border border-[#0b6bcb] bg-[#0b6bcb] hover:bg-[#0a3d73] text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
            >
              {isDirectUploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UploadCloud className="w-3.5 h-3.5" />}
              <span>Upload</span>
            </button>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#0a3d73] mb-1">Image URL</label>
            <input
              type="text"
              value={selectedNode.props.src || ''}
              onChange={(e) => handlePropChange('src', e.target.value)}
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
              placeholder="https://images.unsplash.com/... or uploaded asset"
            />
          </div>

          {/* Alt Text & Decorative */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-medium text-[#0a3d73]">Alt Text (Accessibility)</label>
              <button
                type="button"
                onClick={handleSuggestAlt}
                disabled={isSuggestingAlt || selectedNode.props.decorative}
                className="text-[11px] text-[#0b6bcb] hover:text-[#0a3d73] font-medium flex items-center gap-1 cursor-pointer disabled:opacity-40"
                title="Use AI to generate alt text suggestion"
              >
                {isSuggestingAlt ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3 text-amber-500" />}
                <span>Suggest Alt</span>
              </button>
            </div>
            <input
              type="text"
              value={selectedNode.props.decorative ? '' : selectedNode.props.alt || ''}
              onChange={(e) => handlePropChange('alt', e.target.value)}
              disabled={selectedNode.props.decorative}
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb] disabled:opacity-50"
              placeholder={selectedNode.props.decorative ? 'Decorative image (no alt text required)' : 'Describe what is seen in the image...'}
            />
            <label className="flex items-center gap-2 mt-1.5 cursor-pointer text-xs text-[#4a6382]">
              <input
                type="checkbox"
                checked={selectedNode.props.decorative || false}
                onChange={(e) => {
                  handlePropChange('decorative', e.target.checked);
                  if (e.target.checked) handlePropChange('alt', '');
                }}
                className="rounded text-[#0b6bcb]"
              />
              <span>Decorative image (hide from screen readers)</span>
            </label>
          </div>

          {/* Aspect Ratio & Object Fit */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-[#0a3d73] mb-1">Aspect Ratio</label>
              <select
                value={selectedNode.props.aspectRatio || 'auto'}
                onChange={(e) => handlePropChange('aspectRatio', e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
              >
                <option value="auto">Auto / Natural</option>
                <option value="16/9">16 : 9 (Widescreen)</option>
                <option value="4/3">4 : 3 (Standard)</option>
                <option value="1/1">1 : 1 (Square)</option>
                <option value="3/2">3 : 2 (Photo)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0a3d73] mb-1">Object Fit</label>
              <select
                value={selectedNode.props.objectFit || 'cover'}
                onChange={(e) => handlePropChange('objectFit', e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
              >
                <option value="cover">Cover (Fill space)</option>
                <option value="contain">Contain (Fit inside)</option>
                <option value="fill">Fill (Stretch)</option>
              </select>
            </div>
          </div>

          {/* 3x3 Focal Point Grid Picker */}
          <div>
            <label className="block text-xs font-medium text-[#0a3d73] mb-1">Focal Point</label>
            <div className="grid grid-cols-3 gap-1.5 p-2 bg-[#f4f9ff] border border-[#cfe3f7] rounded-xl w-32 mx-auto">
              {[
                { label: 'TL', val: 'top left' },
                { label: 'TC', val: 'top center' },
                { label: 'TR', val: 'top right' },
                { label: 'CL', val: 'center left' },
                { label: 'CC', val: 'center' },
                { label: 'CR', val: 'center right' },
                { label: 'BL', val: 'bottom left' },
                { label: 'BC', val: 'bottom center' },
                { label: 'BR', val: 'bottom right' },
              ].map((pos) => {
                const currentFocal = selectedNode.props.focalPoint || activeStyles.objectPosition || 'center';
                const isSelectedFocal = currentFocal === pos.val;
                return (
                  <button
                    key={pos.val}
                    type="button"
                    onClick={() => {
                      handlePropChange('focalPoint', pos.val);
                      handleStyleChange('objectPosition', pos.val);
                    }}
                    className={`h-7 rounded text-[10px] font-mono font-semibold transition cursor-pointer flex items-center justify-center ${
                      isSelectedFocal
                        ? 'bg-[#0b6bcb] text-white shadow-xs'
                        : 'bg-white hover:bg-[#e6f2ff] text-[#4a6382] border border-[#cfe3f7]'
                    }`}
                  >
                    {pos.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 border-t border-[#cfe3f7]">
            <LinkPicker
              value={selectedNode.props.link || selectedNode.props.href}
              onChange={(newLink) => handlePropChange('link', newLink)}
              pagesTree={pagesTree}
              rootNode={rootNode}
              siteId={siteId}
              siteSlug={siteSlug}
              onMoveToSite={onMoveToSite}
              onCreateSite={onCreateSite}
              label="Image Click Link (Optional)"
            />
          </div>
        </div>
      )}

      {/* VIDEO PROPS */}
      {selectedNode.type === 'video' && (
        <div className="space-y-4">
          {/* Quick Media Action Bar */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setMediaModalTarget('video');
                setMediaModalOpen(true);
              }}
              className="flex-1 py-1.5 px-3 rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] hover:bg-[#e6f2ff] text-xs font-semibold text-[#0a3d73] flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5 text-[#0b6bcb]" />
              <span>Choose from Library</span>
            </button>
            <button
              type="button"
              onClick={() => triggerDirectUpload('video')}
              disabled={isDirectUploading}
              className="py-1.5 px-3 rounded-lg border border-[#0b6bcb] bg-[#0b6bcb] hover:bg-[#0a3d73] text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
            >
              {isDirectUploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UploadCloud className="w-3.5 h-3.5" />}
              <span>Upload Video</span>
            </button>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#0a3d73] mb-1">Video URL (MP4, WebM, or YouTube/Vimeo)</label>
            <input
              type="text"
              value={selectedNode.props.src || ''}
              onChange={(e) => handlePropChange('src', e.target.value)}
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
              placeholder="https://...mp4 or /api/v1/media/..."
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#0a3d73] mb-1">Poster Image Frame URL</label>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={selectedNode.props.poster || ''}
                onChange={(e) => handlePropChange('poster', e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
                placeholder="Poster image preview URL..."
              />
              <button
                type="button"
                onClick={() => {
                  setMediaModalTarget('poster');
                  setMediaModalOpen(true);
                }}
                className="px-2.5 py-1.5 rounded-lg border border-[#cfe3f7] bg-[#e6f2ff] text-xs text-[#0b6bcb] hover:bg-[#bae6fd] shrink-0 cursor-pointer font-medium"
              >
                Pick
              </button>
            </div>
          </div>

          {/* Video Playback Options */}
          <div className="grid grid-cols-2 gap-3 text-xs text-[#0a3d73] p-3 bg-[#f4f9ff] border border-[#cfe3f7] rounded-xl">
            <label className="flex items-center gap-2 cursor-pointer font-medium">
              <input
                type="checkbox"
                checked={selectedNode.props.controls ?? true}
                onChange={(e) => handlePropChange('controls', e.target.checked)}
                className="rounded text-[#0b6bcb]"
              />
              <span>Show Controls</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer font-medium">
              <input
                type="checkbox"
                checked={selectedNode.props.loop || false}
                onChange={(e) => handlePropChange('loop', e.target.checked)}
                className="rounded text-[#0b6bcb]"
              />
              <span>Loop Playback</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer font-medium col-span-2">
              <input
                type="checkbox"
                checked={selectedNode.props.autoPlay || false}
                onChange={(e) => {
                  handlePropChange('autoPlay', e.target.checked);
                  if (e.target.checked) {
                    handlePropChange('muted', true);
                    handlePropChange('playsInline', true);
                  }
                }}
                className="rounded text-[#0b6bcb]"
              />
              <span>Autoplay (Muted & Playsinline)</span>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-[#0a3d73] mb-1">Preload</label>
              <select
                value={selectedNode.props.preload || 'metadata'}
                onChange={(e) => handlePropChange('preload', e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
              >
                <option value="metadata">Metadata (Default)</option>
                <option value="auto">Auto (Full)</option>
                <option value="none">None (Save bandwidth)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0a3d73] mb-1">Captions (.vtt)</label>
              <input
                type="text"
                value={selectedNode.props.captionUrl || ''}
                onChange={(e) => handlePropChange('captionUrl', e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
                placeholder="/subtitles.vtt"
              />
            </div>
          </div>
        </div>
      )}

      {/* NAVBAR PROPS */}
      {selectedNode.type === 'navbar' && (
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#0a3d73] mb-1">Brand / Logo Name</label>
            <input
              type="text"
              value={selectedNode.props.brandName || ''}
              onChange={(e) => handlePropChange('brandName', e.target.value)}
              placeholder="e.g. My Website"
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] focus:bg-white focus:outline-hidden focus:border-[#0b6bcb]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#0a3d73] mb-1.5">Navigation Mode</label>
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#f4f9ff] border border-[#cfe3f7] rounded-lg text-xs text-center font-medium">
              <button
                type="button"
                onClick={() => handlePropChange('navMode', 'auto')}
                className={`py-1.5 rounded transition cursor-pointer ${
                  (selectedNode.props.navMode || 'auto') === 'auto'
                    ? 'bg-[#0b6bcb] text-white shadow-xs'
                    : 'text-[#4a6382] hover:text-[#0a3d73]'
                }`}
              >
                Auto (Site Pages)
              </button>
              <button
                type="button"
                onClick={() => handlePropChange('navMode', 'manual')}
                className={`py-1.5 rounded transition cursor-pointer ${
                  selectedNode.props.navMode === 'manual'
                    ? 'bg-[#0b6bcb] text-white shadow-xs'
                    : 'text-[#4a6382] hover:text-[#0a3d73]'
                }`}
              >
                Manual Items
              </button>
            </div>
          </div>

          {(selectedNode.props.navMode || 'auto') === 'auto' ? (
            <div className="p-3 bg-[#f4f9ff] border border-[#cfe3f7] rounded-lg space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#0a3d73]">
                <Sparkles className="w-4 h-4 text-[#0b6bcb]" />
                <span>Auto-Synced with Site Pages</span>
              </div>
              <p className="text-[11px] text-[#4a6382] leading-relaxed">
                Navigation links are automatically generated from your site pages marked "Show in Nav", in sort order. Nested child pages automatically appear as hover dropdown menus.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-[#0a3d73]">Custom Menu Items</label>
                <button
                  type="button"
                  onClick={() => {
                    const currentItems: NavbarItem[] = selectedNode.props.items || [];
                    const newItem: NavbarItem = {
                      id: `nav-${Date.now()}`,
                      label: `Link ${currentItems.length + 1}`,
                      link: { type: 'page', pageId: '' },
                      children: [],
                    };
                    handlePropChange('items', [...currentItems, newItem]);
                  }}
                  className="flex items-center gap-1 text-[11px] font-semibold text-[#0b6bcb] hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Link
                </button>
              </div>

              {((selectedNode.props.items as NavbarItem[]) || []).map((item, itemIdx) => (
                <div key={item.id || itemIdx} className="p-3 border border-[#cfe3f7] bg-white rounded-lg space-y-2.5 shadow-2xs">
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={item.label}
                      onChange={(e) => {
                        const items = [...((selectedNode.props.items as NavbarItem[]) || [])];
                        items[itemIdx] = { ...items[itemIdx], label: e.target.value };
                        handlePropChange('items', items);
                      }}
                      placeholder="Menu label"
                      className="px-2.5 py-1 text-xs font-semibold rounded border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] focus:bg-white focus:border-[#0b6bcb] flex-1"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const items = ((selectedNode.props.items as NavbarItem[]) || []).filter((_, idx) => idx !== itemIdx);
                        handlePropChange('items', items);
                      }}
                      className="text-red-500 hover:text-red-700 p-1 cursor-pointer"
                      title="Remove Menu Item"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <LinkPicker
                    value={item.link}
                    onChange={(newLink) => {
                      const items = [...((selectedNode.props.items as NavbarItem[]) || [])];
                      items[itemIdx] = { ...items[itemIdx], link: newLink };
                      handlePropChange('items', items);
                    }}
                    pagesTree={pagesTree}
                    rootNode={rootNode}
                    siteId={siteId}
                    siteSlug={siteSlug}
                    onMoveToSite={onMoveToSite}
                    onCreateSite={onCreateSite}
                    label="Destination"
                  />

                  {/* Nested Dropdown Sub-Items (1 level) */}
                  <div className="pt-2 border-t border-[#f0f4f9] space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] uppercase font-bold text-[#4a6382] tracking-wider">
                        Dropdown Sub-Items
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const items = [...((selectedNode.props.items as NavbarItem[]) || [])];
                          const subItems = items[itemIdx].children || [];
                          items[itemIdx] = {
                            ...items[itemIdx],
                            children: [
                              ...subItems,
                              {
                                id: `sub-${Date.now()}`,
                                label: `Sub-item ${subItems.length + 1}`,
                                link: { type: 'page', pageId: '' },
                              },
                            ],
                          };
                          handlePropChange('items', items);
                        }}
                        className="text-[10px] font-semibold text-[#0b6bcb] hover:underline flex items-center gap-0.5 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" /> Add Dropdown Item
                      </button>
                    </div>

                    {(item.children || []).map((subItem, subIdx) => (
                      <div key={subItem.id || subIdx} className="border border-[#cfe3f7] bg-[#f4f9ff]/60 p-2.5 rounded-lg space-y-1.5 ml-2">
                        <div className="flex items-center justify-between gap-1.5">
                          <input
                            type="text"
                            value={subItem.label}
                            onChange={(e) => {
                              const items = [...((selectedNode.props.items as NavbarItem[]) || [])];
                              const subItems = [...(items[itemIdx].children || [])];
                              subItems[subIdx] = { ...subItems[subIdx], label: e.target.value };
                              items[itemIdx] = { ...items[itemIdx], children: subItems };
                              handlePropChange('items', items);
                            }}
                            placeholder="Sub-item label"
                            className="px-2 py-0.5 text-xs rounded border border-[#cfe3f7] bg-white text-[#0a3d73] flex-1"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const items = [...((selectedNode.props.items as NavbarItem[]) || [])];
                              items[itemIdx] = {
                                ...items[itemIdx],
                                children: (items[itemIdx].children || []).filter((_, idx) => idx !== subIdx),
                              };
                              handlePropChange('items', items);
                            }}
                            className="text-red-400 hover:text-red-600 p-0.5 cursor-pointer"
                            title="Remove Sub-item"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                        <LinkPicker
                          value={subItem.link}
                          onChange={(newLink) => {
                            const items = [...((selectedNode.props.items as NavbarItem[]) || [])];
                            const subItems = [...(items[itemIdx].children || [])];
                            subItems[subIdx] = { ...subItems[subIdx], link: newLink };
                            items[itemIdx] = { ...items[itemIdx], children: subItems };
                            handlePropChange('items', items);
                          }}
                          pagesTree={pagesTree}
                          rootNode={rootNode}
                          siteId={siteId}
                          siteSlug={siteSlug}
                          onMoveToSite={onMoveToSite}
                          onCreateSite={onCreateSite}
                          label="Sub-item Destination"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Sticky and CTA Button */}
          <div className="pt-2 border-t border-[#cfe3f7] space-y-3">
            <label className="flex items-center gap-2 cursor-pointer text-xs text-[#0a3d73] font-medium">
              <input
                type="checkbox"
                checked={selectedNode.props.sticky || false}
                onChange={(e) => handlePropChange('sticky', e.target.checked)}
                className="rounded text-[#0b6bcb]"
              />
              <span>Sticky to Top on Scroll</span>
            </label>

            <div className="space-y-2">
              <label className="flex items-center gap-2 cursor-pointer text-xs text-[#0a3d73] font-medium">
                <input
                  type="checkbox"
                  checked={selectedNode.props.showCta || false}
                  onChange={(e) => handlePropChange('showCta', e.target.checked)}
                  className="rounded text-[#0b6bcb]"
                />
                <span>Show Action / CTA Button</span>
              </label>

              {selectedNode.props.showCta && (
                <div className="pl-4 space-y-2">
                  <input
                    type="text"
                    value={selectedNode.props.ctaLabel || 'Contact Us'}
                    onChange={(e) => handlePropChange('ctaLabel', e.target.value)}
                    placeholder="Button label"
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] focus:bg-white focus:border-[#0b6bcb]"
                  />
                  <LinkPicker
                    value={selectedNode.props.ctaLink}
                    onChange={(newLink) => handlePropChange('ctaLink', newLink)}
                    pagesTree={pagesTree}
                    rootNode={rootNode}
                    siteId={siteId}
                    siteSlug={siteSlug}
                    onMoveToSite={onMoveToSite}
                    onCreateSite={onCreateSite}
                    label="Button Destination"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Hidden file input for direct uploads */}
      <input
        type="file"
        ref={directFileInputRef}
        onChange={handleDirectFileChange}
        className="hidden"
      />

      {/* Media Manager Modal */}
      <MediaManagerModal
        isOpen={mediaModalOpen}
        onClose={() => setMediaModalOpen(false)}
        onSelectMedia={(media) => applyMediaAsset(media, mediaModalTarget)}
        filterKind={mediaModalTarget === 'video' ? 'video' : 'all'}
      />
    </div>
  );
};
