import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, BookX, Compass } from 'lucide-react';
import { ArticleHeader } from './ArticleHeader';

interface NotFoundFriendlyProps {
  message?: string;
}

export const NotFoundFriendly: React.FC<NotFoundFriendlyProps> = ({
  message = "The requested article is not currently published or may have been moved.",
}) => {
  return (
    <div className="min-h-screen flex flex-col bg-[#f4f9ff] dark:bg-[#07182e] text-[#0a3d73] dark:text-[#e8f3ff] transition-colors">
      <ArticleHeader showBackLink={true} />

      <main className="flex-1 flex items-center justify-center p-6" id="main-content">
        <div className="max-w-md w-full p-8 rounded-2xl border border-[#cfe3f7] dark:border-[#1d3d66] bg-[#ffffff] dark:bg-[#0d2747] text-center shadow-sm space-y-5">
          <div className="w-12 h-12 rounded-full bg-[#e6f2ff] dark:bg-[#0a3d73] text-[#0b6bcb] dark:text-[#38bdf8] flex items-center justify-center mx-auto shadow-2xs">
            <BookX className="w-6 h-6" />
          </div>

          <div>
            <h1 className="font-serif text-2xl font-normal text-[#0a3d73] dark:text-[#e8f3ff] tracking-tight">
              Article Not Available
            </h1>
            <p className="text-xs text-[#4a6382] dark:text-[#bae6fd] mt-2 leading-relaxed">
              {message}
            </p>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              to="/articles"
              className="w-full sm:w-auto px-4 py-2 rounded-lg bg-[#0b6bcb] dark:bg-[#38bdf8] hover:bg-[#0956a8] dark:hover:bg-[#7dd3fc] text-white dark:text-[#07182e] text-xs font-medium flex items-center justify-center gap-1.5 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Browse Published Articles</span>
            </Link>

            <Link
              to="/admin"
              className="w-full sm:w-auto px-4 py-2 rounded-lg border border-[#cfe3f7] dark:border-[#0b2545] bg-[#ffffff] dark:bg-[#0d2747] hover:bg-[#e6f2ff] dark:hover:bg-[#0d2747] text-[#0b6bcb] dark:text-[#38bdf8] text-xs font-medium flex items-center justify-center gap-1.5 transition"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Sign In to Editor</span>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
};
