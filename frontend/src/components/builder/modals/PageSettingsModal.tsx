import React, { useState } from 'react';
import { X, Globe, Share2, Tag, Check } from 'lucide-react';
import type { PageMeta } from '../../../types/builder';

interface PageSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  meta: PageMeta;
  onSave: (updated: PageMeta) => void;
}

export const PageSettingsModal: React.FC<PageSettingsModalProps> = ({
  isOpen,
  onClose,
  meta,
  onSave,
}) => {
  const [title, setTitle] = useState(meta.title || '');
  const [slug, setSlug] = useState(meta.slug || '');
  const [description, setDescription] = useState(meta.description || '');
  const [ogImage, setOgImage] = useState(meta.ogImage || '');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...meta,
      title,
      slug: slug.trim().toLowerCase().replace(/\s+/g, '-'),
      description,
      ogImage,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="bg-[#ffffff] rounded-xl border border-[#cfe3f7] shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#cfe3f7] bg-[#f4f9ff]">
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-[#0b6bcb]" />
            <div>
              <h3 className="font-serif text-base font-semibold text-[#0a3d73]">Page Settings & SEO</h3>
              <p className="text-xs text-[#4a6382]">Configure public URL, meta tags, and social cards</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-[#4a6382] hover:text-[#0a3d73] hover:bg-[#e6f2ff] transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          <div>
            <label className="block text-xs font-semibold text-[#0a3d73] mb-1">Page Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Modern Agency Portfolio"
              required
              className="w-full px-3 py-2 text-xs rounded-lg border border-[#cfe3f7] bg-[#ffffff] text-[#0a3d73] focus:outline-hidden focus:border-[#0b6bcb] focus:ring-1 focus:ring-[#0b6bcb]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0a3d73] mb-1">URL Slug</label>
            <div className="flex items-center rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] px-3 py-2 text-xs text-[#4a6382]">
              <span className="font-mono text-[#0b6bcb] select-none">/pages/</span>
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="agency-portfolio"
                required
                className="w-full bg-transparent text-xs text-[#0a3d73] font-mono focus:outline-hidden"
              />
            </div>
            <p className="text-[10px] text-[#4a6382] mt-1">Visitors access this page at: <code>/pages/{slug || '...'}</code></p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0a3d73] mb-1">SEO Meta Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="A compelling, search-optimized snippet shown in Google results (recommended 120-160 chars)..."
              className="w-full px-3 py-2 text-xs rounded-lg border border-[#cfe3f7] bg-[#ffffff] text-[#0a3d73] focus:outline-hidden focus:border-[#0b6bcb] focus:ring-1 focus:ring-[#0b6bcb]"
            />
            <div className="flex justify-between text-[10px] text-[#4a6382] mt-1">
              <span>Search Engine Result Preview</span>
              <span className={description.length > 160 ? 'text-amber-600 font-semibold' : ''}>
                {description.length}/160 chars
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0a3d73] mb-1 flex items-center gap-1.5">
              <Share2 className="w-3.5 h-3.5 text-[#0b6bcb]" />
              <span>Social Share Card (OG Image URL)</span>
            </label>
            <input
              type="url"
              value={ogImage}
              onChange={(e) => setOgImage(e.target.value)}
              placeholder="https://images.unsplash.com/... or uploaded asset URL"
              className="w-full px-3 py-2 text-xs rounded-lg border border-[#cfe3f7] bg-[#ffffff] text-[#0a3d73] focus:outline-hidden focus:border-[#0b6bcb] focus:ring-1 focus:ring-[#0b6bcb]"
            />
          </div>

          {/* Social Preview Snippet */}
          <div className="p-3 rounded-lg border border-[#cfe3f7] bg-[#f4f9ff]/60">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#0b6bcb] flex items-center gap-1 mb-1.5">
              <Tag className="w-3 h-3" /> Live Google / Social Preview
            </span>
            <div className="text-xs font-semibold text-[#0a3d73] truncate">{title || 'Page Title'}</div>
            <div className="text-[10px] text-emerald-700 font-mono truncate">https://yourdomain.dev/pages/{slug || 'slug'}</div>
            <div className="text-[11px] text-[#4a6382] line-clamp-2 mt-0.5">
              {description || 'No description entered yet. Search engines will generate an automatic snippet.'}
            </div>
          </div>

          {/* Modal Footer */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#cfe3f7]">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg border border-[#cfe3f7] text-xs font-medium text-[#4a6382] hover:bg-[#f4f9ff] transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#0b6bcb] hover:bg-[#0a3d73] text-xs font-medium text-white shadow-xs transition"
            >
              <Check className="w-3.5 h-3.5" />
              Save Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
