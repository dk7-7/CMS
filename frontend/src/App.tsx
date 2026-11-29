import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import LandingPage from './pages/LandingPage';
import ArticlesListPage from './pages/ArticlesListPage';
import ArticlePage from './pages/ArticlePage';
import CMSDashboard from './pages/CMSDashboard';
import PublicPageView from './pages/PublicPageView';
import PublicSiteView from './pages/PublicSiteView';
import PageBuilderPage from './pages/PageBuilderPage';
import { NotFoundFriendly } from './components/article/NotFoundFriendly';

export default function App() {
  return (
    <HelmetProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Landing Page */}
          <Route path="/" element={<LandingPage />} />

          {/* Public Articles Catalog & Reader */}
          <Route path="/articles" element={<ArticlesListPage />} />
          <Route path="/articles/:slug" element={<ArticlePage />} />

          {/* Public Dynamic Pages from Visual Builder */}
          <Route path="/pages/:slug" element={<PublicPageView />} />

          {/* Public Multi-Page Sites (Hierarchy + Scoped CSS + Shared Blocks) */}
          <Route path="/s/:siteSlug" element={<PublicSiteView />} />
          <Route path="/s/:siteSlug/*" element={<PublicSiteView />} />

          {/* Authentication & Editorial Portal */}
          <Route path="/auth" element={<CMSDashboard initialAuthMode="login" />} />
          <Route path="/admin" element={<CMSDashboard />} />
          <Route path="/admin/builder" element={<PageBuilderPage />} />
          <Route path="/admin/builder/:pageId" element={<PageBuilderPage />} />
          <Route path="/admin/builder/sites/:siteId" element={<PageBuilderPage />} />
          <Route path="/admin/builder/sites/:siteId/pages/:pageId" element={<PageBuilderPage />} />

          {/* Fallback 404 */}
          <Route
            path="*"
            element={<NotFoundFriendly message="The requested page does not exist." />}
          />
        </Routes>
      </BrowserRouter>
    </HelmetProvider>
  );
}
