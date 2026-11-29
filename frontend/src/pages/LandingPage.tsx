import React from 'react';
import { LandingSeo } from '../components/landing/LandingSeo';
import { LandingNavbar } from '../components/landing/LandingNavbar';
import { LandingHero } from '../components/landing/LandingHero';
import { LandingHowItWorks } from '../components/landing/LandingHowItWorks';
import { LandingRoleCards } from '../components/landing/LandingRoleCards';
import { LandingFeatureGrid } from '../components/landing/LandingFeatureGrid';
import { LandingLatestArticles } from '../components/landing/LandingLatestArticles';
import { LandingTrustStrip } from '../components/landing/LandingTrustStrip';
import { LandingCtaBand } from '../components/landing/LandingCtaBand';
import { LandingFooter } from '../components/landing/LandingFooter';

export const LandingPage: React.FC = () => {
  return (
    <div className="min-h-screen flex flex-col bg-[#f4f9ff] dark:bg-[#07182e] text-[#0a3d73] dark:text-[#e8f3ff] transition-colors selection:bg-[#bae6fd] dark:selection:bg-[#0b2545]">
      {/* Skip to Content for Accessibility */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-4 z-50 px-4 py-2 rounded-lg bg-[#0b6bcb] dark:bg-[#38bdf8] text-white dark:text-[#07182e] text-xs font-medium shadow-md"
      >
        Skip to main content
      </a>

      {/* SEO Head Tags & JSON-LD */}
      <LandingSeo />

      {/* 1. Top Navigation Bar */}
      <LandingNavbar />

      {/* Main Content Sections */}
      <main id="main-content" className="flex-1">
        {/* 2. Hero Section */}
        <LandingHero />

        {/* 3. How It Works Pipeline */}
        <LandingHowItWorks />

        {/* 4. What You Can Do, By Role */}
        <LandingRoleCards />

        {/* 5. Feature Highlights (3x2 Grid) */}
        <LandingFeatureGrid />

        {/* 6. Latest Articles Preview */}
        <LandingLatestArticles />

        {/* 7. Trust & Safety Strip */}
        <LandingTrustStrip />

        {/* 8. Call to Action Band */}
        <LandingCtaBand />
      </main>

      {/* 9. Footer */}
      <LandingFooter />
    </div>
  );
};

export default LandingPage;
