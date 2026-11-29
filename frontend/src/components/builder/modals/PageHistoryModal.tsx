import React, { useState, useEffect } from 'react';
import { X, History, RotateCcw, Clock, AlertCircle } from 'lucide-react';
import { api } from '../../../lib/api';
import type { PageJSONTree } from '../../../types/builder';

interface RevisionItem {
  id: string;
  page_id: string;
  revision_number: number;
  title: string;
  json_tree: PageJSONTree;
  created_at: string;
  note?: string;
}

interface PageHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  pageId: string | null;
  onRestore: (revision: RevisionItem) => void;
}

export const PageHistoryModal: React.FC<PageHistoryModalProps> = ({
  isOpen,
  onClose,
  pageId,
  onRestore,
}) => {
  const [revisions, setRevisions] = useState<RevisionItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedRev, setSelectedRev] = useState<RevisionItem | null>(null);

  useEffect(() => {
    if (!isOpen || !pageId) return;
    const fetchHistory = async () => {
      setIsLoading(true);
      try {
        const res = await api.get(`/pages/${pageId}/revisions`);
        const data = res.data;
        setRevisions(data);
        if (data.length > 0) setSelectedRev(data[0]);
      } catch (err) {
        console.error('Failed to load revisions:', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchHistory();
  }, [isOpen, pageId]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="bg-[#ffffff] rounded-xl border border-[#cfe3f7] shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#cfe3f7] bg-[#f4f9ff]">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-[#0b6bcb]" />
            <div>
              <h3 className="font-serif text-base font-semibold text-[#0a3d73]">Version History & Restores</h3>
              <p className="text-xs text-[#4a6382]">Rollback to previous publication or autosave milestones</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-[#4a6382] hover:text-[#0a3d73] hover:bg-[#e6f2ff] transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 overflow-hidden flex-1 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Revision List */}
          <div className="border border-[#cfe3f7] rounded-lg p-2 overflow-y-auto max-h-[380px] space-y-1.5">
            {isLoading ? (
              <div className="p-4 text-center text-xs text-[#4a6382]">Loading versions...</div>
            ) : revisions.length === 0 ? (
              <div className="p-4 text-center text-xs text-[#4a6382] flex flex-col items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-[#0b6bcb]" />
                <span>No recorded snapshots yet. Revisions are created automatically upon publishing and major milestones.</span>
              </div>
            ) : (
              revisions.map((rev) => {
                const isSelected = selectedRev?.id === rev.id;
                const dateStr = new Date(rev.created_at).toLocaleString();
                return (
                  <button
                    key={rev.id}
                    onClick={() => setSelectedRev(rev)}
                    className={`w-full text-left p-2.5 rounded-lg border text-xs transition cursor-pointer flex flex-col gap-1 ${
                      isSelected
                        ? 'border-[#0b6bcb] bg-[#e6f2ff] text-[#0a3d73]'
                        : 'border-transparent hover:bg-[#f4f9ff] text-[#4a6382]'
                    }`}
                  >
                    <div className="flex items-center justify-between font-semibold">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-[#0b6bcb]" />
                        v{rev.revision_number} · {rev.note || 'Milestone'}
                      </span>
                    </div>
                    <span className="text-[10px] text-[#4a6382]">{dateStr}</span>
                  </button>
                );
              })
            )}
          </div>

          {/* Details / Preview */}
          <div className="border border-[#cfe3f7] rounded-lg p-3 bg-[#f4f9ff]/40 flex flex-col justify-between">
            {selectedRev ? (
              <div className="space-y-3 overflow-y-auto">
                <h4 className="text-xs font-semibold text-[#0a3d73] border-b border-[#cfe3f7] pb-1.5">
                  Snapshot Details
                </h4>
                <div className="text-xs text-[#4a6382] space-y-1">
                  <div><strong>Title:</strong> {selectedRev.title}</div>
                  <div><strong>Version:</strong> {selectedRev.revision_number}</div>
                  <div><strong>Date:</strong> {new Date(selectedRev.created_at).toLocaleString()}</div>
                  <div><strong>Components:</strong> {selectedRev.json_tree.root?.children?.length ?? 0} root items</div>
                </div>

                <div className="p-2.5 rounded bg-white border border-[#cfe3f7] text-[11px] text-[#4a6382]">
                  Restoring this version will replace your current canvas tree with this snapshot. You can undo or revert at any time.
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center h-full text-xs text-[#4a6382]">
                Select a revision to review details
              </div>
            )}

            {selectedRev && (
              <div className="pt-3 border-t border-[#cfe3f7] flex justify-end">
                <button
                  onClick={() => {
                    onRestore(selectedRev);
                    onClose();
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0b6bcb] hover:bg-[#0a3d73] text-xs font-medium text-white shadow-xs transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Restore This Snapshot
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-5 py-3 border-t border-[#cfe3f7] bg-[#f4f9ff]">
          <button
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg border border-[#cfe3f7] text-xs font-medium text-[#4a6382] hover:bg-[#ffffff] transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
