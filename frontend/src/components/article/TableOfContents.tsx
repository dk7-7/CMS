import React, { useState } from 'react';
import { AlignLeft, ChevronDown, ChevronUp, ArrowUp } from 'lucide-react';
import type { TocItem } from '../../types/article';

interface TableOfContentsProps {
  items: TocItem[];
  activeId: string;
  variant?: 'sidebar' | 'mobile';
}

export const TableOfContents: React.FC<TableOfContentsProps> = ({
  items,
  activeId,
  variant = 'sidebar',
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  // Smooth scroll to heading with sticky header offset
  const handleScrollTo = (id: string) => {
    setMobileOpen(false);
    const el = document.getElementById(id);
    if (el) {
      const topOffset = 80;
      const elementPosition = el.getBoundingClientRect().top;
      const offsetPosition = elementPosition + window.pageYOffset - topOffset;
      window.scrollTo({
        top: offsetPosition,
        behavior: 'smooth',
      });
    }
  };

  const handleScrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  };

  if (!items || items.length === 0) {
    return null;
  }

  const activeItem = items.find((i) => i.id === activeId) || items[0];

  // 1. Mobile-only Collapsible Drawer
  if (variant === 'mobile') {
    return (
      <div className="lg:hidden mb-8 rounded-lg border border-[#cfe3f7] dark:border-[#1d3d66] bg-[#f4f9ff] dark:bg-[#0d2747] overflow-hidden no-print">
        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          className="w-full px-4 py-3 flex items-center justify-between text-xs font-medium text-[#0a3d73] dark:text-[#e8f3ff] hover:bg-[#e6f2ff] dark:hover:bg-[#0d2747] transition cursor-pointer"
        >
          <div className="flex items-center gap-2 truncate">
            <AlignLeft className="w-3.5 h-3.5 text-[#0b6bcb] dark:text-[#38bdf8] shrink-0" />
            <span className="text-[#4a6382] dark:text-[#4a6382]">On this page:</span>
            <span className="truncate font-serif font-medium">{activeItem ? activeItem.text : 'Overview'}</span>
          </div>
          {mobileOpen ? (
            <ChevronUp className="w-4 h-4 text-[#0b6bcb] dark:text-[#38bdf8] shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#0b6bcb] dark:text-[#38bdf8] shrink-0" />
          )}
        </button>

        {mobileOpen && (
          <nav className="p-3 border-t border-[#cfe3f7] dark:border-[#1d3d66] space-y-1 max-h-72 overflow-y-auto">
            {items.map((item) => (
              <button
                key={item.id}
                onClick={() => handleScrollTo(item.id)}
                className={`w-full text-left py-1.5 px-2 rounded text-xs transition cursor-pointer ${
                  item.level === 3 ? 'pl-6 text-[11px]' : 'font-medium'
                } ${
                  activeId === item.id
                    ? 'bg-[#e6f2ff] dark:bg-[#0b2545] text-[#0b6bcb] dark:text-[#38bdf8] font-semibold'
                    : 'text-[#4a6382] dark:text-[#bae6fd] hover:text-[#0a3d73] dark:hover:text-[#e8f3ff]'
                }`}
              >
                {item.text}
              </button>
            ))}
          </nav>
        )}
      </div>
    );
  }

  // 2. Desktop-only Sticky Navigation Sidebar
  return (
    <aside className="hidden lg:block w-68 xl:w-72 shrink-0 no-print">
      <div className="sticky top-20 space-y-3.5 p-4 rounded-xl border border-[#cfe3f7] dark:border-[#1d3d66] bg-[#f4f9ff] dark:bg-[#0d2747] shadow-2xs">
        {/* Sidebar Header */}
        <div className="flex items-center justify-between pb-2.5 border-b border-[#cfe3f7] dark:border-[#0a3d73]">
          <div className="flex items-center gap-2 text-xs font-medium text-[#0a3d73] dark:text-[#e8f3ff]">
            <AlignLeft className="w-3.5 h-3.5 text-[#0b6bcb] dark:text-[#38bdf8]" />
            <span className="font-serif tracking-tight font-semibold">On this page</span>
          </div>
          <span className="text-[10px] font-mono text-[#4a6382] dark:text-[#4a6382] px-1.5 py-0.5 rounded bg-[#e6f2ff] dark:bg-[#0a3d73]">
            {items.length} sections
          </span>
        </div>

        {/* Navigation Section Links */}
        <nav className="space-y-1 max-h-[calc(100vh-180px)] overflow-y-auto text-xs pr-1 scrollbar-thin">
          <div className="border-l border-[#e6f2ff] dark:border-[#1d3d66] ml-1 pl-2.5 space-y-1">
            {items.map((item) => {
              const isActive = activeId === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleScrollTo(item.id)}
                  title={item.text}
                  className={`w-full text-left py-1 px-2 rounded-md transition-all cursor-pointer block leading-snug truncate ${
                    item.level === 3 ? 'pl-4 text-[11px] text-[#4a6382] dark:text-[#bae6fd]' : 'font-normal'
                  } ${
                    isActive
                      ? 'bg-[#e6f2ff] dark:bg-[#0b2545] text-[#0b6bcb] dark:text-[#38bdf8] font-semibold border-l-2 border-[#0b6bcb] dark:border-[#38bdf8] -ml-[11px] pl-[9px]'
                      : 'text-[#4a6382] dark:text-[#bae6fd] hover:text-[#0a3d73] dark:hover:text-[#e8f3ff] hover:bg-[#f4f9ff] dark:hover:bg-[#0a3d73]'
                  }`}
                >
                  {item.text}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Sidebar Footer: Back to Top */}
        <div className="pt-2 border-t border-[#cfe3f7] dark:border-[#0a3d73] flex items-center justify-between">
          <button
            onClick={handleScrollToTop}
            type="button"
            className="flex items-center gap-1.5 text-[11px] font-mono text-[#0b6bcb] dark:text-[#38bdf8] hover:underline cursor-pointer"
          >
            <ArrowUp className="w-3 h-3" />
            <span>Back to top</span>
          </button>
        </div>
      </div>
    </aside>
  );
};
