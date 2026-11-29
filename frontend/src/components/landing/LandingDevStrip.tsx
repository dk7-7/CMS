import React, { useState } from 'react';
import { Terminal, Copy, Check, FileCode, ArrowUpRight } from 'lucide-react';

export const LandingDevStrip: React.FC = () => {
  const [copied, setCopied] = useState(false);
  const sampleEndpoint = 'GET /api/v1/content/{id}?format=md';

  const handleCopy = () => {
    navigator.clipboard.writeText('http://127.0.0.1:8000/api/v1/content/{id}?format=md');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section id="for-developers" className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-[#cfe3f7] dark:border-[#1d3d66] bg-[#ffffff] dark:bg-[#0d2747] p-8 sm:p-10 shadow-sm space-y-6">
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-xl space-y-2">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-[#0b6bcb] dark:text-[#38bdf8]" />
              <span className="text-xs font-mono uppercase tracking-wider text-[#0b6bcb] dark:text-[#38bdf8] font-semibold">
                For Developers & Agents
              </span>
            </div>
            <h3 className="font-serif text-2xl text-[#0a3d73] dark:text-[#e8f3ff] font-normal">
              Structured for Machines & AI Pipelines
            </h3>
            <p className="text-xs sm:text-sm text-[#4a6382] dark:text-[#bae6fd] leading-relaxed">
              Every article is also available as clean, sanitized Markdown for AI tools, LLM fine-tuning, and automated scrapers with zero layout interference.
            </p>
          </div>

          {/* Quick Spec Links */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0 text-xs font-mono">
            <a
              href="http://127.0.0.1:8000/docs"
              target="_blank"
              rel="noreferrer"
              className="px-3 py-1.5 rounded-lg border border-[#cfe3f7] dark:border-[#1d3d66] bg-[#f4f9ff] dark:bg-[#0a3d73] text-[#0b6bcb] dark:text-[#38bdf8] hover:bg-[#e6f2ff] dark:hover:bg-[#0d2747] transition flex items-center gap-1.5"
            >
              <FileCode className="w-3.5 h-3.5" />
              <span>Swagger API Docs</span>
              <ArrowUpRight className="w-3 h-3 opacity-60" />
            </a>
            <a
              href="/llms.txt"
              className="px-3 py-1.5 rounded-lg border border-[#cfe3f7] dark:border-[#1d3d66] bg-[#f4f9ff] dark:bg-[#0a3d73] text-[#0b6bcb] dark:text-[#38bdf8] hover:bg-[#e6f2ff] dark:hover:bg-[#0d2747] transition flex items-center gap-1.5"
            >
              <span>/llms.txt</span>
              <ArrowUpRight className="w-3 h-3 opacity-60" />
            </a>
            <a
              href="/sitemap.xml"
              className="px-3 py-1.5 rounded-lg border border-[#cfe3f7] dark:border-[#1d3d66] bg-[#f4f9ff] dark:bg-[#0a3d73] text-[#0b6bcb] dark:text-[#38bdf8] hover:bg-[#e6f2ff] dark:hover:bg-[#0d2747] transition flex items-center gap-1.5"
            >
              <span>/sitemap.xml</span>
              <ArrowUpRight className="w-3 h-3 opacity-60" />
            </a>
          </div>
        </div>

        {/* Code Snippet Box */}
        <div className="rounded-xl bg-[#0d2747] text-gray-200 p-4 font-mono text-xs flex items-center justify-between border border-[#0b2545] shadow-inner overflow-x-auto">
          <div className="flex items-center gap-3">
            <span className="text-emerald-400 font-semibold shrink-0">curl -s</span>
            <span className="text-[#38bdf8] break-all">{sampleEndpoint}</span>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#0a3d73] hover:bg-[#0b2545] text-gray-300 text-[11px] transition shrink-0 ml-4 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3 h-3 text-emerald-400" />
                <span className="text-emerald-400">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>

      </div>
    </section>
  );
};
