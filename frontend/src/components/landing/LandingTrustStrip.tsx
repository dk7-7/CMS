import React from 'react';
import { ShieldCheck, UserCheck, FileCheck } from 'lucide-react';

export const LandingTrustStrip: React.FC = () => {
  const tenets = [
    {
      icon: ShieldCheck,
      headline: 'Strict Human Gate',
      subline: 'Nothing is published without a person approving it.',
    },
    {
      icon: UserCheck,
      headline: 'Editorial Separation',
      subline: "Authors can't approve their own work.",
    },
    {
      icon: FileCheck,
      headline: 'Permanent Traceability',
      subline: 'Every action and version rollback is logged.',
    },
  ];

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="rounded-2xl border border-[#cfe3f7] dark:border-[#0b2545] bg-[#efe6dc]/70 dark:bg-[#07182e] p-8 sm:p-10 shadow-xs">
        <div className="text-center max-w-xl mx-auto mb-8 space-y-1">
          <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#0b6bcb] dark:text-[#38bdf8]">
            Safety Core
          </span>
          <h3 className="font-serif text-2xl text-[#0a3d73] dark:text-[#e8f3ff] font-normal">
            Our Editorial Commitments
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {tenets.map((t, idx) => {
            const Icon = t.icon;
            return (
              <div key={idx} className="flex flex-col items-center text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-[#ffffff] dark:bg-[#0a3d73] border border-[#cfe3f7] dark:border-[#0b2545] flex items-center justify-center text-[#0b6bcb] dark:text-[#38bdf8] shadow-2xs">
                  <Icon className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="font-serif text-base font-medium text-[#0a3d73] dark:text-[#e8f3ff]">
                    {t.headline}
                  </h4>
                  <p className="text-xs text-[#4a6382] dark:text-[#bae6fd] mt-1 leading-relaxed">
                    {t.subline}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
