export interface AuthorInfo {
  id?: string;
  full_name: string;
  email?: string;
}

export interface CategoryInfo {
  id?: string;
  name: string;
  slug: string;
}

export interface TagInfo {
  id: string;
  name: string;
  slug: string;
}

export interface FeaturedImageInfo {
  id?: string;
  filename: string;
  file_path?: string;
  url?: string;
  ai_description?: string;
}

export interface RelatedArticleRef {
  id: string;
  title: string;
  slug: string;
  summary?: string;
  published_at?: string;
  category?: CategoryInfo | null;
}

export interface PublicArticle {
  id: string;
  title: string;
  slug: string;
  body?: string;
  body_md?: string;
  content_type?: 'markdown' | 'html' | string;
  summary?: string;
  status: string;
  created_by_agent: boolean;
  published_at?: string;
  created_at: string;
  updated_at: string;
  author: AuthorInfo;
  category?: CategoryInfo | null;
  tags?: TagInfo[];
  featured_image?: FeaturedImageInfo | null;
  reading_time_minutes: number;
  word_count?: number;
  related_articles?: RelatedArticleRef[];
  prev_article?: { id: string; title: string; slug: string } | null;
  next_article?: { id: string; title: string; slug: string } | null;
}

export interface TocItem {
  id: string;
  text: string;
  level: number; // 2 for h2, 3 for h3
}

export type Article = PublicArticle;
