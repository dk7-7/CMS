import React, { useState, useEffect } from 'react';
import {
  X,
  UploadCloud,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Loader2,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';
import { siteApi } from '../../../lib/siteApi';
import { api } from '../../../lib/api';
import type { PrepublishCheckResponse, Site } from '../../../types/site';

interface PrepublishReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  site: Site | null;
  activePageId?: string | null;
  onPublishSuccess?: (releaseNumber: number) => void;
}

export const PrepublishReviewModal: React.FC<PrepublishReviewModalProps> = ({
  isOpen,
  onClose,
  site,
  activePageId,
  onPublishSuccess,
}) => {
  const [loading, setLoading] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [auditData, setAuditData] = useState<PrepublishCheckResponse | null>(null);
  const [selectedPageIds, setSelectedPageIds] = useState<Record<string, boolean>>({});
  const [changeSummary, setChangeSummary] = useState('');
  const [publishResult, setPublishResult] = useState<any | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmWarnings, setConfirmWarnings] = useState(false);

  // Fetch pre-publish audit when modal opens
  useEffect(() => {
    if (!isOpen || !site?.id) return;
    const fetchAudit = async () => {
      setLoading(true);
      setErrorMsg(null);
      setPublishResult(null);
      try {
        const data = await siteApi.prepublishCheck(site.id);
        setAuditData(data);

        // Pre-select ready pages and ensure active page is included by default
        const initialSelection: Record<string, boolean> = {};
        data.staged_pages.forEach((p) => {
          initialSelection[p.page_id] = p.will_publish;
        });
        if (activePageId) {
          initialSelection[activePageId] = true;
        }
        // If no ready pages exist at all, pre-select all draft pages so user can publish immediately
        if (data.staged_pages.length === 0 && data.draft_excluded_pages.length > 0) {
          data.draft_excluded_pages.forEach((p) => {
            initialSelection[p.page_id] = true;
          });
        }
        setSelectedPageIds(initialSelection);
      } catch (err: any) {
        console.error('Failed to run prepublish audit:', err);
        setErrorMsg('Failed to inspect site publishing status. Ensure backend is running.');
      } finally {
        setLoading(false);
      }
    };
    fetchAudit();
  }, [isOpen, site?.id, activePageId]);

  if (!isOpen) return null;

  const togglePageSelection = (pageId: string) => {
    setSelectedPageIds((prev) => ({
      ...prev,
      [pageId]: !prev[pageId],
    }));
  };

  const selectedCount = Object.values(selectedPageIds).filter(Boolean).length;

  const handlePublish = async () => {
    if (!site?.id) return;
    const ids = Object.keys(selectedPageIds).filter((id) => selectedPageIds[id]);
    if (ids.length === 0) {
      setErrorMsg('Please select at least one ready page to publish.');
      return;
    }

    setPublishing(true);
    setErrorMsg(null);
    try {
      // Ensure any selected draft page is marked ready prior to site release
      for (const pageId of ids) {
        const isDraft = auditData?.draft_excluded_pages.some((dp) => dp.page_id === pageId);
        if (isDraft) {
          try {
            await api.put(`/pages/${pageId}`, { status: 'ready' });
          } catch {
            // ignore
          }
        }
      }

      const res = await siteApi.publishSite(site.id, {
        selected_page_ids: ids,
        change_summary: changeSummary.trim() || undefined,
        decouple_warnings: confirmWarnings,
      });
      setPublishResult(res);
      if (onPublishSuccess) {
        onPublishSuccess(res.release_number);
      }
    } catch (err: any) {
      console.error('Failed to publish site:', err);
      setErrorMsg(err?.response?.data?.detail || 'Site publication failed during compilation.');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs select-none">
      <div className="bg-white rounded-2xl shadow-2xl border border-[#cfe3f7] w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-4 px-6 border-b border-[#cfe3f7] flex items-center justify-between bg-[#f4f9ff]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#0b6bcb]/10 border border-[#0b6bcb]/20 flex items-center justify-center text-[#0b6bcb]">
              <UploadCloud className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#0a3d73]">
                Publish Website: {site?.name}
              </h2>
              <p className="text-[11px] text-[#4a6382]">
                Atomic Release Snapshot deployment for <code className="font-mono text-[#0b6bcb]">/s/{site?.slug}</code>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-white text-[#4a6382] hover:text-[#0a3d73] transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {loading ? (
            <div className="py-16 text-center flex flex-col items-center justify-center gap-2 text-[#4a6382]">
              <Loader2 className="w-6 h-6 animate-spin text-[#0b6bcb]" />
              <span className="text-xs">Auditing site pages, scoped CSS, and dependencies...</span>
            </div>
          ) : publishResult ? (
            /* Success State */
            <div className="py-8 text-center flex flex-col items-center justify-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#0a3d73]">Release v{publishResult.release_number} Deployed Live!</h3>
                <p className="text-xs text-[#4a6382] mt-1 max-w-md mx-auto">
                  Published {publishResult.published_page_count} pages atomically. Release pointer flipped with zero downtime.
                </p>
              </div>

              <div className="bg-[#f4f9ff] border border-[#cfe3f7] p-3 rounded-xl text-left w-full max-w-md font-mono text-xs space-y-1">
                <div className="flex justify-between text-[#4a6382]">
                  <span>Release ID:</span>
                  <span className="text-[#0a3d73] truncate max-w-[200px]">{publishResult.release_id}</span>
                </div>
                <div className="flex justify-between text-[#4a6382]">
                  <span>Public Route:</span>
                  <a
                    href={`/s/${site?.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#0b6bcb] hover:underline flex items-center gap-1 font-semibold"
                  >
                    <span>/s/{site?.slug}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 rounded-lg bg-[#0b6bcb] hover:bg-[#0a3d73] text-white text-xs font-semibold shadow-xs transition cursor-pointer"
              >
                Done
              </button>
            </div>
          ) : (
            <>
              {errorMsg && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Linter Warnings */}
              {auditData?.linter_warnings && auditData.linter_warnings.length > 0 && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs space-y-2">
                  <div className="font-semibold flex items-center gap-1.5 text-amber-900">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>Pre-Flight Link Warnings ({auditData.linter_warnings.length})</span>
                  </div>
                  <ul className="list-disc list-inside text-[11px] space-y-1 text-amber-800 bg-white/70 p-2.5 rounded-lg border border-amber-200">
                    {auditData.linter_warnings.map((w, idx) => (
                      <li key={idx} className="leading-relaxed">{w}</li>
                    ))}
                  </ul>
                  <label className="flex items-center gap-2 pt-1 cursor-pointer font-medium text-amber-900">
                    <input
                      type="checkbox"
                      checked={confirmWarnings}
                      onChange={(e) => setConfirmWarnings(e.target.checked)}
                      className="rounded text-[#0b6bcb] border-amber-300"
                    />
                    <span>I understand there are broken or draft links and confirm I want to publish anyway</span>
                  </label>
                </div>
              )}

              {/* Staged Pages Section */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-bold text-[#0a3d73] uppercase tracking-wider">
                    Pages to Publish ({selectedCount})
                  </h4>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const next: Record<string, boolean> = {};
                        if (activePageId) next[activePageId] = true;
                        setSelectedPageIds(next);
                      }}
                      className="text-[11px] px-2 py-0.5 rounded border border-[#cfe3f7] bg-white hover:bg-[#f4f9ff] text-[#0a3d73] font-semibold cursor-pointer"
                      title="Select only the page currently open in editor"
                    >
                      Current Page Only
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next: Record<string, boolean> = {};
                        auditData?.staged_pages.forEach((p) => { next[p.page_id] = true; });
                        if (activePageId) next[activePageId] = true;
                        setSelectedPageIds(next);
                      }}
                      className="text-[11px] px-2 py-0.5 rounded border border-[#cfe3f7] bg-white hover:bg-[#f4f9ff] text-[#0b6bcb] font-semibold cursor-pointer"
                      title="Select all ready pages across site"
                    >
                      All Ready Pages
                    </button>
                  </div>
                </div>

                <div className="border border-[#cfe3f7] rounded-xl overflow-hidden divide-y divide-[#cfe3f7] bg-white">
                  {auditData?.staged_pages && auditData.staged_pages.length > 0 ? (
                    auditData.staged_pages.map((p) => {
                      const isChecked = selectedPageIds[p.page_id] || false;
                      return (
                        <div
                          key={p.page_id}
                          onClick={() => togglePageSelection(p.page_id)}
                          className={`p-3 flex items-center justify-between cursor-pointer transition text-xs ${
                            isChecked ? 'bg-[#f4f9ff]' : 'hover:bg-slate-50 opacity-70'
                          }`}
                        >
                          <div className="flex items-center gap-3 overflow-hidden">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => togglePageSelection(p.page_id)}
                              className="w-4 h-4 rounded text-[#0b6bcb] border-[#cfe3f7] focus:ring-[#0b6bcb] cursor-pointer"
                            />
                            <div className="truncate">
                              <div className="font-semibold text-[#0a3d73] truncate">{p.title}</div>
                              <div className="text-[10px] text-[#71879d] font-mono">{p.path}</div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[10px] font-medium text-[#0b6bcb] bg-white px-2 py-0.5 rounded border border-[#cfe3f7]">
                              Ready
                            </span>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="p-4 text-center text-xs text-[#71879d]">
                      No pages are currently marked ready. Mark pages ready in the Pages tree drawer.
                    </div>
                  )}
                </div>
              </div>

              {/* Draft Excluded Pages Section */}
              {auditData?.draft_excluded_pages && auditData.draft_excluded_pages.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs font-bold text-[#71879d] uppercase tracking-wider">
                      Draft Pages (Excluded from Release) ({auditData.draft_excluded_pages.length})
                    </h4>
                    <span className="text-[10px] text-amber-600 font-medium">Safe: Incomplete work will not leak</span>
                  </div>

                  <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100 bg-slate-50/50">
                    {auditData.draft_excluded_pages.map((dp) => {
                      const isChecked = selectedPageIds[dp.page_id] || false;
                      return (
                        <div
                          key={dp.page_id}
                          onClick={() => togglePageSelection(dp.page_id)}
                          className={`p-2.5 px-3 flex items-center justify-between text-xs cursor-pointer transition ${
                            isChecked ? 'bg-[#f4f9ff] border-l-2 border-[#0b6bcb]' : 'hover:bg-slate-100/70 opacity-70'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 truncate">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => togglePageSelection(dp.page_id)}
                              className="w-3.5 h-3.5 rounded text-[#0b6bcb] border-[#cfe3f7] focus:ring-[#0b6bcb] cursor-pointer"
                            />
                            <FileText className="w-3.5 h-3.5 text-slate-400" />
                            <span className="text-slate-700 font-medium truncate">{dp.title}</span>
                            <span className="text-[10px] text-slate-400 font-mono">{dp.path}</span>
                          </div>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded font-medium ${
                              isChecked
                                ? 'bg-[#e6f2ff] text-[#0b6bcb] border border-[#cfe3f7]'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {isChecked ? 'Staged' : 'Draft'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Release Notes Input */}
              <div>
                <label className="block text-xs font-semibold text-[#0a3d73] mb-1">
                  Release Notes / Change Summary
                </label>
                <input
                  type="text"
                  value={changeSummary}
                  onChange={(e) => setChangeSummary(e.target.value)}
                  placeholder="e.g. Navigation updates and new landing page hero"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#cfe3f7] focus:border-[#0b6bcb] focus:ring-1 focus:ring-[#0b6bcb] outline-hidden bg-white text-[#111827]"
                />
              </div>

              {/* Atomic Guarantee Callout */}
              <div className="p-3 rounded-xl bg-[#e6f2ff]/60 border border-[#90c5f9] text-[11px] text-[#0a3d73] flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-[#0b6bcb] shrink-0 mt-0.5" />
                <span>
                  <strong>Atomic Guarantee:</strong> All selected pages compile into an immutable release snapshot. If any page fails CSS validation or constraints, no changes go live.
                </span>
              </div>
            </>
          )}
        </div>

        {/* Footer Actions */}
        {!publishResult && (
          <div className="p-4 px-6 border-t border-[#cfe3f7] flex items-center justify-between bg-[#f4f9ff]">
            <button
              type="button"
              onClick={onClose}
              disabled={publishing}
              className="px-4 py-2 rounded-lg border border-[#cfe3f7] text-xs font-medium text-[#4a6382] hover:bg-white transition cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handlePublish}
              disabled={publishing || selectedCount === 0 || (Boolean(auditData?.linter_warnings && auditData.linter_warnings.length > 0) && !confirmWarnings)}
              title={
                Boolean(auditData?.linter_warnings && auditData.linter_warnings.length > 0) && !confirmWarnings
                  ? 'Confirm link warnings above to enable publishing'
                  : undefined
              }
              className="px-5 py-2 rounded-lg bg-[#0b6bcb] hover:bg-[#0a3d73] disabled:opacity-50 text-white text-xs font-semibold shadow-xs flex items-center gap-1.5 transition cursor-pointer disabled:cursor-not-allowed"
            >
              {publishing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Compiling & Publishing...</span>
                </>
              ) : (
                <>
                  <UploadCloud className="w-3.5 h-3.5" />
                  <span>Publish {selectedCount === 1 ? 'Page' : `Release (${selectedCount} Pages)`}</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
