import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, User, ShieldCheck, CheckCircle2, Sparkles, Check } from 'lucide-react';
import { supabase } from '../../lib/supabase';

export const LandingHero: React.FC = () => {
  const [session, setSession] = useState<any>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });
  }, []);

  return (
    <section className="relative overflow-hidden pt-12 pb-20 md:pt-20 md:pb-32">
      {/* Background radial glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[500px] bg-gradient-to-b from-[#f3e7dc]/40 to-transparent dark:from-[#0956a8]/20 dark:to-transparent rounded-full blur-3xl -z-10 pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          
          {/* Left Column: Copy & Calls to Action */}
          <div className="lg:col-span-7 space-y-8 text-center lg:text-left">
            {/* Top Pill */}
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#e6f2ff] dark:bg-[#0d2747] border border-[#cfe3f7] dark:border-[#0b2545] text-xs font-medium text-[#0b6bcb] dark:text-[#38bdf8] shadow-2xs">
              <Sparkles className="w-3.5 h-3.5 text-[#0b6bcb] dark:text-[#38bdf8]" />
              <span>AI-Assisted Publishing Platform</span>
              <span className="w-1 h-1 rounded-full bg-[#0b6bcb] dark:bg-[#38bdf8]"></span>
              <span className="font-mono text-[11px] text-[#0b6bcb] dark:text-[#38bdf8]">v1.0 Live</span>
            </div>

            {/* Main Headline */}
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl text-[#0a3d73] dark:text-[#e8f3ff] font-normal tracking-tight leading-[1.12]">
              AI writes the draft. <br />
              <span className="italic text-[#0b6bcb] dark:text-[#38bdf8]">
                You decide
              </span> what goes live.
            </h1>

            {/* Subheadline */}
            <p className="text-base sm:text-lg text-[#4a6382] dark:text-[#bae6fd] max-w-2xl mx-auto lg:mx-0 leading-relaxed font-normal">
              AetherCMS helps teams create, review and publish trustworthy content faster, with a human editor approving every article.
            </p>

            {/* Actions Row */}
            <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3.5 pt-2">
              <Link
                to="/articles"
                className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-[#0b6bcb] dark:bg-[#38bdf8] hover:bg-[#0956a8] dark:hover:bg-[#7dd3fc] text-white dark:text-[#07182e] font-medium text-sm transition-all shadow-sm hover:shadow flex items-center justify-center gap-2 group cursor-pointer"
              >
                <span>View Webpages </span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </Link>

              {session ? (
                <Link
                  to="/admin"
                  className="w-full sm:w-auto px-6 py-3.5 rounded-xl border border-[#cfe3f7] dark:border-[#0b2545] bg-[#ffffff] dark:bg-[#0d2747] hover:bg-[#e6f2ff] dark:hover:bg-[#0d2747] text-[#0a3d73] dark:text-[#e8f3ff] font-medium text-sm transition-all shadow-2xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Go to Dashboard</span>
                  <ArrowRight className="w-4 h-4 text-[#0b6bcb] dark:text-[#38bdf8]" />
                </Link>
              ) : (
                <Link
                  to="/auth"
                  className="w-full sm:w-auto px-6 py-3.5 rounded-xl border border-[#cfe3f7] dark:border-[#0b2545] bg-[#ffffff] dark:bg-[#0d2747] hover:bg-[#e6f2ff] dark:hover:bg-[#0d2747] text-[#0a3d73] dark:text-[#e8f3ff] font-medium text-sm transition-all shadow-2xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <User className="w-4 h-4 text-[#0b6bcb] dark:text-[#38bdf8]" />
                  <span>Login / Register</span>
                </Link>
              )}
            </div>

            {/* Small Trust Line */}
            <div className="flex items-center justify-center lg:justify-start gap-4 pt-2 text-xs font-mono text-[#4a6382] dark:text-[#4a6382]">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Human-approved</span>
              </div>
              <span className="text-[#cfe3f7] dark:text-[#0b2545]">•</span>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Fully auditable</span>
              </div>
              <span className="text-[#cfe3f7] dark:text-[#0b2545]">•</span>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Open source</span>
              </div>
            </div>
          </div>

          {/* Right Column: Hero Visual / Looping Preview with Reduced Motion Fallback */}
          <div className="lg:col-span-5 relative">
            <div className="relative mx-auto max-w-lg lg:max-w-none rounded-2xl border border-[#cfe3f7] dark:border-[#1d3d66] bg-[#ffffff] dark:bg-[#0d2747] p-4 sm:p-5 shadow-xl transition-all">
              {/* Browser chrome header bar */}
              <div className="flex items-center justify-between pb-3.5 mb-3.5 border-b border-[#cfe3f7] dark:border-[#0a3d73]">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#e87060]/80"></span>
                  <span className="w-2.5 h-2.5 rounded-full bg-[#f3bc52]/80"></span>
                  <span className="w-2.5 h-2.5 rounded-full bg-[#62c554]/80"></span>
                </div>
                <div className="px-2.5 py-0.5 rounded bg-[#f7f2ec] dark:bg-[#0a3d73] text-[10px] font-mono text-[#4a6382] dark:text-[#4a6382]">
                  editorial-approval-gate.app
                </div>
                <div className="w-10"></div>
              </div>

              {/* Approval Diff Preview UI */}
              <div className="space-y-3.5 font-sans">
                {/* Proposed Article Card */}
                <div className="p-3.5 rounded-xl bg-[#f4f9ff] dark:bg-[#0a3d73] border border-[#bae6fd] dark:border-[#0b2545] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono bg-[#bae6fd] dark:bg-[#0b2545] text-[#0b6bcb] dark:text-[#38bdf8] font-semibold">
                      <Sparkles className="w-3 h-3" /> Agent Proposal #104
                    </span>
                    <span className="text-[10px] font-mono text-[#4a6382] dark:text-[#4a6382]">Pending Editor Review</span>
                  </div>
                  <h4 className="font-serif text-sm font-semibold text-[#0a3d73] dark:text-[#e8f3ff] leading-snug">
                    Architectural Restraint: How Human Gates Prevent AI Hallucinations
                  </h4>
                  <p className="text-xs text-[#4a6382] dark:text-[#bae6fd] line-clamp-2 leading-relaxed">
                    AetherCMS enforces strict state machines: agents can write proposals, but cannot mutate public tables without verified human sign-off.
                  </p>
                </div>

                {/* Diff Viewer Representation */}
                <div className="rounded-lg bg-[#0d2747] text-gray-200 p-3 text-[11px] font-mono space-y-1 overflow-hidden shadow-inner">
                  <div className="text-gray-400 text-[10px] pb-1 border-b border-gray-700/60 flex items-center justify-between">
                    <span>@@ live-editorial-diff @@</span>
                    <span className="text-emerald-400">+14 additions / -3 deletions</span>
                  </div>
                  <p className="text-emerald-400 bg-emerald-950/40 px-1 rounded truncate">
                    + Every mutation emits an immutable audit event to activity_log.
                  </p>
                  <p className="text-rose-400 bg-rose-950/40 px-1 rounded truncate">
                    - Direct auto-publishing enabled for autonomous bots.
                  </p>
                  <p className="text-emerald-400 bg-emerald-950/40 px-1 rounded truncate">
                    + Strict human approval queue choke point active.
                  </p>
                </div>

                {/* Human Reviewer Choke Point Bar */}
                <div className="p-3 rounded-xl border border-emerald-600/20 bg-emerald-500/5 dark:bg-emerald-500/10 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center">
                      <Check className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <span className="text-xs font-semibold text-[#0a3d73] dark:text-[#e8f3ff] block leading-none">
                        Editor Authorized
                      </span>
                      <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-mono">
                        Ready to publish live
                      </span>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono font-medium px-2 py-1 rounded bg-white dark:bg-[#0d2747] text-[#0a3d73] dark:text-[#e8f3ff] border border-[#cfe3f7] dark:border-[#0b2545] shadow-2xs">
                    Sign-off verified
                  </span>
                </div>
              </div>

              {/* Decorative Corner Badge */}
              <div className="absolute -bottom-3 -right-3 hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0b6bcb] dark:bg-[#38bdf8] text-white dark:text-[#07182e] text-xs font-medium shadow-md font-mono">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Zero Hallucinations Live</span>
              </div>
            </div>
          </div>

        </div>
      </div>
    </section>
  );
};
