import React, { useState, useEffect, useRef } from 'react';
import type { MediaItem } from '../../../types/media';
import { mediaApi } from '../../../lib/mediaApi';
import {
  UploadCloud,
  Search,
  Grid,
  List as ListIcon,
  Image as ImageIcon,
  Video,
  FileText,
  Trash2,
  Edit2,
  Folder,
  Tag,
  Check,
  X,
  AlertTriangle,
  Loader2,
  Sparkles,
  ExternalLink,
  Plus,
} from 'lucide-react';

interface MediaLibraryDrawerProps {
  onSelectMedia?: (media: MediaItem) => void;
  onInsertNode?: (type: 'image' | 'video', media: MediaItem) => void;
}

export const MediaLibraryDrawer: React.FC<MediaLibraryDrawerProps> = ({
  onSelectMedia,
  onInsertNode,
}) => {
  const [mediaList, setMediaList] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterKind, setFilterKind] = useState<'all' | 'image' | 'video'>('all');
  const [selectedFolder, setSelectedFolder] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [uploadProgress, setUploadProgress] = useState<{ [filename: string]: number }>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeMediaDetail, setActiveMediaDetail] = useState<MediaItem | null>(null);
  const [isSuggestingAlt, setIsSuggestingAlt] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchMedia = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const data = await mediaApi.listMedia({
        kind: filterKind === 'all' ? undefined : filterKind,
        folder: selectedFolder === 'all' ? undefined : selectedFolder,
        q: searchQuery.trim() || undefined,
      });
      setMediaList(data);
    } catch (err: any) {
      console.error('Failed to load media:', err);
      setErrorMsg('Failed to load media assets.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMedia();
  }, [filterKind, selectedFolder, searchQuery]);

  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setErrorMsg(null);

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      setUploadProgress((prev) => ({ ...prev, [file.name]: 10 }));
      try {
        const uploaded = await mediaApi.uploadMedia(file, {
          folder: selectedFolder === 'all' ? 'Default' : selectedFolder,
          onProgress: (pct) => {
            setUploadProgress((prev) => ({ ...prev, [file.name]: pct }));
          },
        });
        setUploadProgress((prev) => {
          const next = { ...prev };
          delete next[file.name];
          return next;
        });
        setMediaList((prev) => [uploaded, ...prev]);
      } catch (err: any) {
        console.error('Upload failed:', err);
        setErrorMsg(err.response?.data?.detail || `Failed to upload "${file.name}"`);
        setUploadProgress((prev) => {
          const next = { ...prev };
          delete next[file.name];
          return next;
        });
      }
    }
  };

  const handleDelete = async (media: MediaItem, force: boolean = false) => {
    if (!confirm(`Are you sure you want to delete "${media.filename}"?`)) return;
    try {
      await mediaApi.deleteMedia(media.id, force);
      setMediaList((prev) => prev.filter((m) => m.id !== media.id));
      if (activeMediaDetail?.id === media.id) setActiveMediaDetail(null);
    } catch (err: any) {
      const msg = err.response?.data?.detail || 'Failed to delete media asset';
      if (confirm(`${msg}\n\nDo you want to FORCE delete this asset?`)) {
        try {
          await mediaApi.deleteMedia(media.id, true);
          setMediaList((prev) => prev.filter((m) => m.id !== media.id));
          if (activeMediaDetail?.id === media.id) setActiveMediaDetail(null);
        } catch (forceErr: any) {
          alert(forceErr.response?.data?.detail || 'Force delete failed');
        }
      }
    }
  };

  const handleSuggestAlt = async (mediaId: string) => {
    try {
      setIsSuggestingAlt(true);
      const suggested = await mediaApi.suggestAltText(mediaId);
      if (activeMediaDetail && activeMediaDetail.id === mediaId) {
        setActiveMediaDetail({ ...activeMediaDetail, alt_text: suggested });
        await mediaApi.updateMedia(mediaId, { alt_text: suggested });
        setMediaList((prev) =>
          prev.map((m) => (m.id === mediaId ? { ...m, alt_text: suggested } : m))
        );
      }
    } catch (e) {
      console.error('Failed to suggest alt text:', e);
    } finally {
      setIsSuggestingAlt(false);
    }
  };

  const folders = Array.from(new Set(['Default', ...mediaList.map((m) => m.folder || 'Default')]));

  return (
    <div className="flex flex-col h-full bg-[#f4f9ff] text-[#0a3d73] select-none text-xs">
      {/* Upload Zone & Action Bar */}
      <div className="p-3 border-b border-[#cfe3f7] bg-white space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <input
            type="file"
            ref={fileInputRef}
            multiple
            accept="image/jpeg,image/png,image/webp,image/avif,image/gif,video/mp4,video/webm"
            className="hidden"
            onChange={(e) => handleFileUpload(e.target.files)}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full py-2 px-3 rounded-lg bg-[#0b6bcb] hover:bg-[#0a3d73] text-white font-semibold flex items-center justify-center gap-1.5 shadow-xs transition cursor-pointer"
          >
            <UploadCloud className="w-4 h-4" />
            <span>Upload Device Media</span>
          </button>
        </div>

        {/* Drop Zone Banner */}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFileUpload(e.dataTransfer.files);
          }}
          className="p-3 border-2 border-dashed border-[#cfe3f7] hover:border-[#0b6bcb] rounded-xl text-center bg-[#f4f9ff]/50 hover:bg-[#e6f2ff]/60 transition-colors cursor-pointer"
          onClick={() => fileInputRef.current?.click()}
        >
          <p className="text-[11px] font-medium text-[#0b6bcb]">
            Drag & drop images or videos here
          </p>
          <p className="text-[10px] text-[#6a87aa]">
            JPEG, PNG, WebP, AVIF, GIF (10MB) • MP4, WebM (100MB)
          </p>
        </div>

        {/* Upload Progress List */}
        {Object.keys(uploadProgress).length > 0 && (
          <div className="space-y-1.5 pt-1">
            {Object.entries(uploadProgress).map(([fname, pct]) => (
              <div key={fname} className="p-2 rounded-lg bg-[#e6f2ff] border border-[#cfe3f7]">
                <div className="flex items-center justify-between text-[11px] mb-1 font-medium">
                  <span className="truncate max-w-[150px]">{fname}</span>
                  <span className="font-mono text-[#0b6bcb]">{pct}%</span>
                </div>
                <div className="w-full h-1.5 bg-white rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#0b6bcb] transition-all duration-150"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Search & Filter Bar */}
        <div className="flex items-center gap-1.5 pt-1">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-[#6a87aa] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search media..."
              className="w-full pl-8 pr-2 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-hidden focus:border-[#0b6bcb]"
            />
          </div>
          <div className="flex items-center border border-[#cfe3f7] rounded-lg bg-white p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`p-1 rounded ${viewMode === 'grid' ? 'bg-[#e6f2ff] text-[#0b6bcb]' : 'text-[#6a87aa]'}`}
              title="Grid View"
            >
              <Grid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`p-1 rounded ${viewMode === 'list' ? 'bg-[#e6f2ff] text-[#0b6bcb]' : 'text-[#6a87aa]'}`}
              title="List View"
            >
              <ListIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Filter Chips */}
        <div className="flex items-center gap-1 overflow-x-auto scrollbar-none pb-0.5">
          {(['all', 'image', 'video'] as const).map((kind) => (
            <button
              key={kind}
              type="button"
              onClick={() => setFilterKind(kind)}
              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize transition shrink-0 ${
                filterKind === kind
                  ? 'bg-[#0b6bcb] text-white'
                  : 'bg-[#e6f2ff] text-[#4a6382] hover:bg-[#d5e8ff]'
              }`}
            >
              {kind === 'all' ? 'All Files' : kind + 's'}
            </button>
          ))}
        </div>
      </div>

      {/* Error Message */}
      {errorMsg && (
        <div className="p-2.5 mx-3 mt-2 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span className="text-[11px] leading-tight">{errorMsg}</span>
        </div>
      )}

      {/* Media Asset List / Grid */}
      <div className="flex-1 overflow-y-auto p-3">
        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-2 text-[#4a6382]">
            <Loader2 className="w-5 h-5 animate-spin text-[#0b6bcb]" />
            <span className="text-xs">Loading media assets...</span>
          </div>
        ) : mediaList.length === 0 ? (
          <div className="py-12 text-center text-[#4a6382] space-y-2">
            <ImageIcon className="w-8 h-8 text-[#90c5f9] mx-auto opacity-70" />
            <p className="text-xs font-semibold">No media files found</p>
            <p className="text-[11px] text-[#6a87aa]">
              Upload photos or videos from your computer or phone to use on your canvas.
            </p>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-2 gap-2">
            {mediaList.map((media) => (
              <div
                key={media.id}
                onClick={() => {
                  setActiveMediaDetail(media);
                  if (onSelectMedia) onSelectMedia(media);
                }}
                className={`group relative rounded-xl border bg-white overflow-hidden shadow-2xs hover:shadow-sm hover:border-[#0b6bcb] transition cursor-pointer flex flex-col ${
                  activeMediaDetail?.id === media.id ? 'ring-2 ring-[#0b6bcb] border-[#0b6bcb]' : 'border-[#cfe3f7]'
                }`}
              >
                {/* Thumbnail Preview */}
                <div className="w-full aspect-video bg-[#e6f2ff] relative flex items-center justify-center overflow-hidden">
                  {media.kind === 'image' ? (
                    <img
                      src={media.url || media.blurhash || ''}
                      alt={media.alt_text || media.filename}
                      className="w-full h-full object-cover transition duration-200 group-hover:scale-105"
                      loading="lazy"
                    />
                  ) : media.kind === 'video' ? (
                    <div className="w-full h-full bg-[#0a3d73] flex items-center justify-center relative">
                      {media.poster_url ? (
                        <img src={media.poster_url} alt="poster" className="w-full h-full object-cover" />
                      ) : null}
                      <span className="absolute p-1.5 rounded-full bg-black/60 text-white">
                        <Video className="w-4 h-4" />
                      </span>
                    </div>
                  ) : (
                    <FileText className="w-6 h-6 text-[#0b6bcb]" />
                  )}

                  {/* Usage Counter Badge */}
                  {media.usage_count > 0 && (
                    <span
                      title={`Used on ${media.usage_count} page(s)`}
                      className="absolute bottom-1 right-1 px-1.5 py-0.2 rounded-full bg-[#0a3d73]/85 text-white font-mono text-[9px] font-bold shadow-xs"
                    >
                      {media.usage_count} {media.usage_count === 1 ? 'use' : 'uses'}
                    </span>
                  )}
                </div>

                {/* Caption / Filename */}
                <div className="p-1.5 bg-white">
                  <p className="font-medium text-[#0a3d73] truncate text-[11px]" title={media.filename}>
                    {media.filename}
                  </p>
                  <p className="text-[10px] text-[#6a87aa] flex items-center justify-between">
                    <span>{media.kind}</span>
                    <span>{(media.size_bytes / 1024).toFixed(0)} KB</span>
                  </p>
                </div>

                {/* Quick Insert Overlay Button */}
                {onInsertNode && (
                  <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onInsertNode(media.kind === 'video' ? 'video' : 'image', media);
                      }}
                      className="p-1 rounded-md bg-[#0b6bcb] text-white hover:bg-[#0a3d73] shadow-xs"
                      title="Insert onto canvas"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="divide-y divide-[#cfe3f7] bg-white rounded-xl border border-[#cfe3f7] overflow-hidden">
            {mediaList.map((media) => (
              <div
                key={media.id}
                onClick={() => {
                  setActiveMediaDetail(media);
                  if (onSelectMedia) onSelectMedia(media);
                }}
                className={`flex items-center gap-2.5 p-2 hover:bg-[#f4f9ff] cursor-pointer transition ${
                  activeMediaDetail?.id === media.id ? 'bg-[#e6f2ff]' : ''
                }`}
              >
                <div className="w-10 h-10 rounded-lg bg-[#e6f2ff] overflow-hidden shrink-0 flex items-center justify-center">
                  {media.kind === 'image' ? (
                    <img src={media.url} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <Video className="w-4 h-4 text-[#0b6bcb]" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-[#0a3d73] truncate text-[11px]">{media.filename}</p>
                  <p className="text-[10px] text-[#6a87aa]">
                    {media.width && media.height ? `${media.width}×${media.height} • ` : ''}
                    {(media.size_bytes / 1024).toFixed(0)} KB
                  </p>
                </div>
                {media.usage_count > 0 && (
                  <span className="text-[10px] font-mono text-[#0b6bcb] bg-[#e6f2ff] px-1.5 py-0.5 rounded font-semibold">
                    {media.usage_count} uses
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Selected Media Detail & Alt-Text Editor Footer */}
      {activeMediaDetail && (
        <div className="p-3 border-t border-[#cfe3f7] bg-white space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-bold text-[#0a3d73] text-[11px]">Selected Asset Details</span>
            <button
              type="button"
              onClick={() => setActiveMediaDetail(null)}
              className="text-[#6a87aa] hover:text-[#0a3d73]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div>
            <label className="block text-[10px] font-semibold text-[#4a6382] mb-1">
              Accessibility Alt Text
            </label>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={activeMediaDetail.alt_text || ''}
                onChange={(e) => setActiveMediaDetail({ ...activeMediaDetail, alt_text: e.target.value })}
                onBlur={() => mediaApi.updateMedia(activeMediaDetail.id, { alt_text: activeMediaDetail.alt_text })}
                placeholder="Descriptive alt text for screen readers..."
                className="w-full px-2 py-1 text-xs rounded border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] focus:bg-white focus:border-[#0b6bcb]"
              />
              <button
                type="button"
                onClick={() => handleSuggestAlt(activeMediaDetail.id)}
                disabled={isSuggestingAlt}
                className="px-2 py-1 text-[10px] rounded bg-[#e6f2ff] text-[#0b6bcb] font-semibold hover:bg-[#d5e8ff] flex items-center gap-1 shrink-0 cursor-pointer"
                title="Suggest Alt Text with Gemini"
              >
                <Sparkles className="w-3 h-3 text-amber-500" />
                <span>Suggest</span>
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => handleDelete(activeMediaDetail)}
              className="text-red-600 hover:text-red-700 text-[11px] font-medium flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>Delete Asset</span>
            </button>

            {onInsertNode && (
              <button
                type="button"
                onClick={() => onInsertNode(activeMediaDetail.kind === 'video' ? 'video' : 'image', activeMediaDetail)}
                className="px-3 py-1 rounded-md bg-[#0b6bcb] text-white font-semibold text-[11px] hover:bg-[#0a3d73] cursor-pointer"
              >
                Insert on Canvas
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
