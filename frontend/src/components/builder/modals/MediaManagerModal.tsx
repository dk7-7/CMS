import React, { useState, useEffect, useRef } from 'react';
import type { MediaItem } from '../../../types/media';
import { mediaApi } from '../../../lib/mediaApi';
import {
  X,
  UploadCloud,
  Search,
  Grid,
  List as ListIcon,
  Image as ImageIcon,
  Video,
  FileText,
  Trash2,
  Check,
  AlertTriangle,
  Loader2,
  Sparkles,
} from 'lucide-react';

interface MediaManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectMedia: (media: MediaItem) => void;
  filterKind?: 'all' | 'image' | 'video';
  title?: string;
}

export const MediaManagerModal: React.FC<MediaManagerModalProps> = ({
  isOpen,
  onClose,
  onSelectMedia,
  filterKind = 'all',
  title = 'Select Media Asset',
}) => {
  const [mediaList, setMediaList] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTabKind, setActiveTabKind] = useState<'all' | 'image' | 'video'>(filterKind);
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchMedia = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const data = await mediaApi.listMedia({
        kind: activeTabKind === 'all' ? undefined : activeTabKind,
        q: searchQuery.trim() || undefined,
      });
      setMediaList(data);
    } catch (err: any) {
      setErrorMsg('Failed to load media assets.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchMedia();
    }
  }, [isOpen, activeTabKind, searchQuery]);

  if (!isOpen) return null;

  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setErrorMsg(null);
    try {
      const file = files[0];
      const uploaded = await mediaApi.uploadMedia(file);
      setMediaList((prev) => [uploaded, ...prev]);
      setSelectedMedia(uploaded);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.detail || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs select-none">
      <div className="bg-white rounded-2xl shadow-2xl border border-[#cfe3f7] w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-4 px-6 border-b border-[#cfe3f7] flex items-center justify-between bg-[#f4f9ff]">
          <div className="flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-[#0b6bcb]" />
            <h2 className="text-sm font-bold text-[#0a3d73]">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-white text-[#4a6382] hover:text-[#0a3d73] transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="p-4 border-b border-[#cfe3f7] bg-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-1 max-w-sm">
            <div className="relative w-full">
              <Search className="w-3.5 h-3.5 text-[#6a87aa] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search media files..."
                className="w-full pl-8 pr-2 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-hidden focus:border-[#0b6bcb]"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="file"
              ref={fileInputRef}
              accept="image/jpeg,image/png,image/webp,image/avif,image/gif,video/mp4,video/webm"
              className="hidden"
              onChange={(e) => handleFileUpload(e.target.files)}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="py-1.5 px-3 rounded-lg bg-[#0b6bcb] hover:bg-[#0a3d73] text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs transition cursor-pointer"
            >
              {uploading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Uploading...</span>
                </>
              ) : (
                <>
                  <UploadCloud className="w-3.5 h-3.5" />
                  <span>Upload from Device</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Error message */}
        {errorMsg && (
          <div className="p-3 mx-4 mt-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Media Grid */}
        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center gap-2 text-[#4a6382]">
              <Loader2 className="w-6 h-6 animate-spin text-[#0b6bcb]" />
              <span className="text-xs">Loading media assets...</span>
            </div>
          ) : mediaList.length === 0 ? (
            <div className="py-20 text-center text-[#4a6382] space-y-2">
              <ImageIcon className="w-10 h-10 text-[#cfe3f7] mx-auto" />
              <p className="text-sm font-semibold">No media items found</p>
              <p className="text-xs text-[#6a87aa]">Upload files from your computer to use them.</p>
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
              {mediaList.map((media) => (
                <div
                  key={media.id}
                  onClick={() => setSelectedMedia(media)}
                  className={`rounded-xl border overflow-hidden transition cursor-pointer flex flex-col bg-white ${
                    selectedMedia?.id === media.id
                      ? 'ring-3 ring-[#0b6bcb] border-[#0b6bcb]'
                      : 'border-[#cfe3f7] hover:border-[#0b6bcb]'
                  }`}
                >
                  <div className="w-full aspect-video bg-[#f4f9ff] relative flex items-center justify-center overflow-hidden">
                    {media.kind === 'image' ? (
                      <img src={media.url} alt={media.alt_text || ''} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-[#0a3d73] flex items-center justify-center">
                        <Video className="w-6 h-6 text-white" />
                      </div>
                    )}
                    {selectedMedia?.id === media.id && (
                      <div className="absolute top-1 right-1 p-1 rounded-full bg-[#0b6bcb] text-white shadow-xs">
                        <Check className="w-3 h-3" />
                      </div>
                    )}
                  </div>
                  <div className="p-2">
                    <p className="text-xs font-semibold text-[#0a3d73] truncate">{media.filename}</p>
                    <p className="text-[10px] text-[#6a87aa]">
                      {media.width && media.height ? `${media.width}×${media.height}` : media.kind}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 px-6 border-t border-[#cfe3f7] bg-[#f4f9ff] flex items-center justify-between">
          <span className="text-xs text-[#4a6382]">
            {selectedMedia ? `Selected: ${selectedMedia.filename}` : 'Select a file to continue'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-[#cfe3f7] text-xs font-medium text-[#4a6382] hover:bg-white transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!selectedMedia}
              onClick={() => {
                if (selectedMedia) {
                  onSelectMedia(selectedMedia);
                  onClose();
                }
              }}
              className="px-5 py-2 rounded-lg bg-[#0b6bcb] hover:bg-[#0a3d73] disabled:opacity-50 text-white text-xs font-semibold shadow-xs transition cursor-pointer disabled:cursor-not-allowed"
            >
              Use Selected Media
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
