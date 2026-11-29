import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { 
  LayoutDashboard, 
  FileText, 
  BookOpen, 
  Activity, 
  Check, 
  X, 
  Loader2,
  RefreshCw,
  ShieldCheck,
  ArrowUpRight,
  Layers,
  LogOut,
  LogIn,
  UserPlus,
  History,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Globe,
  Eye,
  Upload,
  UploadCloud,
  Trash2,
  FileCode,
  Search,
  Sparkles,
  PenTool
} from 'lucide-react';
import { ThemeToggle } from '../components/article/ThemeToggle';
import { api } from '../lib/api';
import { supabase } from '../lib/supabase';
import type { Session } from '@supabase/supabase-js';

// ==========================================
// Types
// ==========================================
interface DashboardStats {
  drafts: number;
  pending_reviews: number;
  published: number;
  media_assets: number;
  indexed_documents: number;
  recent_activity: Array<{
    id: string;
    actor: string;
    action: string;
    entity: string;
    entity_id: string;
    timestamp: string;
  }>;
}

interface ContentItem {
  id: string;
  author_id?: string;
  title: string;
  slug: string;
  body: string;
  body_md?: string;
  summary?: string;
  content_type?: string;
  status: string;
  created_by_agent: boolean;
  ai_provenance?: any;
  meta_title?: string;
  meta_description?: string;
  published_at?: string;
  created_at: string;
}

