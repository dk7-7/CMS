import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X, ArrowRight, User } from 'lucide-react';
import { ThemeToggle } from '../article/ThemeToggle';
import { supabase } from '../../lib/supabase';

export const LandingNavbar: React.FC = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [session, setSession] = useState<any>(null);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  const navLinks = [
    { label: 'Articles', href: '/articles', isRoute: true },
    { label: 'How it works', href: '#how-it-works', isRoute: false },
    { label: 'Features', href: '#features', isRoute: false },
  ];

  const handleScrollToSection = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (href.startsWith('#')) {
      e.preventDefault();
      setMobileMenuOpen(false);
      const target = document.querySelector(href);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  return (
    <header
      className={`sticky top-0 z-50 w-full transition-all duration-300 no-print ${
        isScrolled
          ? 'bg-[#f4f9ff]/95 dark:bg-[#07182e]/95 backdrop-blur-md border-b border-[#cfe3f7] dark:border-[#1d3d66] shadow-xs'
          : 'bg-transparent border-b border-transparent'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between">
        {/* Brand Logo */}
        <Link to="/" className="flex items-center gap-3 group">
          <div className="w-8 h-8 rounded-lg bg-[#0b6bcb] dark:bg-[#38bdf8] flex items-center justify-center text-white dark:text-[#07182e] font-serif font-bold text-sm shadow-xs transition-transform group-hover:scale-105">
            A
          </div>
          <div className="flex flex-col">
            <span className="font-serif text-lg font-medium tracking-tight text-[#0a3d73] dark:text-[#e8f3ff] leading-none">
              AetherCMS
            </span>
            <span className="text-[10px] tracking-wider uppercase font-mono text-[#4a6382] dark:text-[#4a6382] mt-0.5">
              Human-in-the-Loop
            </span>
          </div>
        </Link>

        {/* Desktop Nav Links */}
        <nav className="hidden md:flex items-center gap-8">
          {navLinks.map((link) =>
            link.isRoute ? (
              <Link
                key={link.label}
                to={link.href}
                className="text-xs font-medium text-[#4a6382] dark:text-[#bae6fd] hover:text-[#0a3d73] dark:hover:text-[#e8f3ff] transition-colors"
              >
                {link.label}
              </Link>
            ) : (
              <a
                key={link.label}
                href={link.href}
                onClick={(e) => handleScrollToSection(e, link.href)}
                className="text-xs font-medium text-[#4a6382] dark:text-[#bae6fd] hover:text-[#0a3d73] dark:hover:text-[#e8f3ff] transition-colors cursor-pointer"
              >
                {link.label}
              </a>
            )
          )}
        </nav>

        {/* Right Action Cluster */}
        <div className="hidden sm:flex items-center gap-3">
          <ThemeToggle />

          {session ? (
            /* Smart Authenticated Button */
            <Link
              to="/admin"
              className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg border border-[#cfe3f7] dark:border-[#0b2545] bg-[#ffffff] dark:bg-[#0d2747] text-[#0a3d73] dark:text-[#e8f3ff] hover:bg-[#e6f2ff] dark:hover:bg-[#0d2747] text-xs font-medium transition shadow-2xs group"
            >
              <span className="px-1.5 py-0.2 rounded text-[9px] font-mono uppercase font-semibold bg-[#e6f2ff] dark:bg-[#0d2747] text-[#0b6bcb] dark:text-[#38bdf8] border border-[#cfe3f7] dark:border-[#0b2545]">
                USER
              </span>
              <span>Go to Dashboard</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#0b6bcb] dark:text-[#38bdf8] transition-transform group-hover:translate-x-0.5" />
            </Link>
          ) : (
            /* Unauthenticated Login / Register Button */
            <Link
              to="/auth"
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0b6bcb] dark:bg-[#38bdf8] hover:bg-[#0956a8] dark:hover:bg-[#7dd3fc] text-white dark:text-[#07182e] text-xs font-medium transition shadow-xs cursor-pointer group"
            >
              <User className="w-3.5 h-3.5" />
              <span>Login / Register</span>
            </Link>
          )}
        </div>

        {/* Mobile Hamburger Toggle */}
        <div className="flex items-center gap-2 md:hidden">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle mobile navigation menu"
            className="p-2 rounded-lg border border-[#cfe3f7] dark:border-[#1d3d66] text-[#0a3d73] dark:text-[#e8f3ff] hover:bg-[#e6f2ff] dark:hover:bg-[#0d2747] transition cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-[#cfe3f7] dark:border-[#1d3d66] bg-[#f4f9ff] dark:bg-[#07182e] px-6 py-5 space-y-4 animate-fade-in shadow-lg">
          <nav className="flex flex-col space-y-3">
            {navLinks.map((link) =>
              link.isRoute ? (
                <Link
                  key={link.label}
                  to={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-sm font-medium text-[#0b6bcb] dark:text-[#38bdf8] hover:text-[#0a3d73] dark:hover:text-[#e8f3ff] py-1"
                >
                  {link.label}
                </Link>
              ) : (
                <a
                  key={link.label}
                  href={link.href}
                  onClick={(e) => handleScrollToSection(e, link.href)}
                  className="text-sm font-medium text-[#4a6382] dark:text-[#bae6fd] hover:text-[#0a3d73] dark:hover:text-[#e8f3ff] py-1 cursor-pointer"
                >
                  {link.label}
                </a>
              )
            )}
          </nav>

          <div className="pt-3 border-t border-[#cfe3f7] dark:border-[#1d3d66] flex flex-col gap-2">
            {session ? (
              <Link
                to="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full py-2.5 px-4 rounded-lg bg-[#0b6bcb] dark:bg-[#38bdf8] text-white dark:text-[#07182e] text-xs font-medium text-center shadow-xs flex items-center justify-center gap-2"
              >
                <span>Go to Dashboard</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            ) : (
              <Link
                to="/auth"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full py-2.5 px-4 rounded-lg bg-[#0b6bcb] dark:bg-[#38bdf8] text-white dark:text-[#07182e] text-xs font-medium text-center shadow-xs"
              >
                Login / Register
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
