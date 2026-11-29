import React from 'react';
import { BookOpen, PenTool, CheckSquare } from 'lucide-react';

export const LandingRoleCards: React.FC = () => {
  const roles = [
    {
      title: 'Readers',
      tagline: 'Public Exploration',
      icon: BookOpen,
      desc: 'Browse published editorial stories in a distraction-free, serif reading environment. Query knowledge documents with direct page and paragraph citations.',
      badge: 'Public Access',
      badgeColor: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
      highlights: [
        'Serif typography & sticky table of contents',
        'Direct cited document grounding',
        'Raw Markdown (?format=md) export',
      ],
    },
    {
      title: 'Authors',
      tagline: 'Creative Studio',
      icon: PenTool,
      desc: 'Draft articles with the Content Intelligence Agent, upload images and research PDFs, and submit proposals for human editorial review.',
      badge: 'Author Role',
      badgeColor: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800',
      highlights: [
        'AI outline & drafting assistant',
        'PDF document and media asset upload',
        'One-click submission for review',
      ],
    },
    {
      title: 'Editors',
      tagline: 'Quality Gatekeeper',
      icon: CheckSquare,
      desc: 'Review incoming agent and author proposals, compare versions side-by-side with color-coded diffs, approve or reject with comments, and roll back changes.',
      badge: 'Editor Role',
      badgeColor: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800',
      highlights: [
        'Visual diff inspector for every mutation',
        'Approval & rejection with feedback',
        'Single-click revision rollback',
      ],
    },
  ];

  return (
    <section className="py-20 md:py-28 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      {/* Section Header */}
      <div className="text-center max-w-2xl mx-auto space-y-3 mb-16">
        <span className="text-xs font-mono font-semibold uppercase tracking-wider text-[#0b6bcb] dark:text-[#38bdf8] px-2.5 py-1 rounded bg-[#e6f2ff] dark:bg-[#0d2747] border border-[#cfe3f7] dark:border-[#0b2545]">
          Role-Based Editorial Core
        </span>
        <h2 className="font-serif text-3xl sm:text-4xl text-[#0a3d73] dark:text-[#e8f3ff] font-normal tracking-tight">
          What You Can Do, By Role
        </h2>
        <p className="text-sm sm:text-base text-[#4a6382] dark:text-[#bae6fd] leading-relaxed">
          Every participant has clear, role-enforced boundaries ensuring editorial trust and clean workflow separation.
        </p>
      </div>

      {/* 3 Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
        {roles.map((role) => {
          const Icon = role.icon;
          return (
            <div
              key={role.title}
              className="rounded-2xl border border-[#cfe3f7] dark:border-[#1d3d66] bg-[#ffffff] dark:bg-[#0d2747] p-6 shadow-sm hover:shadow-md transition-all flex flex-col justify-between group"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-[#f7f2ec] dark:bg-[#0d2747] flex items-center justify-center text-[#0b6bcb] dark:text-[#38bdf8] group-hover:bg-[#0b6bcb] group-hover:text-white transition-colors">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className={`text-[10px] font-mono uppercase font-semibold px-2 py-0.5 rounded border ${role.badgeColor}`}>
                    {role.badge}
                  </span>
                </div>

                <div>
                  <span className="text-[11px] font-mono text-[#4a6382] dark:text-[#4a6382]">
                    {role.tagline}
                  </span>
                  <h3 className="font-serif text-xl font-medium text-[#0a3d73] dark:text-[#e8f3ff]">
                    {role.title}
                  </h3>
                </div>

                <p className="text-xs text-[#4a6382] dark:text-[#bae6fd] leading-relaxed">
                  {role.desc}
                </p>
              </div>

              {/* Bullet highlights */}
              <div className="pt-4 mt-4 border-t border-[#cfe3f7] dark:border-[#0a3d73] space-y-1.5">
                {role.highlights.map((h, i) => (
                  <div key={i} className="flex items-center gap-2 text-[11px] text-[#736356] dark:text-[#bae6fd]">
                    <span className="w-1 h-1 rounded-full bg-[#0b6bcb] dark:bg-[#38bdf8]"></span>
                    <span>{h}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
