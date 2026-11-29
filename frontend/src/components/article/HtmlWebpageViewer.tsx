import React, { useState } from 'react';
import { 
  Download, 
  Maximize2, 
  Minimize2, 
  ExternalLink, 
  Monitor, 
  Tablet, 
  Smartphone, 
  Code2,
  Check
} from 'lucide-react';
import type { Article } from '../../types/article';

interface HtmlWebpageViewerProps {
  article: Article;
}

export const HtmlWebpageViewer: React.FC<HtmlWebpageViewerProps> = ({ article }) => {
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);

  const rawHtml = article.body_md || article.body || '';

  // Ensure standard HTML structure if snippet was pasted without head/doctype
  const preparedHtml = React.useMemo(() => {
    const trimmed = rawHtml.trim();
    if (trimmed.toLowerCase().startsWith('<!doctype html') || trimmed.toLowerCase().startsWith('<html')) {
      return trimmed;
    }
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${article.title || 'Webpage Document'}</title>
  <style>
    body { font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 1.5rem; }
  </style>
</head>
<body>
  ${trimmed}
</body>
</html>`;
  }, [rawHtml, article.title]);

  const handleDownload = () => {
    try {
      const blob = new Blob([preparedHtml], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${article.slug || 'webpage'}.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 2500);
    } catch (err) {
      console.error('Download failed:', err);
    }
  };

  const handleOpenNewTab = () => {
    try {
      // Prevent origin escape: render inside an isolated sandboxed iframe rather than top-level origin blob
      const newWin = window.open('', '_blank', 'noopener,noreferrer');
      if (newWin) {
        const escapedHtml = preparedHtml
          .replace(/&/g, '&amp;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;');
        newWin.document.write(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Preview: ${article.title ? article.title.replace(/</g, '&lt;').replace(/>/g, '&gt;') : 'Sandboxed Webpage'}</title>
  <style>body,html{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:#000;}</style>
</head>
<body>
  <iframe sandbox="allow-scripts allow-downloads" srcdoc="${escapedHtml}" style="width:100%;height:100%;border:none;background:#fff;" title="Sandboxed Webpage"></iframe>
</body>
</html>`);
        newWin.document.close();
      }
    } catch (err) {
      console.error('Failed to open sandboxed tab:', err);
    }
  };

  const getViewportWidth = () => {
    if (viewport === 'mobile') return 'max-w-[375px]';
    if (viewport === 'tablet') return 'max-w-[768px]';
    return 'w-full';
  };

  return (
    <div className={`space-y-4 my-8 ${isFullScreen ? 'fixed inset-0 z-50 bg-[#f4f9ff] dark:bg-[#07182e] p-4 sm:p-6 flex flex-col justify-between overflow-hidden' : ''}`}>
      
      {/* Top Controls Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl border border-[#cfe3f7] dark:border-[#1d3d66] bg-[#ffffff] dark:bg-[#0d2747] shadow-2xs">
        
        {/* Left: Document Badge */}
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#e6f2ff] dark:bg-[#1d3d66] flex items-center justify-center text-[#0b6bcb] dark:text-[#38bdf8]">
            <Code2 className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-serif font-semibold text-[#0a3d73] dark:text-[#e8f3ff]">
                Interactive Webpage
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 uppercase font-bold">
                LIVE
              </span>
            </div>
          </div>
        </div>

        {/* Center: Device Viewport Switcher */}
        <div className="hidden sm:flex items-center gap-1 p-1 rounded-lg bg-[#f7f2eb] dark:bg-[#0a3d73] border border-[#cfe3f7] dark:border-[#0b2545]">
          <button
            type="button"
            onClick={() => setViewport('desktop')}
            className={`p-1.5 rounded-md text-xs transition cursor-pointer flex items-center gap-1 ${
              viewport === 'desktop' 
                ? 'bg-white dark:bg-[#07182e] text-[#0b6bcb] dark:text-[#38bdf8] shadow-2xs font-medium' 
                : 'text-[#4a6382] hover:text-[#0a3d73] dark:hover:text-[#e8f3ff]'
            }`}
            title="Desktop 100% width"
          >
            <Monitor className="w-3.5 h-3.5" />
            <span className="text-[11px] hidden md:inline">Desktop</span>
          </button>

          <button
            type="button"
            onClick={() => setViewport('tablet')}
            className={`p-1.5 rounded-md text-xs transition cursor-pointer flex items-center gap-1 ${
              viewport === 'tablet' 
                ? 'bg-white dark:bg-[#07182e] text-[#0b6bcb] dark:text-[#38bdf8] shadow-2xs font-medium' 
                : 'text-[#4a6382] hover:text-[#0a3d73] dark:hover:text-[#e8f3ff]'
            }`}
            title="Tablet 768px width"
          >
            <Tablet className="w-3.5 h-3.5" />
            <span className="text-[11px] hidden md:inline">Tablet</span>
          </button>

          <button
            type="button"
            onClick={() => setViewport('mobile')}
            className={`p-1.5 rounded-md text-xs transition cursor-pointer flex items-center gap-1 ${
              viewport === 'mobile' 
                ? 'bg-white dark:bg-[#07182e] text-[#0b6bcb] dark:text-[#38bdf8] shadow-2xs font-medium' 
                : 'text-[#4a6382] hover:text-[#0a3d73] dark:hover:text-[#e8f3ff]'
            }`}
            title="Mobile 375px width"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span className="text-[11px] hidden md:inline">Mobile</span>
          </button>
        </div>

        {/* Right Actions: Download, Open, Fullscreen */}
        <div className="flex items-center gap-2">
          {/* Download HTML Button */}
          <button
            type="button"
            onClick={handleDownload}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0b6bcb] hover:bg-[#0956a8] dark:bg-[#38bdf8] dark:hover:bg-[#7dd3fc] text-white dark:text-[#07182e] text-xs font-medium transition shadow-xs cursor-pointer"
            title="Download full .html document file"
          >
            {downloadSuccess ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-300 dark:text-emerald-900" />
                <span>Downloaded!</span>
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" />
                <span>Download .html</span>
              </>
            )}
          </button>

          {/* Open In New Tab */}
          <button
            type="button"
            onClick={handleOpenNewTab}
            className="p-1.5 rounded-lg border border-[#cfe3f7] dark:border-[#0b2545] bg-[#f4f9ff] dark:bg-[#0a3d73] text-[#5c4432] dark:text-[#38bdf8] hover:bg-[#e6f2ff] dark:hover:bg-[#0d2747] transition cursor-pointer"
            title="Open sandboxed webpage in new browser tab"
          >
            <ExternalLink className="w-4 h-4" />
          </button>

          {/* Full Screen Toggle */}
          <button
            type="button"
            onClick={() => setIsFullScreen(!isFullScreen)}
            className="p-1.5 rounded-lg border border-[#cfe3f7] dark:border-[#0b2545] bg-[#f4f9ff] dark:bg-[#0a3d73] text-[#5c4432] dark:text-[#38bdf8] hover:bg-[#e6f2ff] dark:hover:bg-[#0d2747] transition cursor-pointer"
            title={isFullScreen ? 'Exit Full Screen' : 'Full Screen View'}
          >
            {isFullScreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>

      </div>

      {/* Sandboxed Webpage Iframe Container */}
      <div className={`w-full flex justify-center transition-all duration-300 ${isFullScreen ? 'flex-1' : ''}`}>
        <div className={`w-full ${getViewportWidth()} transition-all duration-300 ${isFullScreen ? 'h-full flex flex-col' : ''}`}>
          <div className="rounded-xl overflow-hidden border border-[#cfe3f7] dark:border-[#1d3d66] shadow-sm bg-white h-full relative">
            <iframe
              srcDoc={preparedHtml}
              sandbox="allow-scripts allow-downloads"
              className={`w-full border-0 bg-white transition-all ${
                isFullScreen ? 'h-full min-h-[80vh]' : 'min-h-[650px] h-[75vh]'
              }`}
              title={article.title || 'Sandboxed HTML Webpage'}
            />
          </div>
        </div>
      </div>

      {isFullScreen && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => setIsFullScreen(false)}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#0a3d73]/90 text-white text-xs font-medium hover:bg-black transition shadow-lg cursor-pointer backdrop-blur"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            <span>Exit Full Screen</span>
          </button>
        </div>
      )}

    </div>
  );
};
