import React from 'react';
import { Helmet } from 'react-helmet-async';

export const LandingSeo: React.FC = () => {
  const title = 'AetherCMS — AI Writes Drafts, Humans Decide What Goes Live';
  const description =
    'An AI-assisted publishing platform where AI writes drafts and people stay in control. AI agents propose articles, summaries and tags; a human editor reviews, edits, approves and publishes.';
  const siteUrl = window.location.origin;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${siteUrl}/#website`,
        url: siteUrl,
        name: 'AetherCMS',
        description: description,
        publisher: {
          '@id': `${siteUrl}/#organization`,
        },
      },
      {
        '@type': 'Organization',
        '@id': `${siteUrl}/#organization`,
        name: 'AetherCMS',
        url: siteUrl,
        logo: `${siteUrl}/vite.svg`,
        description: 'AI-assisted publishing platform with human editorial approval choke point.',
      },
    ],
  };

  return (
    <Helmet>
      <title>{title}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={siteUrl} />

      {/* Open Graph */}
      <meta property="og:type" content="website" />
      <meta property="og:url" content={siteUrl} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:site_name" content="AetherCMS" />

      {/* Twitter Cards */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />

      {/* Structured Data */}
      <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
    </Helmet>
  );
};
