import React from 'react';
import type { PageMeta } from '../../../types/builder';
import { Info } from 'lucide-react';

interface PagePropertiesProps {
  pageMeta: PageMeta;
  onUpdatePageMeta: (meta: Partial<PageMeta>) => void;
  onOpenMediaPicker?: (onSelectUrl: (url: string) => void) => void;
}

export const PageProperties: React.FC<PagePropertiesProps> = ({
  pageMeta,
  onUpdatePageMeta,
  onOpenMediaPicker,
}) => {
  return (
    <aside className="w-80 border-l border-[#cfe3f7] bg-white flex flex-col h-full shrink-0 p-4 space-y-4 select-none">
      <div className="pb-3 border-b border-[#cfe3f7]">
        <h3 className="font-serif text-sm font-semibold text-[#0a3d73]">Page Settings</h3>
        <p className="text-[11px] text-[#4a6382] mt-0.5">
          Configure global SEO metadata and page attributes.
        </p>
      </div>

      <div className="space-y-3.5">
        <div>
          <label className="block text-xs font-medium text-[#0a3d73] mb-1">Page Title</label>
          <input
            type="text"
            value={pageMeta.title}
            onChange={(e) => onUpdatePageMeta({ title: e.target.value })}
            className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
            placeholder="Home, About, Pricing..."
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#0a3d73] mb-1">URL Slug</label>
          <div className="flex items-center">
            <span className="px-2.5 py-1.5 text-xs bg-[#e6f2ff] border border-r-0 border-[#cfe3f7] rounded-l-lg text-[#4a6382] font-mono">
              /pages/
            </span>
            <input
              type="text"
              value={pageMeta.slug}
              onChange={(e) => onUpdatePageMeta({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-_]/g, '') })}
              className="w-full px-3 py-1.5 text-xs rounded-r-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb] font-mono"
              placeholder="slug-name"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#0a3d73] mb-1">Meta Description</label>
          <textarea
            rows={3}
            value={pageMeta.description || ''}
            onChange={(e) => onUpdatePageMeta({ description: e.target.value })}
            className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
            placeholder="Search engine summary..."
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#0a3d73] mb-1">OG Social Image URL</label>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={pageMeta.ogImage || ''}
              onChange={(e) => onUpdatePageMeta({ ogImage: e.target.value })}
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb]"
              placeholder="https://..."
            />
            {onOpenMediaPicker && (
              <button
                type="button"
                onClick={() => onOpenMediaPicker((url) => onUpdatePageMeta({ ogImage: url }))}
                className="px-2.5 py-1.5 rounded-lg border border-[#cfe3f7] bg-[#e6f2ff] text-xs text-[#0b6bcb] hover:bg-[#bae6fd] shrink-0 cursor-pointer font-medium"
              >
                Pick
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="pt-4 border-t border-[#cfe3f7]">
        <div className="p-3 rounded-lg bg-[#f4f9ff] border border-[#cfe3f7] text-[11px] text-[#4a6382] space-y-1">
          <div className="flex items-center gap-1 font-semibold text-[#0a3d73]">
            <Info className="w-3.5 h-3.5 text-[#0b6bcb]" />
            <span>Canvas Hint</span>
          </div>
          <p>Click any element on the visual canvas to inspect and edit its properties.</p>
        </div>
      </div>
    </aside>
  );
};
