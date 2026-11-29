import React from 'react';
import { Helmet } from 'react-helmet-async';
import type { PublicArticle } from '../../types/article';

interface ArticleSeoProps {
  article: PublicArticle;
}

export const ArticleSeo: React.FC<ArticleSeoProps> = ({ article }) => {
  const currentUrl = typeof window !== 'undefined' ? window.location.href : '';
  const metaDescription = article.summary || article.title;
  const publishedDate = article.published_at || article.created_at;
  const authorName = article.author?.full_name || 'AetherCMS Editorial Team';
  const imageUrl = article.featured_image?.url || '';

  // JSON-LD Structured Data Schema for Article
  const schemaOrgJSONLD = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': currentUrl,
    },
    headline: article.title,
    description: metaDescription,
    image: imageUrl ? [imageUrl] : undefined,
    datePublished: publishedDate,
    dateModified: article.updated_at || publishedDate,
    author: {
      '@type': 'Person',
      name: authorName,
    },
    publisher: {
      '@type': 'Organization',
      name: 'AetherCMS',
      logo: {
        '@type': 'ImageObject',
        url: 'http://127.0.0.1:5173/favicon.ico',
      },
    },
  };

  return (
    <Helmet>
      {/* Standard Meta */}
      <title>{`${article.title} | AetherCMS`}</title>
      <meta name="description" content={metaDescription} />
      <link rel="canonical" href={currentUrl} />

      {/* Open Graph Tags */}
      <meta property="og:type" content="article" />
      <meta property="og:title" content={article.title} />
      <meta property="og:description" content={metaDescription} />
      <meta property="og:url" content={currentUrl} />
      <meta property="og:site_name" content="AetherCMS" />
      {publishedDate && <meta property="article:published_time" content={publishedDate} />}
      {article.category && <meta property="article:section" content={article.category.name} />}
      {imageUrl && <meta property="og:image" content={imageUrl} />}

      {/* Twitter Cards */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={article.title} />
      <meta name="twitter:description" content={metaDescription} />
      {imageUrl && <meta name="twitter:image" content={imageUrl} />}

      {/* JSON-LD Structured Data */}
      <script type="application/ld+json">
        {JSON.stringify(schemaOrgJSONLD)}
      </script>
    </Helmet>
  );
};
