import React, { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

export const ThemeToggle: React.FC = () => {
  const [isDark, setIsDark] = useState(false);

  const applyTheme = (dark: boolean) => {
    setIsDark(dark);
    if (dark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) {
      meta.setAttribute('content', dark ? 'dark' : 'light');
    }
  };

  useEffect(() => {
    const savedTheme = localStorage.getItem('aether_theme');
    const systemPrefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const shouldBeDark = savedTheme === 'dark' || (!savedTheme && systemPrefersDark);
    applyTheme(shouldBeDark);
  }, []);

  const toggleTheme = () => {
    const nextDark = !isDark;
    localStorage.setItem('aether_theme', nextDark ? 'dark' : 'light');
    applyTheme(nextDark);
  };

  return (
    <button
      onClick={toggleTheme}
      type="button"
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="p-1.5 rounded-md border border-[#cfe3f7] dark:border-[#1d3d66] bg-[#ffffff] dark:bg-[#0d2747] text-[#4a6382] dark:text-[#bae6fd] hover:text-[#0a3d73] dark:hover:text-[#e8f3ff] hover:bg-[#e6f2ff] dark:hover:bg-[#0d2747] transition shadow-2xs cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#0b6bcb]"
    >
      {isDark ? <Sun className="w-4 h-4 text-[#38bdf8]" /> : <Moon className="w-4 h-4 text-[#0b6bcb]" />}
    </button>
  );
};
