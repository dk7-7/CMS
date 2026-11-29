import React from 'react';
import { PenTool, GitCompare, CheckCircle, Globe2, ArrowRight } from 'lucide-react';

export const LandingHowItWorks: React.FC = () => {
  const steps = [
    {
      number: '01',
      title: 'Draft',
      desc: 'AI agents or authors generate structured article drafts, summaries, and SEO tags with citations.',
      icon: PenTool,
      badge: 'Agent / Author',
    },
    {
      number: '02',
      title: 'Review',
      desc: 'Human editors inspect proposals with an interactive live diff comparing revisions and agent inputs.',
      icon: GitCompare,
      badge: 'Editor In-the-Loop',
    },
    {
      number: '03',
      title: 'Approve',
      desc: 'Strict approval choke point requires authenticated editorial sign-off. Unapproved items remain shielded.',
      icon: CheckCircle,
      badge: 'Human Sign-Off',
    },
    {
      number: '04',
      title: 'Publish',
      desc: 'Clean editorial HTML and raw Markdown (?format=md) go live simultaneously for readers and crawlers.',
      icon: Globe2,
      badge: 'Public Live',
    },
  ];

  return (
    <section id="how-it-works" className="py-20 md:py-28 bg-[#e6f2ff]/60 dark:bg-[#0a3d73]/60 border-y border-[#cfe3f7] dark:border-[#1d3d66] transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto space-y-3 mb-16">
          <span className="text-xs font-mono font-semibold uppercase tracking-wider text-[#0b6bcb] dark:text-[#38bdf8] px-2.5 py-1 rounded bg-[#e6f2ff] dark:bg-[#0d2747] border border-[#e2d5c5] dark:border-[#0b2545]">
            Workflow Pipeline
          </span>
          <h2 className="font-serif text-3xl sm:text-4xl text-[#0a3d73] dark:text-[#e8f3ff] font-normal tracking-tight">
            How AetherCMS Works
          </h2>
          <p className="text-sm sm:text-base text-[#4a6382] dark:text-[#bae6fd] leading-relaxed">
            From automated AI proposal to public broadcast, every step is built around human oversight and transparent revision history.
          </p>
        </div>

        {/* 4 Numbered Steps Flow */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 relative">
          {steps.map((step, idx) => {
            const Icon = step.icon;
            return (
              <div
                key={step.number}
                className="relative rounded-2xl border border-[#cfe3f7] dark:border-[#1d3d66] bg-[#ffffff] dark:bg-[#0d2747] p-6 shadow-sm hover:shadow-md transition-all flex flex-col justify-between group"
              >
                {/* Step Top */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="font-serif text-3xl font-bold text-[#cfe3f7] dark:text-[#0b2545] group-hover:text-[#0b6bcb] dark:group-hover:text-[#38bdf8] transition-colors">
                      {step.number}
                    </span>
                    <div className="w-10 h-10 rounded-xl bg-[#f7f2ec] dark:bg-[#0d2747] flex items-center justify-center text-[#0b6bcb] dark:text-[#38bdf8] group-hover:bg-[#0b6bcb] group-hover:text-white transition-colors">
                      <Icon className="w-5 h-5" />
                    </div>
                  </div>

                  <div>
                    <span className="inline-block text-[10px] font-mono uppercase tracking-wider text-[#4a6382] dark:text-[#4a6382] mb-1">
                      {step.badge}
                    </span>
                    <h3 className="font-serif text-xl font-medium text-[#0a3d73] dark:text-[#e8f3ff]">
                      {step.title}
                    </h3>
                  </div>

                  <p className="text-xs text-[#4a6382] dark:text-[#bae6fd] leading-relaxed">
                    {step.desc}
                  </p>
                </div>

                {/* Step Bottom Indicator Arrow */}
                {idx < steps.length - 1 && (
                  <div className="hidden lg:block absolute -right-3 top-1/2 -translate-y-1/2 z-10 text-[#cfe3f7] dark:text-[#0b2545]">
                    <ArrowRight className="w-5 h-5" />
                  </div>
                )}
              </div>
            );
          })}
        </div>

      </div>
    </section>
  );
};
