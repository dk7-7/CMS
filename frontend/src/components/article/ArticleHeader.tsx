import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Compass, LogOut } from 'lucide-react';
import { ReadingProgress } from './ReadingProgress';
import { ThemeToggle } from './ThemeToggle';
import { supabase } from '../../lib/supabase';

interface ArticleHeaderProps {
  showBackLink?: boolean;
}

export const ArticleHeader: React.FC<ArticleHeaderProps> = ({ showBackLink = true }) => {
  const [currentUserEmail, setCurrentUserEmail] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        setCurrentUserEmail(session.user.email || null);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setCurrentUserEmail(session.user.email || null);
      } else {
        setCurrentUserEmail(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch {
      // Safe fallback
    } finally {
      setCurrentUserEmail(null);
      window.location.reload();
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#cfe3f7] dark:border-[#1d3d66] bg-[#f4f9ff]/90 dark:bg-[#07182e]/90 backdrop-blur-md transition-colors no-print">
      <ReadingProgress />
      
      {/* Skip to Content for Accessibility */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-4 z-50 px-3 py-1.5 rounded bg-[#0b6bcb] text-white text-xs font-medium"
      >
        Skip to main content
      </a>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
        {/* Left: Brand or Back Link */}
        <div className="flex items-center gap-3">
          {showBackLink ? (
            <Link
              to="/articles"
              className="flex items-center gap-1.5 text-xs font-medium text-[#4a6382] dark:text-[#bae6fd] hover:text-[#0a3d73] dark:hover:text-[#e8f3ff] transition group"
            >
              <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5" />
              <span>All Articles</span>
            </Link>
          ) : (
            <Link to="/articles" className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded bg-[#0b6bcb] dark:bg-[#38bdf8] flex items-center justify-center text-white dark:text-[#07182e] font-serif font-bold text-xs shadow-xs">
                A
              </div>
              <span className="font-serif text-sm font-medium tracking-tight text-[#0a3d73] dark:text-[#e8f3ff]">
                AetherCMS Editorial
              </span>
            </Link>
          )}
        </div>

        {/* Center: Publication Name when reading an article */}
        {showBackLink && (
          <Link to="/articles" className="hidden md:flex items-center gap-2">
            <span className="font-serif text-sm font-medium text-[#0a3d73] dark:text-[#e8f3ff] tracking-tight">
              AetherCMS
            </span>
            <span className="text-[10px] uppercase font-mono tracking-wider text-[#4a6382] dark:text-[#4a6382]">
              Publication
            </span>
          </Link>
        )}

        {/* Right: Theme Toggle & Role-Aware Navigation */}
        <div className="flex items-center gap-3">
          <ThemeToggle />

          {currentUserEmail ? (
            <div className="flex items-center gap-2 pl-2 border-l border-[#cfe3f7] dark:border-[#1d3d66]">
              <Link
                to="/admin"
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-[#e6f2ff] dark:bg-[#0d2747] text-[#0b6bcb] dark:text-[#38bdf8] border border-[#cfe3f7] dark:border-[#0b2545] hover:bg-[#cfe3f7] transition"
              >
                <span className="font-mono text-[10px] font-bold">USER</span>
                <span>Dashboard</span>
              </Link>
              <button
                onClick={handleSignOut}
                title="Sign Out"
                type="button"
                className="p-1 rounded text-[#4a6382] hover:text-[#0a3d73] dark:hover:text-[#e8f3ff] hover:bg-[#e6f2ff] dark:hover:bg-[#0a3d73] transition cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            /* Non-viewers or Unauthenticated: Show link to Editorial Portal */
            <Link
              to="/admin"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium border border-[#cfe3f7] dark:border-[#0b2545] bg-[#ffffff] dark:bg-[#0d2747] text-[#0b6bcb] dark:text-[#38bdf8] hover:bg-[#e6f2ff] dark:hover:bg-[#0d2747] transition shadow-2xs"
            >
              <Compass className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Editorial Portal</span>
              <span className="sm:hidden">Admin</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
};
