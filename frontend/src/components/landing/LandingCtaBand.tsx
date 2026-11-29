import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, User, Sparkles } from 'lucide-react';
import { supabase } from '../../lib/supabase';

export const LandingCtaBand: React.FC = () => {
  const [session, setSession] = useState<any>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });
  }, []);

  return (
    <section className="py-20 md:py-28 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="relative overflow-hidden rounded-3xl bg-[#0b6bcb] dark:bg-[#0d2747] text-white p-10 sm:p-16 text-center space-y-6 shadow-xl border border-[#0956a8] dark:border-[#0b2545]">
        {/* Decorative background circle */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[300px] bg-[#0b6bcb]/25 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-2xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-white/90 text-xs font-mono font-medium backdrop-blur-xs">
            <Sparkles className="w-3.5 h-3.5 text-[#38bdf8]" />
            <span>Human-in-the-Loop Publishing</span>
          </div>

          <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal tracking-tight text-white">
            Ready to publish with confidence?
          </h2>

          <p className="text-sm sm:text-base text-[#cfe3f7] leading-relaxed max-w-xl mx-auto">
            Experience the harmony of intelligent draft generation and uncompromising human editorial standards.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-4">
            <Link
              to="/articles"
              className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-white text-[#0956a8] hover:bg-[#faf5ee] text-sm font-semibold transition-all shadow-sm flex items-center justify-center gap-2 group cursor-pointer"
            >
              <span>View Webpages</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1 text-[#0b6bcb]" />
            </Link>

            {session ? (
              <Link
                to="/admin"
                className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-white border border-white/20 text-sm font-medium transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Go to Dashboard</span>
                <ArrowRight className="w-4 h-4 text-[#38bdf8]" />
              </Link>
            ) : (
              <Link
                to="/auth"
                className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-white border border-white/20 text-sm font-medium transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <User className="w-4 h-4 text-[#38bdf8]" />
                <span>Login / Register</span>
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
