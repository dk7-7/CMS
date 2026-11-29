import { api } from './api';
import type { MediaItem } from '../types/media';

export const mediaApi = {
  listMedia: async (params?: { kind?: string; folder?: string; q?: string }): Promise<MediaItem[]> => {
    const res = await api.get<MediaItem[]>('/media', { params });
    return res.data;
  },

  uploadMedia: async (
    file: File,
    options?: {
      folder?: string;
      tags?: string[];
      onProgress?: (percent: number) => void;
    }
  ): Promise<MediaItem> => {
    const formData = new FormData();
    formData.append('file', file);
    if (options?.folder) formData.append('folder', options.folder);
    if (options?.tags && options.tags.length > 0) formData.append('tags', options.tags.join(','));

    const res = await api.post<MediaItem>('/media/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (progressEvent) => {
        if (progressEvent.total && options?.onProgress) {
          const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          options.onProgress(percent);
        }
      },
    });
    return res.data;
  },

  updateMedia: async (
    mediaId: string,
    payload: { alt_text?: string; filename?: string; folder?: string; tags?: string[] }
  ): Promise<MediaItem> => {
    const res = await api.put<MediaItem>(`/media/${mediaId}`, payload);
    return res.data;
  },

  deleteMedia: async (mediaId: string, force: boolean = false): Promise<{ deleted: boolean }> => {
    const res = await api.delete(`/media/${mediaId}`, { params: { force } });
    return res.data;
  },

  suggestAltText: async (mediaId: string): Promise<string> => {
    const res = await api.post<{ suggested_alt_text: string }>(`/media/${mediaId}/suggest-alt`);
    return res.data.suggested_alt_text;
  },
};
