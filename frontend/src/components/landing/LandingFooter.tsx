import React from 'react';
import { Link } from 'react-router-dom';

export const LandingFooter: React.FC = () => {
  return (
    <footer className="border-t border-[#cfe3f7] dark:border-[#1d3d66] bg-[#f4f9ff] dark:bg-[#07182e] text-[#4a6382] dark:text-[#4a6382] transition-colors no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-12">
        
        <div className="flex flex-col md:flex-row items-start justify-between gap-8">
          
          {/* Brand Info */}
          <div className="space-y-4 max-w-md">
            <Link to="/" className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#0b6bcb] dark:bg-[#38bdf8] flex items-center justify-center text-white dark:text-[#07182e] font-serif font-bold text-sm shadow-xs">
                A
              </div>
              <span className="font-serif text-lg font-medium tracking-tight text-[#0a3d73] dark:text-[#e8f3ff]">
                AetherCMS
              </span>
            </Link>
            <p className="text-xs text-[#4a6382] dark:text-[#4a6382] leading-relaxed">
              An AI-assisted publishing platform where generative agents draft and human editors authorize. Nothing is published without verified human approval.
            </p>
          </div>

          {/* Navigation Links */}
          <div className="space-y-3 shrink-0">
            <h4 className="font-serif text-xs font-semibold uppercase tracking-wider text-[#0a3d73] dark:text-[#e8f3ff]">
              Publication & Tools
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link to="/articles" className="hover:text-[#0a3d73] dark:hover:text-[#e8f3ff] transition">
                  Browse Articles
                </Link>
              </li>
              <li>
                <a href="#how-it-works" className="hover:text-[#0a3d73] dark:hover:text-[#e8f3ff] transition">
                  How It Works
                </a>
              </li>
              <li>
                <a href="#features" className="hover:text-[#0a3d73] dark:hover:text-[#e8f3ff] transition">
                  Core Features
                </a>
              </li>
              <li>
                <Link to="/admin" className="hover:text-[#0a3d73] dark:hover:text-[#e8f3ff] transition">
                  Editorial Portal
                </Link>
              </li>
            </ul>
          </div>

        </div>

        {/* Bottom Bar */}
        <div className="pt-8 border-t border-[#cfe3f7] dark:border-[#1d3d66] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <p className="text-[11px] font-mono text-[#4a6382] dark:text-[#4a6382]">
            Human-in-the-Loop • Verified Revisions • Open Architecture
          </p>
        </div>

      </div>
    </footer>
  );
};
