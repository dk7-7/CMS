import React from 'react';
import { ShieldCheck, History, BookOpen, Search, Lock, Activity } from 'lucide-react';

export const LandingFeatureGrid: React.FC = () => {
  const features = [
    {
      title: 'Human Approval Gate',
      desc: 'No AI agent has direct write or publish permissions. All mutations create pending approval rows; human editors inspect the diff and authorize publication.',
      icon: ShieldCheck,
    },
    {
      title: 'Version History & One-Click Rollback',
      desc: 'Every approval automatically snapshots the previous revision. Editors can view side-by-side diffs and restore any historical version instantly.',
      icon: History,
    },
    {
      title: 'Ask-Your-Documents Search with Page Citations',
      desc: 'Retrieval-Augmented Generation (RAG) powered by Gemini embeddings and pgvector. Answers questions strictly grounded in uploaded PDFs with [Doc, Page] references.',
      icon: BookOpen,
    },
    {
      title: 'Smart Image & Document Search',
      desc: 'Multimodal semantic vector search. Gemini Vision analyzes uploaded images to generate descriptions and enable natural-language discovery.',
      icon: Search,
    },
    {
      title: 'Secure Roles & Permissions',
      desc: 'Granular RBAC enforcing distinct capabilities for Admins, Editors, Authors, and Viewers. API endpoints are locked with strict token verification.',
      icon: Lock,
    },
    {
      title: 'Full Audit Trail',
      desc: 'Every state change and mutation triggers an event on the internal event bus, creating a permanent, auditable timeline in activity_log.',
      icon: Activity,
    },
  ];

  return (
    <section id="features" className="py-20 md:py-28 bg-[#e6f2ff]/60 dark:bg-[#0a3d73]/60 border-t border-[#cfe3f7] dark:border-[#1d3d66] transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto space-y-3 mb-16">
          <span className="text-xs font-mono font-semibold uppercase tracking-wider text-[#0b6bcb] dark:text-[#38bdf8] px-2.5 py-1 rounded bg-[#e6f2ff] dark:bg-[#0d2747] border border-[#e2d5c5] dark:border-[#0b2545]">
            Architectural Guarantees
          </span>
          <h2 className="font-serif text-3xl sm:text-4xl text-[#0a3d73] dark:text-[#e8f3ff] font-normal tracking-tight">
            Engineered for Editorial Trust
          </h2>
          <p className="text-sm sm:text-base text-[#4a6382] dark:text-[#bae6fd] leading-relaxed">
            Combining the velocity of generative agents with the uncompromising precision of traditional journalistic publishing standards.
          </p>
        </div>

        {/* 3x2 Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className="rounded-2xl border border-[#cfe3f7] dark:border-[#1d3d66] bg-[#ffffff] dark:bg-[#0d2747] p-6 shadow-sm hover:shadow-md transition-all flex flex-col justify-start space-y-4 group"
              >
                <div className="w-10 h-10 rounded-xl bg-[#f7f2ec] dark:bg-[#0d2747] flex items-center justify-center text-[#0b6bcb] dark:text-[#38bdf8] group-hover:bg-[#0b6bcb] group-hover:text-white transition-colors">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-serif text-lg font-medium text-[#0a3d73] dark:text-[#e8f3ff] mb-1.5">
                    {feature.title}
                  </h3>
                  <p className="text-xs text-[#4a6382] dark:text-[#bae6fd] leading-relaxed">
                    {feature.desc}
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