export function CMSDashboard({ initialAuthMode = 'login' }: { initialAuthMode?: 'login' | 'register' } = {}) {
  // Auth state
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState<'login' | 'register'>(initialAuthMode);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [regFullName, setRegFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSuccess, setAuthSuccess] = useState('');
  const [isSubmittingAuth, setIsSubmittingAuth] = useState(false);

  const [activeTab, setActiveTab] = useState<'designer' | 'dashboard' | 'content' | 'contents'>('dashboard');
  const [userRole, setUserRole] = useState<string>('user');
  const [userPermissions, setUserPermissions] = useState<string[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [contents, setContents] = useState<ContentItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // HTML Direct Publishing State
  const [selectedHtmlFile, setSelectedHtmlFile] = useState<File | null>(null);
  const [htmlFileName, setHtmlFileName] = useState('');
  const [htmlTitle, setHtmlTitle] = useState('');
  const [htmlContent, setHtmlContent] = useState('');
  const [htmlSummary, setHtmlSummary] = useState('');
  const [htmlFileSize, setHtmlFileSize] = useState('');
  const [htmlPreviewOpen, setHtmlPreviewOpen] = useState(false);
  const [isPublishingHtml, setIsPublishingHtml] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  // Contents Library View State
  const [contentsFilter, setContentsFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [contentsSearch, setContentsSearch] = useState('');
  const [previewModalContent, setPreviewModalContent] = useState<ContentItem | null>(null);

  // Revisions & Diffs
  const [revisionsModalArticle, setRevisionsModalArticle] = useState<ContentItem | null>(null);
  const [selectedArticleRevisions, setSelectedArticleRevisions] = useState<any[]>([]);
  const [isLoadingRevisions, setIsLoadingRevisions] = useState(false);
  const [activeDiff, setActiveDiff] = useState<{ fromRev: number; toRev: number; diffLines: string[] } | null>(null);

  // ===== Auth Lifecycle =====
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setAuthLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');
    setIsSubmittingAuth(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: loginEmail,
        password: loginPassword,
      });
      if (error) throw error;
    } catch (err: any) {
      setAuthError(err.message || 'Login failed');
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');
    if (!regEmail || !regPassword) {
      setAuthError('Email and password are required.');
      return;
    }
    if (regPassword.length < 8) {
      setAuthError('Password must be at least 8 characters.');
      return;
    }

    setIsSubmittingAuth(true);
    try {
      // 1. Call backend registration endpoint (creates Supabase auth user + profile with unified 'user' role)
      await api.post('/auth/register', {
        email: regEmail,
        password: regPassword,
        full_name: regFullName.trim() || undefined,
        role: 'user',
      });

      setAuthSuccess('Registration successful! Signing you in...');

      // 2. Immediately sign in with the new credentials
      const { data: loginData, error: loginError } = await supabase.auth.signInWithPassword({
        email: regEmail,
        password: regPassword,
      });

      if (loginError) {
        setAuthSuccess('');
        setAuthError(`Account created, but automatic sign-in failed: ${loginError.message}. Please switch to Sign In.`);
        setAuthMode('login');
        setLoginEmail(regEmail);
      } else if (loginData.session) {
        setSession(loginData.session);
      }
    } catch (err: any) {
      setAuthSuccess('');
      setAuthError(err.response?.data?.detail || err.message || 'Registration failed');
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch (err) {
      console.warn('Sign out warning:', err);
    } finally {
      setSession(null);
      setUserRole('user');
      setAuthError('');
      setAuthSuccess('');
    }
  };

  const allowedTabs = useMemo(() => {
    return ['dashboard', 'designer', 'contents', 'content'] as const;
  }, []);

  const publishedCount = useMemo(() => contents.filter(c => c.status?.toLowerCase() === 'published').length, [contents]);
  const draftCount = useMemo(() => contents.filter(c => c.status?.toLowerCase() === 'draft').length, [contents]);

  const filteredContents = useMemo(() => {
    return contents.filter(item => {
      const status = item.status?.toLowerCase() || 'published';
      const matchesFilter = 
        contentsFilter === 'all' 
          ? true 
          : status === contentsFilter;
      const matchesSearch = 
        !contentsSearch.trim() ||
        item.title?.toLowerCase().includes(contentsSearch.toLowerCase()) ||
        item.slug?.toLowerCase().includes(contentsSearch.toLowerCase()) ||
        (item.summary && item.summary.toLowerCase().includes(contentsSearch.toLowerCase()));
      return matchesFilter && matchesSearch;
    });
  }, [contents, contentsFilter, contentsSearch]);

  useEffect(() => {
    if (!allowedTabs.includes(activeTab as any)) {
      setActiveTab('dashboard');
    }
  }, [allowedTabs, activeTab]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);

      // Verify active session exists before dispatching authenticated queries
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      if (!currentSession?.access_token) {
        setSession(null);
        setLoading(false);
        return;
      }

      // Authoritative unified role: 'user'
      try {
        const meRes = await api.get('/auth/me');
        if (meRes.data?.role) {
          setUserRole('user');
          setUserPermissions(meRes.data.permissions || []);
        }
      } catch (meErr: any) {
        if (meErr.response?.status === 401) {
          try {
            await supabase.auth.signOut({ scope: 'local' });
          } catch {}
          setSession(null);
          setLoading(false);
          return;
        }
        setUserRole('user');
      }

      const results = await Promise.allSettled([
        api.get('/dashboard/stats'),
        api.get('/content'),
      ]);

      const [statsRes, contentRes] = results;
      if (statsRes.status === 'fulfilled') setStats(statsRes.value.data);
      if (contentRes.status === 'fulfilled') setContents(contentRes.value.data || []);
    } catch (err) {
      console.error('Dashboard sync error:', err);
    } finally {
      setLoading(false);
    }
  };

  const processHtmlFile = (file: File) => {
    if (!file.name.toLowerCase().endsWith('.html') && !file.name.toLowerCase().endsWith('.htm')) {
      showToast('Please select a valid .html or .htm file');
      return;
    }
    const sizeKb = (file.size / 1024).toFixed(1);
    setHtmlFileSize(`${sizeKb} KB`);
    setHtmlFileName(file.name);
    setSelectedHtmlFile(file);

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = (e.target?.result as string) || '';
      setHtmlContent(content);

      // Extract <title>
      const titleMatch = content.match(/<title[^>]*>([^<]+)<\/title>/i);
      if (titleMatch && titleMatch[1]) {
        setHtmlTitle(titleMatch[1].trim());
      } else {
        setHtmlTitle(file.name.replace(/\.[^/.]+$/, ''));
      }

      // Extract description or text snippet for summary
      const descMatch = content.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["']/i);
      if (descMatch && descMatch[1]) {
        setHtmlSummary(descMatch[1].trim());
      } else {
        const stripped = content
          .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
          .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        setHtmlSummary(stripped.slice(0, 160));
      }

      showToast(`Loaded ${file.name} successfully`);
    };
    reader.readAsText(file);
  };

  const handlePublishHtml = async (e?: React.FormEvent, targetStatus: 'published' | 'draft' = 'published') => {
    if (e) e.preventDefault();
    if (!htmlContent.trim()) {
      showToast('Please select an HTML file to upload');
      return;
    }
    try {
      setIsPublishingHtml(true);
      await api.post('/content', {
        title: htmlTitle.trim() || htmlFileName || 'Untitled Webpage',
        body: htmlContent,
        body_md: htmlContent,
        content_type: 'html',
        summary: htmlSummary.trim() || undefined,
        status: targetStatus,
      });
      showToast(targetStatus === 'published' ? 'HTML Webpage published live!' : 'HTML Webpage saved as draft!');
      setSelectedHtmlFile(null);
      setHtmlFileName('');
      setHtmlTitle('');
      setHtmlContent('');
      setHtmlSummary('');
      setHtmlFileSize('');
      setHtmlPreviewOpen(false);
      await fetchDashboardData();
    } catch (err: any) {
      showToast(err.response?.data?.detail || err.message || 'Failed to save HTML');
    } finally {
      setIsPublishingHtml(false);
    }
  };

  const handlePublishDraft = async (id: string) => {
    try {
      setLoading(true);
      await api.post(`/content/${id}/publish`);
      showToast('Draft webpage published live!');
      await fetchDashboardData();
    } catch (err: any) {
      showToast(err.response?.data?.detail || err.message || 'Failed to publish draft');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteContent = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this HTML document?')) return;
    try {
      setLoading(true);
      await api.delete(`/content/${id}`);
      showToast('HTML document deleted');
      await fetchDashboardData();
    } catch (err: any) {
      showToast(err.response?.data?.detail || err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (session) fetchDashboardData();
  }, [session]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleOpenRevisions = async (article: ContentItem) => {
    setRevisionsModalArticle(article);
    setActiveDiff(null);
    try {
      setIsLoadingRevisions(true);
      const res = await api.get(`/content/${article.id}/revisions`);
      setSelectedArticleRevisions(res.data || []);
    } catch (err: any) {
      showToast(err.response?.data?.detail || 'Failed to fetch revisions');
    } finally {
      setIsLoadingRevisions(false);
    }
  };

  const handleRollback = async (revNum: number) => {
    if (!revisionsModalArticle) return;
    try {
      setLoading(true);
      await api.post(`/content/${revisionsModalArticle.id}/rollback/${revNum}`);
      showToast(`Rolled back to revision #${revNum}`);
      await fetchDashboardData();
      await handleOpenRevisions(revisionsModalArticle);
    } catch (err: any) {
      showToast(err.response?.data?.detail || err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleViewDiff = async (fromRev: number, toRev: number) => {
    if (!revisionsModalArticle) return;
    try {
      const res = await api.get(`/content/${revisionsModalArticle.id}/diff?from_rev=${fromRev}&to_rev=${toRev}`);
      setActiveDiff({ fromRev, toRev, diffLines: res.data.diff_lines || [] });
    } catch (err: any) {
      showToast(err.response?.data?.detail || err.message);
    }
  };

  return (
    <>
    {/* Auth Loading */}
    {authLoading ? (
      <div className="flex h-screen items-center justify-center bg-[#f4f9ff]">
        <Loader2 className="w-8 h-8 animate-spin text-[#0b6bcb]" />
      </div>
    ) : !session ? (
      /* ===== Auth Screen (Login & Registration) ===== */
      <div className="flex h-screen items-center justify-center bg-[#f4f9ff] p-4">
        <div className="w-full max-w-md bg-white rounded-2xl border border-[#cfe3f7] shadow-sm p-8 transition-all">
          {/* Header */}
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-[#e6f2ff] flex items-center justify-center">
              <Layers className="w-5 h-5 text-[#0b6bcb]" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-[#0a3d73]">AetherCMS</h1>
              <p className="text-xs text-[#4a6382]">AI-Native Content Management System</p>
            </div>
          </div>

          {/* Mode Switcher Tabs */}
          <div className="grid grid-cols-2 p-1 bg-[#e6f2ff] rounded-xl mb-6 border border-[#cfe3f7]">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setAuthError('');
                setAuthSuccess('');
              }}
              className={`flex items-center justify-center gap-2 py-2 text-xs font-medium rounded-lg transition-all ${
                authMode === 'login'
                  ? 'bg-white text-[#0a3d73] shadow-xs'
                  : 'text-[#4a6382] hover:text-[#0a3d73]'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setAuthError('');
                setAuthSuccess('');
              }}
              className={`flex items-center justify-center gap-2 py-2 text-xs font-medium rounded-lg transition-all ${
                authMode === 'register'
                  ? 'bg-white text-[#0a3d73] shadow-xs'
                  : 'text-[#4a6382] hover:text-[#0a3d73]'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              Register
            </button>
          </div>

          {/* Status Messages */}
          {authError && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {authError}
            </div>
          )}
          {authSuccess && (
            <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
              {authSuccess}
            </div>
          )}

          {/* Login Form */}
          {authMode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-medium text-[#4a6382] mb-1.5">Email Address</label>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  spellCheck="false"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full px-3 py-2 rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-sm focus:outline-none focus:border-[#0b6bcb] focus:ring-1 focus:ring-[#0b6bcb] placeholder:text-[#6a87aa]"
                  required
                />
              </div>
              <div>
                <label htmlFor="login-password" className="block text-xs font-medium text-[#4a6382] mb-1.5">Password</label>
                <input
                  id="login-password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-sm focus:outline-none focus:border-[#0b6bcb] focus:ring-1 focus:ring-[#0b6bcb] placeholder:text-[#6a87aa]"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={isSubmittingAuth}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0b6bcb] text-white text-sm font-medium hover:bg-[#6b4a34] transition-colors disabled:opacity-50"
              >
                {isSubmittingAuth ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <LogIn className="w-4 h-4" />
                )}
                {isSubmittingAuth ? 'Signing In...' : 'Sign In'}
              </button>
            </form>
          ) : (
            /* Registration Form */
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label htmlFor="reg-name" className="block text-xs font-medium text-[#4a6382] mb-1.5">Full Name</label>
                <input
                  id="reg-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  value={regFullName}
                  onChange={(e) => setRegFullName(e.target.value)}
                  placeholder="e.g. Sarah Jenkins"
                  className="w-full px-3 py-2 rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-sm focus:outline-none focus:border-[#0b6bcb] focus:ring-1 focus:ring-[#0b6bcb] placeholder:text-[#6a87aa]"
                  required
                />
              </div>
              <div>
                <label htmlFor="reg-email" className="block text-xs font-medium text-[#4a6382] mb-1.5">Email Address</label>
                <input
                  id="reg-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  spellCheck="false"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="sarah@company.com"
                  className="w-full px-3 py-2 rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-sm focus:outline-none focus:border-[#0b6bcb] focus:ring-1 focus:ring-[#0b6bcb] placeholder:text-[#6a87aa]"
                  required
                />
              </div>
              <div>
                <label htmlFor="reg-password" className="block text-xs font-medium text-[#4a6382] mb-1.5">Password (min 6 characters)</label>
                <input
                  id="reg-password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="••••••••"
                  minLength={6}
                  className="w-full px-3 py-2 rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-sm focus:outline-none focus:border-[#0b6bcb] focus:ring-1 focus:ring-[#0b6bcb] placeholder:text-[#6a87aa]"
                  required
                />
              </div>


              <button
                type="submit"
                disabled={isSubmittingAuth}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0b6bcb] text-white text-sm font-medium hover:bg-[#6b4a34] transition-colors disabled:opacity-50"
              >
                {isSubmittingAuth ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <UserPlus className="w-4 h-4" />
                )}
                {isSubmittingAuth ? 'Creating Account...' : 'Create Account'}
              </button>

              <p className="text-[11px] text-center text-[#4a6382] leading-relaxed">
                By registering, your account and role are instantly verified in Supabase Auth & public profiles.
              </p>
            </form>
          )}
        </div>
      </div>
    ) : (
    <div className="flex flex-col h-screen bg-[#f4f9ff] text-[#0a3d73] overflow-hidden antialiased font-sans selection:bg-[#bae6fd] selection:text-[#3d271d]">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-6 right-6 z-50 flex items-center gap-2.5 bg-[#ffffff] text-[#3d271d] px-4 py-3 rounded-lg shadow-sm border border-[#e4dacf] text-xs font-medium tracking-tight animate-fade-in">
          <ShieldCheck className="w-4 h-4 text-[#0b6bcb]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Navigation Bar */}
      <header className="shrink-0 z-30 border-b border-[#cfe3f7] bg-[#ffffff]/95 backdrop-blur-md shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 gap-3">
            {/* Brand Mark */}
            <div className="flex items-center gap-3 shrink-0">
              <div className="w-8 h-8 rounded bg-[#0b6bcb] flex items-center justify-center text-white font-serif font-bold text-sm shadow-xs ring-1 ring-[#0956a8]">
                A
              </div>
              <div className="hidden sm:block">
                <div className="flex items-center gap-2">
                  <h1 className="font-serif text-base font-semibold tracking-tight text-[#0a3d73] leading-none">Aether CMS</h1>
                  <span className="text-[9px] tracking-wider uppercase text-[#4a6382] font-mono font-medium px-1.5 py-0.2 rounded bg-[#e6f2ff] border border-[#bae6fd]">Editorial Core</span>
                </div>
              </div>
            </div>

            {/* Navigation Tabs (Top Horizontal Bar) */}
            <nav className="flex items-center gap-1 overflow-x-auto scrollbar-none py-1.5 px-1 max-w-3xl">
              {[
                { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
                { id: 'designer', label: 'Visual Designer', icon: Sparkles },
                { id: 'contents', label: 'Contents', icon: BookOpen, badge: contents.length },
                { id: 'content', label: 'Upload HTML', icon: UploadCloud },
              ]
                .filter((item) => allowedTabs.includes(item.id as any))
                .map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setActiveTab(item.id as any)}
                      className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium transition-all shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-[#e6f2ff] text-[#0b6bcb] border border-[#cfe3f7] shadow-2xs font-semibold'
                          : 'text-[#4a6382] hover:text-[#0a3d73] hover:bg-[#f4f9ff] border border-transparent'
                      }`}
                    >
                      <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[#0b6bcb]' : 'text-[#4a6382]'}`} />
                      <span>{item.label}</span>
                      {item.badge !== undefined && (
                        <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono leading-tight ${
                          isActive
                            ? 'bg-[#bae6fd] text-[#0a3d73] font-bold'
                            : 'bg-[#e6f2ff] text-[#4a6382]'
                        }`}>
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
            </nav>

            {/* Action Tools & User Identity Cluster */}
            <div className="flex items-center gap-2.5 shrink-0">
              <Link
                to="/articles"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[#cfe3f7] bg-[#ffffff] hover:bg-[#f4f9ff] text-xs text-[#5c4e43] font-medium transition shadow-2xs cursor-pointer"
                title="View Reader-Friendly Public Publication"
              >
                <Globe className="w-3.5 h-3.5 text-[#0b6bcb]" />
                <span className="hidden md:inline">Public Site</span>
              </Link>

              <button
                onClick={fetchDashboardData}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[#cfe3f7] bg-[#ffffff] hover:bg-[#f4f9ff] text-xs text-[#5c4e43] font-medium transition shadow-2xs cursor-pointer"
                title="Sync CMS telemetry"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#0b6bcb]' : 'text-[#4a6382]'}`} />
                <span className="hidden md:inline">Sync</span>
              </button>

              <ThemeToggle />

              <div className="flex items-center gap-2 pl-2 border-l border-[#cfe3f7]">
                <span 
                  className="px-2 py-0.5 rounded text-[10px] font-mono tracking-wider font-semibold border bg-[#e6f2ff] text-[#0b6bcb] border-[#bae6fd]"
                  title={userPermissions.length > 0 ? `Permissions: ${userPermissions.join(', ')}` : undefined}
                >
                  {userRole.toUpperCase()}
                </span>
                <span className="hidden lg:inline text-xs font-mono text-[#5c4e43] truncate max-w-[130px]" title={session?.user?.email}>
                  {session?.user?.user_metadata?.full_name || session?.user?.email}
                </span>
                <button
                  onClick={handleLogout}
                  title="Sign Out"
                  className="p-1.5 rounded-md hover:bg-[#e6f2ff] text-[#0b6bcb] hover:text-[#0b6bcb] transition cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Viewport Content */}
      <main className="flex-1 overflow-y-auto bg-[#f4f9ff]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          {/* View Title Bar */}
          <div className="flex items-center justify-between pb-3 border-b border-[#e6f2ff]">
            <div>
              <h2 className="font-serif text-xl sm:text-2xl text-[#0a3d73] font-normal capitalize tracking-tight">
                {activeTab === 'dashboard' ? 'Editorial Overview' :
                 activeTab === 'designer' ? 'Visual Page Designer' :
                 activeTab === 'contents' ? 'Contents Library' :
                 activeTab === 'content' ? 'Publish HTML Webpage' : activeTab}
              </h2>
              <p className="text-xs text-[#4a6382] mt-0.5">
                {activeTab === 'dashboard' && 'Live publication telemetry, content metrics, and visual pages overview.'}
                {activeTab === 'designer' && 'Design responsive, multi-device web pages with drag-and-drop, precision snapping, and CMS collections.'}
                {activeTab === 'contents' && 'Browse, manage, and filter all draft and published HTML pages created by users.'}
                {activeTab === 'content' && 'Upload and publish standalone HTML webpages with instant public reader access.'}
              </p>
            </div>
          </div>
          {/* ========================================================= */}
          {/* 0. VISUAL DESIGNER VIEW */}
          {/* ========================================================= */}
          {activeTab === 'designer' && (
            <div className="space-y-6 max-w-6xl mx-auto">
              {/* Primary Launch Hero Banner */}
              <div className="p-6 sm:p-8 rounded-2xl bg-gradient-to-r from-[#0a3d73] via-[#0b6bcb] to-[#0284c7] text-white shadow-md relative overflow-hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                <div className="space-y-2.5 max-w-xl z-10">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-xs text-[11px] font-semibold text-amber-200 uppercase tracking-wider">
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>Visual Page Designer</span>
                  </div>
                  <h3 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-white leading-tight">
                    Build Responsive Web Experiences Without Code
                  </h3>
                  <p className="text-xs sm:text-sm text-[#e0f2fe] leading-relaxed">
                    Visual drag-and-drop canvas with magnetic alignment snapping, 8-point resize handles, responsive breakpoint previews (Desktop, Tablet, Mobile), and dynamic CMS collection binding.
                  </p>
                </div>
                <div className="z-10 shrink-0 flex flex-col sm:flex-row gap-3 w-full md:w-auto">
                  <Link
                    to="/admin/builder"
                    className="px-5 py-3 rounded-xl bg-white hover:bg-[#f4f9ff] text-[#0a3d73] text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 shadow-sm transition hover:scale-[1.02] cursor-pointer"
                  >
                    <PenTool className="w-4 h-4 text-[#0b6bcb]" />
                    <span>Launch Visual Designer</span>
                  </Link>
                </div>
              </div>

              {/* Starter Templates Grid */}
              <div className="space-y-3">
                <h4 className="font-serif text-base font-semibold text-[#0a3d73]">
                  Start Designing from a Template
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {[
                    {
                      title: 'Blank Canvas',
                      desc: 'Start with a clean slate. Drag sections, containers, headings, and custom components.',
                      badge: 'Universal',
                      icon: Layers,
                    },
                    {
                      title: 'Hero & Product Showcase',
                      desc: 'High-impact landing layout featuring gradient headers, call-to-actions, and card matrices.',
                      badge: 'Popular',
                      icon: Sparkles,
                    },
                    {
                      title: 'Editorial & Storytelling',
                      desc: 'Optimized typography hierarchy, testimonials, FAQs, and dynamic CMS data binding.',
                      badge: 'Content',
                      icon: BookOpen,
                    },
                  ].map((tmpl, idx) => {
                    const TIcon = tmpl.icon;
                    return (
                      <div
                        key={idx}
                        className="p-5 rounded-xl border border-[#cfe3f7] bg-white shadow-2xs hover:border-[#0b6bcb] hover:shadow-xs transition flex flex-col justify-between space-y-4"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="w-8 h-8 rounded-lg bg-[#e6f2ff] flex items-center justify-center text-[#0b6bcb]">
                              <TIcon className="w-4 h-4" />
                            </div>
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#f4f9ff] text-[#0b6bcb] border border-[#bae6fd] font-semibold">
                              {tmpl.badge}
                            </span>
                          </div>
                          <h5 className="font-serif text-sm font-semibold text-[#0a3d73]">{tmpl.title}</h5>
                          <p className="text-xs text-[#4a6382] leading-relaxed">{tmpl.desc}</p>
                        </div>
                        <Link
                          to="/admin/builder"
                          className="w-full py-2 rounded-lg border border-[#cfe3f7] hover:border-[#0b6bcb] bg-[#f4f9ff] hover:bg-[#e6f2ff] text-xs font-semibold text-[#0a3d73] flex items-center justify-center gap-1.5 transition"
                        >
                          <span>Open in Designer</span>
                          <ArrowUpRight className="w-3.5 h-3.5 text-[#0b6bcb]" />
                        </Link>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Saved Visual Pages List */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-serif text-base font-semibold text-[#0a3d73]">
                    Your Visual Pages
                  </h4>
                  <Link
                    to="/admin/builder"
                    className="text-xs font-semibold text-[#0b6bcb] hover:underline flex items-center gap-1"
                  >
                    <span>+ New Visual Page</span>
                  </Link>
                </div>

                {contents.filter(c => (c.summary && c.summary.startsWith('[builder]')) || (c.body && c.body.includes('"version":'))).length === 0 ? (
                  <div className="p-8 text-center border border-[#cfe3f7] rounded-xl bg-white space-y-3">
                    <p className="text-xs text-[#4a6382]">
                      No visual pages created yet. Launch the Visual Designer above to design your first responsive page.
                    </p>
                    <Link
                      to="/admin/builder"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0b6bcb] text-white text-xs font-medium hover:bg-[#0956a8] transition shadow-2xs"
                    >
                      <PenTool className="w-3.5 h-3.5" />
                      <span>Create Visual Page</span>
                    </Link>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {contents
                      .filter(c => (c.summary && c.summary.startsWith('[builder]')) || (c.body && c.body.includes('"version":')))
                      .map((item) => {
                        const isPublished = item.status?.toLowerCase() === 'published';
                        const cleanSummary = item.summary?.startsWith('[builder]')
                          ? item.summary.replace('[builder]', '').trim()
                          : item.summary;
                        return (
                          <div
                            key={item.id}
                            className="p-5 rounded-xl border border-[#cfe3f7] bg-white space-y-3.5 shadow-2xs hover:border-[#bae6fd] hover:shadow-xs transition flex flex-col justify-between"
                          >
                            <div className="space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <h5 className="font-serif font-medium text-[#0a3d73] text-sm truncate">{item.title}</h5>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono uppercase font-semibold border ${
                                  isPublished ? 'bg-emerald-50 text-[#16a34a] border-emerald-200' : 'bg-amber-50 text-[#f59e0b] border-amber-200'
                                }`}>
                                  {isPublished ? 'PUBLISHED' : 'DRAFT'}
                                </span>
                              </div>
                              <p className="text-xs text-[#4a6382] line-clamp-2">{cleanSummary || 'Visual builder page layout.'}</p>
                              <div className="text-[11px] font-mono text-[#0b6bcb]">/pages/{item.slug}</div>
                            </div>
                            <div className="pt-3 border-t border-[#cfe3f7] flex items-center justify-between text-xs">
                              <Link
                                to={`/admin/builder/${item.id}`}
                                className="px-2.5 py-1 rounded bg-[#0b6bcb] hover:bg-[#0956a8] text-white flex items-center gap-1 font-mono text-[11px] font-medium transition"
                              >
                                <PenTool className="w-3 h-3" />
                                <span>Visual Builder ✎</span>
                              </Link>
                              {isPublished && (
                                <Link
                                  to={`/pages/${item.slug}`}
                                  target="_blank"
                                  className="text-[#0a3d73] hover:text-[#0b6bcb] flex items-center gap-1 text-[11px] font-mono font-medium"
                                >
                                  <span>View</span>
                                  <ArrowUpRight className="w-3 h-3" />
                                </Link>
                              )}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* 1. OVERVIEW VIEW */}
          {/* ========================================================= */}
          {activeTab === 'dashboard' && (
            <div className="space-y-8 max-w-5xl mx-auto">
              {/* Metric Tiles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Total Pages', count: contents.length, icon: BookOpen },
                  { label: 'Published Live', count: publishedCount, icon: ShieldCheck },
                  { label: 'Draft Pages', count: draftCount, icon: FileText },
                  { label: 'Visual Pages', count: contents.filter(c => c.summary?.startsWith('[builder]')).length || contents.length, icon: Sparkles },
                ].map((m, idx) => {
                  const Icon = m.icon;
                  return (
                    <div 
                      key={idx} 
                      className="p-5 rounded-lg border border-[#cfe3f7] bg-[#ffffff] shadow-2xs transition-all"
                    >
                      <div className="flex items-center justify-between text-xs text-[#4a6382] mb-2 font-medium">
                        <span>{m.label}</span>
                        <Icon className="w-4 h-4 text-[#0b6bcb]" />
                      </div>
                      <div className="text-2xl font-serif font-medium text-[#0a3d73] tracking-tight">{m.count}</div>
                    </div>
                  );
                })}
              </div>

              {/* Portal Quick Actions */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <button
                  type="button"
                  onClick={() => setActiveTab('designer')}
                  className="p-5 rounded-xl border border-[#cfe3f7] bg-white hover:bg-[#f4f9ff] hover:border-[#0b6bcb] transition shadow-2xs text-left group cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-lg bg-[#e6f2ff] flex items-center justify-center text-[#0b6bcb] mb-3 group-hover:scale-105 transition-transform">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <h4 className="font-serif text-sm font-semibold text-[#0a3d73] flex items-center justify-between">
                    <span>Design Visual Page</span>
                    <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity text-[#0b6bcb]" />
                  </h4>
                  <p className="text-xs text-[#4a6382] mt-1 leading-relaxed">
                    Build responsive pages with freeform drag, grid layout, and precision snapping.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('contents')}
                  className="p-5 rounded-xl border border-[#cfe3f7] bg-white hover:bg-[#f4f9ff] hover:border-[#0b6bcb] transition shadow-2xs text-left group cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-lg bg-[#e6f2ff] flex items-center justify-center text-[#0b6bcb] mb-3 group-hover:scale-105 transition-transform">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <h4 className="font-serif text-sm font-semibold text-[#0a3d73] flex items-center justify-between">
                    <span>Contents Library</span>
                    <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity text-[#0b6bcb]" />
                  </h4>
                  <p className="text-xs text-[#4a6382] mt-1 leading-relaxed">
                    Browse, manage, and filter all draft and published visual pages.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('content')}
                  className="p-5 rounded-xl border border-[#cfe3f7] bg-white hover:bg-[#f4f9ff] hover:border-[#0b6bcb] transition shadow-2xs text-left group cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-lg bg-[#e6f2ff] flex items-center justify-center text-[#0b6bcb] mb-3 group-hover:scale-105 transition-transform">
                    <UploadCloud className="w-4 h-4" />
                  </div>
                  <h4 className="font-serif text-sm font-semibold text-[#0a3d73] flex items-center justify-between">
                    <span>Upload HTML Webpage</span>
                    <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity text-[#0b6bcb]" />
                  </h4>
                  <p className="text-xs text-[#4a6382] mt-1 leading-relaxed">
                    Upload and publish standalone HTML webpages with instant public reader access.
                  </p>
                </button>
              </div>

              {/* Event Bus Activity Feed */}
              <div className="rounded-lg border border-[#cfe3f7] bg-[#ffffff] p-6 shadow-2xs">
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#e6f2ff]">
                  <div className="flex items-center gap-2">
                    <Activity className="w-4 h-4 text-[#0b6bcb]" />
                    <h3 className="font-serif text-sm font-medium text-[#0a3d73]">Activity & Hook Timeline</h3>
                  </div>
                  <span className="text-[11px] text-[#4a6382] font-mono">Dispatched to activity_log</span>
                </div>

                <div className="space-y-2">
                  {stats?.recent_activity && stats.recent_activity.length > 0 ? (
                    stats.recent_activity.map((act) => (
                      <div key={act.id} className="flex items-center justify-between text-xs py-2 px-3 rounded bg-[#f4f9ff] border border-[#cfe3f7]">
                        <div className="flex items-center gap-3">
                          <span className="px-1.5 py-0.5 rounded bg-[#e6f2ff] text-[#0b6bcb] font-mono text-[10px]">
                            {act.actor}
                          </span>
                          <span className="text-[#3d2b1f] font-medium">{act.action}</span>
                          <span className="text-[#4a6382] text-[11px]">({act.entity})</span>
                        </div>
                        <span className="text-[#4a6382] font-mono text-[10px]">
                          {new Date(act.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-[#4a6382] italic py-3 text-center">No activity recorded yet.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* 2. HTML WEBPAGE PUBLISHING & MANAGEMENT */}
          {/* ========================================================= */}
          {activeTab === 'content' && (
            <div className="max-w-6xl mx-auto space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
                {/* Left Column: Direct HTML File Uploader & Publisher */}
                <div className="lg:col-span-7 space-y-5">
                  <div className="rounded-xl border border-[#cfe3f7] bg-[#ffffff] p-6 shadow-2xs space-y-5">
                    <div className="flex items-center justify-between pb-3 border-b border-[#cfe3f7]">
                      <div>
                        <h3 className="font-serif text-base font-semibold text-[#0a3d73] flex items-center gap-2">
                          <UploadCloud className="w-5 h-5 text-[#0b6bcb]" />
                          Publish HTML Webpage
                        </h3>
                        <p className="text-xs text-[#4a6382] mt-0.5">
                          Upload standalone .html files to publish directly to the public web.
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-[#e6f2ff] text-[#0b6bcb] border border-[#bae6fd]">
                        Direct Publish
                      </span>
                    </div>

                    {/* Drag & Drop Zone */}
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragOver(true);
                      }}
                      onDragLeave={() => setIsDragOver(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDragOver(false);
                        const file = e.dataTransfer.files?.[0];
                        if (file) processHtmlFile(file);
                      }}
                      className={`border-2 border-dashed rounded-xl p-8 text-center transition-all cursor-pointer ${
                        isDragOver
                          ? 'border-[#0b6bcb] bg-[#e6f2ff]'
                          : selectedHtmlFile
                          ? 'border-emerald-300 bg-emerald-50/40'
                          : 'border-[#cfe3f7] bg-[#f4f9ff] hover:border-[#0b6bcb] hover:bg-[#e6f2ff]/50'
                      }`}
                    >
                      <input
                        type="file"
                        id="html-file-upload-input"
                        accept=".html,.htm"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) processHtmlFile(file);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                      <label htmlFor="html-file-upload-input" className="cursor-pointer block space-y-3">
                        <div className="w-12 h-12 mx-auto rounded-full bg-[#e6f2ff] flex items-center justify-center text-[#0b6bcb]">
                          <FileCode className="w-6 h-6" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-[#0a3d73]">
                            {selectedHtmlFile ? (
                              <span className="text-emerald-700 font-semibold">{htmlFileName}</span>
                            ) : (
                              <>
                                Drop your <span className="font-semibold text-[#0b6bcb]">.html</span> file here, or{' '}
                                <span className="text-[#0b6bcb] underline">browse</span>
                              </>
                            )}
                          </p>
                          <p className="text-xs text-[#4a6382] mt-1">
                            {selectedHtmlFile
                              ? `${htmlFileSize} • Detected title: "${htmlTitle}"`
                              : 'Supports pure HTML, CSS, JavaScript, Tailwind, and interactive widgets (up to 10MB)'}
                          </p>
                        </div>
                      </label>
                    </div>

                    {/* File Details & Publish Actions (shown when file is loaded) */}
                    {selectedHtmlFile && (
                      <div className="space-y-4 p-4 rounded-lg bg-[#f4f9ff] border border-[#cfe3f7] animate-fade-in">
                        <div className="space-y-3">
                          <div>
                            <label className="block text-xs font-medium text-[#0a3d73] mb-1">
                              Webpage Title (extracted from &lt;title&gt;)
                            </label>
                            <input
                              type="text"
                              value={htmlTitle}
                              onChange={(e) => setHtmlTitle(e.target.value)}
                              className="w-full bg-white border border-[#cfe3f7] px-3 py-2 rounded-lg text-sm text-[#0a3d73] font-medium focus:outline-none focus:border-[#0b6bcb]"
                              placeholder="Webpage Title..."
                              required
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-[#0a3d73] mb-1">
                              Summary / Excerpt (Optional)
                            </label>
                            <input
                              type="text"
                              value={htmlSummary}
                              onChange={(e) => setHtmlSummary(e.target.value)}
                              className="w-full bg-white border border-[#cfe3f7] px-3 py-1.5 rounded-lg text-xs text-[#4a6382] focus:outline-none focus:border-[#0b6bcb]"
                              placeholder="Brief excerpt for index listings..."
                            />
                          </div>

                          {/* Live Preview Toggle */}
                          <div>
                            <button
                              type="button"
                              onClick={() => setHtmlPreviewOpen(!htmlPreviewOpen)}
                              className="text-xs text-[#0b6bcb] hover:underline flex items-center gap-1 font-medium cursor-pointer"
                            >
                              {htmlPreviewOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                              {htmlPreviewOpen ? 'Hide Preview' : 'Preview HTML in Sandboxed Frame'}
                            </button>

                            {htmlPreviewOpen && (
                              <div className="mt-2 rounded-lg border border-[#cfe3f7] bg-white overflow-hidden shadow-inner">
                                <div className="bg-[#e6f2ff] px-3 py-1 border-b border-[#cfe3f7] text-[10px] font-mono text-[#4a6382] flex justify-between">
                                  <span>Sandboxed Live Preview</span>
                                  <span className="text-emerald-700 font-sans">sandbox="allow-scripts"</span>
                                </div>
                                <iframe
                                  srcDoc={htmlContent}
                                  title="HTML Preview"
                                  sandbox="allow-scripts"
                                  className="w-full h-64 border-0 bg-white"
                                />
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-[#cfe3f7]">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedHtmlFile(null);
                              setHtmlFileName('');
                              setHtmlTitle('');
                              setHtmlContent('');
                              setHtmlSummary('');
                              setHtmlFileSize('');
                              setHtmlPreviewOpen(false);
                            }}
                            className="text-xs text-[#4a6382] hover:text-[#e11d48] transition cursor-pointer"
                          >
                            Cancel
                          </button>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isPublishingHtml || !htmlContent.trim()}
                              onClick={(e) => handlePublishHtml(e, 'draft')}
                              className="px-4 py-2 rounded-lg border border-[#0b6bcb] text-[#0b6bcb] hover:bg-[#e6f2ff] text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>Save as Draft</span>
                            </button>

                            <button
                              type="button"
                              disabled={isPublishingHtml || !htmlContent.trim()}
                              onClick={(e) => handlePublishHtml(e, 'published')}
                              className="px-5 py-2 rounded-lg bg-[#0b6bcb] hover:bg-[#0956a8] text-white text-xs font-semibold flex items-center gap-2 transition shadow-xs cursor-pointer disabled:opacity-50"
                            >
                              {isPublishingHtml ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                              <span>{isPublishingHtml ? 'Publishing...' : 'Publish Live'}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Column: Published HTML Webpages Index */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="flex items-center justify-between pb-1">
                    <h3 className="font-serif text-sm font-medium text-[#0a3d73]">
                      Recent Webpages ({contents.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('contents')}
                      className="text-xs text-[#0b6bcb] hover:underline font-medium flex items-center gap-1 cursor-pointer"
                    >
                      View all in Contents →
                    </button>
                  </div>

                  <div className="space-y-3">
                    {contents.map((item) => {
                      const isPublished = item.status?.toLowerCase() === 'published';
                      return (
                        <div
                          key={item.id}
                          className="p-4 rounded-xl border border-[#cfe3f7] bg-[#ffffff] space-y-3 shadow-2xs hover:border-[#bae6fd] transition"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h4 className="font-serif font-medium text-[#0a3d73] text-sm leading-snug">{item.title}</h4>
                              <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                                <span className="inline-flex items-center gap-1 text-[10px] text-[#0a3d73] bg-[#e6f2ff] px-1.5 py-0.5 rounded border border-[#bae6fd] font-mono">
                                  <FileCode className="w-3 h-3 text-[#0b6bcb]" /> HTML Webpage
                                </span>
                                <span className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase font-semibold border ${
                                  isPublished
                                    ? 'bg-emerald-50 text-[#16a34a] border-emerald-200'
                                    : 'bg-amber-50 text-[#f59e0b] border-amber-200'
                                }`}>
                                  {isPublished ? 'PUBLISHED' : 'DRAFT'}
                                </span>
                              </div>
                            </div>
                          </div>

                          {item.summary && (
                            <p className="text-xs text-[#4a6382] line-clamp-2 leading-relaxed">{item.summary}</p>
                          )}

                          <div className="pt-2 border-t border-[#cfe3f7] flex items-center justify-between text-xs">
                            <div className="flex items-center gap-2">
                              {isPublished ? (
                                <Link
                                  to={
                                    (item.summary && item.summary.startsWith('[builder]')) ||
                                    (item.body && (item.body.includes('"version":') || item.body.includes('"root":')))
                                      ? `/pages/${item.slug || item.id}`
                                      : `/articles/${item.slug || item.id}`
                                  }
                                  target="_blank"
                                  className="px-2.5 py-1 rounded bg-[#0b6bcb] hover:bg-[#0956a8] text-white flex items-center gap-1 text-[11px] font-mono font-medium shadow-2xs transition"
                                >
                                  <span>View Webpage</span>
                                  <ArrowUpRight className="w-3 h-3" />
                                </Link>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handlePublishDraft(item.id)}
                                  className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1 text-[11px] font-mono font-medium shadow-2xs transition cursor-pointer"
                                  title="Publish draft to live"
                                >
                                  <Check className="w-3 h-3" />
                                  <span>Publish</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => setPreviewModalContent(item)}
                                className="px-2 py-1 rounded border border-[#cfe3f7] bg-[#f4f9ff] hover:bg-[#e6f2ff] text-[#0a3d73] flex items-center gap-1 text-[11px] font-mono cursor-pointer transition"
                              >
                                <Eye className="w-3 h-3 text-[#0b6bcb]" />
                                <span>Preview</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleOpenRevisions(item)}
                                className="text-[#4a6382] hover:text-[#0a3d73] flex items-center gap-1 text-[11px] font-mono cursor-pointer"
                              >
                                <History className="w-3 h-3" />
                                <span>Revisions</span>
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleDeleteContent(item.id)}
                              className="p-1 rounded text-[#4a6382] hover:text-[#e11d48] hover:bg-red-50 transition cursor-pointer"
                              title="Delete Document"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                    {contents.length === 0 && (
                      <div className="p-8 text-center border border-[#cfe3f7] rounded-xl bg-white text-xs text-[#4a6382]">
                        No HTML webpages published yet. Drop or select an HTML file on the left to publish your first page!
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* 5. CONTENTS LIBRARY (DRAFTS & PUBLISHED WEBPAGES) */}
          {/* ========================================================= */}
          {activeTab === 'contents' && (
            <div className="space-y-6 max-w-6xl mx-auto">
              {/* Header Controls: Filters + Search + New Button */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-4 rounded-xl border border-[#cfe3f7] bg-white shadow-2xs">
                {/* Filter Pills */}
                <div className="flex items-center gap-1.5 p-1 rounded-lg bg-[#f4f9ff] border border-[#cfe3f7] self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setContentsFilter('all')}
                    className={`px-3 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                      contentsFilter === 'all'
                        ? 'bg-[#0b6bcb] text-white shadow-xs font-semibold'
                        : 'text-[#4a6382] hover:text-[#0a3d73]'
                    }`}
                  >
                    All Pages ({contents.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setContentsFilter('published')}
                    className={`px-3 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                      contentsFilter === 'published'
                        ? 'bg-emerald-600 text-white shadow-xs font-semibold'
                        : 'text-[#4a6382] hover:text-[#0a3d73]'
                    }`}
                  >
                    Published ({publishedCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setContentsFilter('draft')}
                    className={`px-3 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                      contentsFilter === 'draft'
                        ? 'bg-amber-600 text-white shadow-xs font-semibold'
                        : 'text-[#4a6382] hover:text-[#0a3d73]'
                    }`}
                  >
                    Drafts ({draftCount})
                  </button>
                </div>

                {/* Search Box + Upload Action */}
                <div className="flex items-center gap-2 flex-1 sm:justify-end">
                  <div className="relative flex-1 max-w-xs">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#4a6382]" />
                    <input
                      type="text"
                      placeholder="Search title, slug, excerpt..."
                      value={contentsSearch}
                      onChange={(e) => setContentsSearch(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder-[#4a6382] focus:outline-none focus:border-[#0b6bcb] focus:bg-white transition"
                    />
                  </div>
                  <Link
                    to="/admin/builder"
                    className="px-3.5 py-1.5 rounded-lg bg-[#0a3d73] hover:bg-[#082d56] text-white text-xs font-medium flex items-center gap-1.5 transition shadow-2xs shrink-0 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>Design Visual Page</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setActiveTab('content')}
                    className="px-3 py-1.5 rounded-lg border border-[#cfe3f7] bg-white hover:bg-[#f4f9ff] text-[#0a3d73] text-xs font-medium flex items-center gap-1.5 transition shadow-2xs shrink-0 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#0b6bcb]" />
                    <span>Upload Webpage</span>
                  </button>
                </div>
              </div>

              {/* Contents Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredContents.map((item) => {
                  const isPublished = item.status?.toLowerCase() === 'published';
                  const isBuilder = (item.summary && item.summary.startsWith('[builder]')) || (item.body && item.body.includes('"version":'));
                  const cleanSummary = isBuilder && item.summary?.startsWith('[builder]')
                    ? item.summary.replace('[builder]', '').trim()
                    : item.summary;
                  const publicViewUrl = isBuilder ? `/pages/${item.slug || item.id}` : `/articles/${item.slug || item.id}`;

                  return (
                    <div
                      key={item.id}
                      className="p-5 rounded-xl border border-[#cfe3f7] bg-white space-y-3.5 shadow-2xs hover:border-[#bae6fd] hover:shadow-xs transition flex flex-col justify-between"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="font-serif font-medium text-[#0a3d73] text-sm leading-snug line-clamp-2">
                            {item.title}
                          </h4>
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono uppercase font-semibold border ${
                            isPublished
                              ? 'bg-emerald-50 text-[#16a34a] border-emerald-200'
                              : 'bg-amber-50 text-[#f59e0b] border-amber-200'
                          }`}>
                            {isPublished ? 'PUBLISHED' : 'DRAFT'}
                          </span>
                          {isBuilder ? (
                            <span className="inline-flex items-center gap-1 text-[10px] text-[#0a3d73] bg-[#bae6fd]/50 px-2 py-0.5 rounded border border-[#bae6fd] font-mono font-medium">
                              <Sparkles className="w-3 h-3 text-[#0b6bcb]" /> Visual Page
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] text-[#0a3d73] bg-[#e6f2ff] px-2 py-0.5 rounded border border-[#bae6fd] font-mono">
                              <FileCode className="w-3 h-3 text-[#0b6bcb]" /> HTML
                            </span>
                          )}
                        </div>

                        {cleanSummary ? (
                          <p className="text-xs text-[#4a6382] line-clamp-2 leading-relaxed">
                            {cleanSummary}
                          </p>
                        ) : (
                          <p className="text-xs text-[#4a6382]/60 italic">
                            No summary provided.
                          </p>
                        )}

                        <div className="text-[11px] font-mono text-[#4a6382] truncate">
                          {isBuilder ? `/pages/${item.slug}` : `/${item.slug}`}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-[#cfe3f7] space-y-2.5">
                        <div className="flex items-center justify-between text-[11px] text-[#4a6382]">
                          <span>
                            {isPublished && item.published_at
                              ? `Published: ${new Date(item.published_at).toLocaleDateString()}`
                              : `Created: ${new Date(item.created_at).toLocaleDateString()}`}
                          </span>
                        </div>

                        <div className="flex items-center justify-between text-xs pt-1">
                          <div className="flex items-center gap-2">
                            {isPublished ? (
                              <Link
                                to={publicViewUrl}
                                target="_blank"
                                className="px-2.5 py-1 rounded bg-[#0b6bcb] hover:bg-[#0956a8] text-white flex items-center gap-1 text-[11px] font-mono font-medium shadow-2xs transition"
                              >
                                <span>View</span>
                                <ArrowUpRight className="w-3 h-3" />
                              </Link>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handlePublishDraft(item.id)}
                                className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1 text-[11px] font-mono font-medium shadow-2xs transition cursor-pointer"
                                title="Publish draft to live"
                              >
                                <Check className="w-3 h-3" />
                                <span>Publish</span>
                              </button>
                            )}

                            {isBuilder && (
                              <Link
                                to={`/admin/builder/${item.id}`}
                                className="px-2 py-1 rounded border border-[#0b6bcb] bg-[#e6f2ff] hover:bg-[#cfe3f7] text-[#0a3d73] flex items-center gap-1 text-[11px] font-mono cursor-pointer transition font-medium"
                                title="Edit in Visual Page Builder"
                              >
                                <PenTool className="w-3 h-3 text-[#0b6bcb]" />
                                <span>Builder</span>
                              </Link>
                            )}

                            <button
                              type="button"
                              onClick={() => setPreviewModalContent(item)}
                              className="px-2 py-1 rounded border border-[#cfe3f7] bg-[#f4f9ff] hover:bg-[#e6f2ff] text-[#0a3d73] flex items-center gap-1 text-[11px] font-mono cursor-pointer transition"
                              title="Preview in sandboxed viewer"
                            >
                              <Eye className="w-3 h-3 text-[#0b6bcb]" />
                              <span>Preview</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleOpenRevisions(item)}
                              className="text-[#4a6382] hover:text-[#0a3d73] flex items-center gap-1 text-[11px] font-mono cursor-pointer"
                              title="View Revisions & Diffs"
                            >
                              <History className="w-3 h-3" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleDeleteContent(item.id)}
                            className="p-1 rounded text-[#4a6382] hover:text-[#e11d48] hover:bg-red-50 transition cursor-pointer"
                            title="Delete Document"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Empty State */}
              {filteredContents.length === 0 && (
                <div className="p-12 text-center border border-[#cfe3f7] rounded-xl bg-white space-y-4 shadow-2xs">
                  <div className="w-12 h-12 mx-auto rounded-full bg-[#e6f2ff] flex items-center justify-center text-[#0b6bcb]">
                    <FileCode className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="font-serif text-base text-[#0a3d73] font-medium">
                      {contentsFilter === 'all'
                        ? 'No HTML webpages found'
                        : contentsFilter === 'published'
                        ? 'No published webpages found'
                        : 'No draft webpages found'}
                    </h4>
                    <p className="text-xs text-[#4a6382] mt-1 max-w-sm mx-auto">
                      {contentsSearch
                        ? `No pages match the search query "${contentsSearch}".`
                        : 'Upload and publish or save HTML files to see them here.'}
                    </p>
                  </div>
                  <div className="flex items-center justify-center gap-3 pt-2">
                    <Link
                      to="/admin/builder"
                      className="px-4 py-2 rounded-lg bg-[#0a3d73] hover:bg-[#082d56] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition shadow-2xs cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                      <span>Design Visual Page</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => setActiveTab('content')}
                      className="px-4 py-2 rounded-lg border border-[#cfe3f7] bg-white hover:bg-[#f4f9ff] text-[#0a3d73] text-xs font-semibold inline-flex items-center gap-1.5 transition shadow-2xs cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#0b6bcb]" />
                      <span>Upload Standalone HTML</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Revisions & Diff Modal */}
      {revisionsModalArticle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 animate-fade-in">
          <div className="w-full max-w-2xl bg-white rounded-xl border border-[#cfe3f7] shadow-xl p-6 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-[#cfe3f7]">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-[#0b6bcb]" />
                <h3 className="font-serif text-sm font-medium text-[#0a3d73]">
                  Revision History: {revisionsModalArticle.title}
                </h3>
              </div>
              <button
                onClick={() => {
                  setRevisionsModalArticle(null);
                  setActiveDiff(null);
                }}
                className="text-[#4a6382] hover:text-[#0a3d73] p-1 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-4">
              {isLoadingRevisions ? (
                <div className="py-8 flex justify-center">
                  <Loader2 className="w-6 h-6 animate-spin text-[#0b6bcb]" />
                </div>
              ) : selectedArticleRevisions.length === 0 ? (
                <p className="text-xs text-[#4a6382] italic text-center py-6">
                  No historical snapshots found. Revisions are created when proposals are approved or content is rolled back.
                </p>
              ) : (
                <div className="space-y-3">
                  {selectedArticleRevisions.map((rev, idx) => (
                    <div
                      key={rev.id || idx}
                      className="p-3.5 rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold text-[#0b6bcb] bg-[#f0e6dc] px-1.5 py-0.5 rounded text-[10px]">
                            Rev #{rev.revision_number}
                          </span>
                          <span className="font-medium text-[#0a3d73]">{rev.change_reason || 'Revision snapshot'}</span>
                        </div>
                        <p className="text-[11px] text-[#4a6382] font-mono mt-1">
                          {new Date(rev.created_at).toLocaleString()}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        {idx > 0 && (
                          <button
                            onClick={() => handleViewDiff(selectedArticleRevisions[idx].revision_number, selectedArticleRevisions[0].revision_number)}
                            className="px-2.5 py-1 rounded bg-[#ffffff] border border-[#cfe3f7] text-[#5c4e43] text-[11px] font-medium hover:bg-[#e6f2ff] transition cursor-pointer"
                          >
                            Diff vs Latest
                          </button>
                        )}
                        <button
                          onClick={() => handleRollback(rev.revision_number)}
                          className="px-2.5 py-1 rounded bg-[#0b6bcb] text-white text-[11px] font-medium hover:bg-[#0b6bcb] transition flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Rollback
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Active Diff Display */}
              {activeDiff && (
                <div className="mt-4 p-4 rounded-lg bg-[#07182e] text-white font-mono text-[11px] overflow-x-auto space-y-1">
                  <div className="text-[#bae6fd] pb-2 border-b border-[#1d3d66] flex justify-between">
                    <span>Diff: Rev #{activeDiff.fromRev} → Rev #{activeDiff.toRev}</span>
                    <button onClick={() => setActiveDiff(null)} className="text-[#d88989] hover:underline cursor-pointer">
                      Close Diff
                    </button>
                  </div>
                  {activeDiff.diffLines.length === 0 ? (
                    <p className="text-gray-400 py-2">No textual differences between revisions.</p>
                  ) : (
                    activeDiff.diffLines.map((line, i) => (
                      <div
                        key={i}
                        className={
                          line.startsWith('+') && !line.startsWith('+++')
                            ? 'text-emerald-400 bg-emerald-950/40 px-1 rounded'
                            : line.startsWith('-') && !line.startsWith('---')
                            ? 'text-rose-400 bg-rose-950/40 px-1 rounded'
                            : line.startsWith('@@')
                            ? 'text-amber-300'
                            : 'text-gray-300'
                        }
                      >
                        {line}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#cfe3f7] flex justify-end">
              <button
                onClick={() => {
                  setRevisionsModalArticle(null);
                  setActiveDiff(null);
                }}
                className="px-4 py-1.5 rounded bg-[#e6f2ff] hover:bg-[#eae1d5] text-xs font-medium text-[#0b6bcb] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sandboxed HTML Preview Modal */}
      {previewModalContent && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-[#cfe3f7] w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-fade-in">
            <div className="p-4 border-b border-[#cfe3f7] bg-[#f4f9ff] flex items-center justify-between">
              <div>
                <h3 className="font-serif text-base font-semibold text-[#0a3d73]">
                  {previewModalContent.title}
                </h3>
                <p className="text-xs text-[#4a6382] font-mono mt-0.5">
                  Sandboxed Preview • /{previewModalContent.slug}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewModalContent(null)}
                className="p-1 rounded-md text-[#4a6382] hover:text-[#0a3d73] hover:bg-[#e6f2ff] transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-hidden p-2 bg-slate-100">
              <iframe
                srcDoc={previewModalContent.body}
                title={previewModalContent.title}
                sandbox="allow-scripts"
                className="w-full h-[65vh] border-0 rounded-lg bg-white shadow-inner"
              />
            </div>
            <div className="p-3 border-t border-[#cfe3f7] bg-[#f4f9ff] flex items-center justify-between">
              <span className="text-[11px] font-mono text-[#4a6382]">
                Status: {previewModalContent.status?.toUpperCase()}
              </span>
              <div className="flex items-center gap-2">
                {previewModalContent.status?.toLowerCase() === 'draft' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await handlePublishDraft(previewModalContent.id);
                      setPreviewModalContent(null);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1 transition cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Publish Live Now</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewModalContent(null)}
                  className="px-3 py-1.5 rounded-lg border border-[#cfe3f7] bg-white text-xs text-[#4a6382] hover:text-[#0a3d73] transition cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
    )}
    </>
  );
}

export default CMSDashboard;
