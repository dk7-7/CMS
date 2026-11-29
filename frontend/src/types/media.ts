export interface MediaVariant {
  width: number;
  height: number;
  format: string;
  url: string;
  size_bytes: number;
}

export interface MediaItem {
  id: string;
  owner_id?: string;
  filename: string;
  file_path: string;
  kind: 'image' | 'video' | 'document';
  mime: string;
  size_bytes: number;
  width?: number;
  height?: number;
  duration_s?: number;
  poster_url?: string;
  blurhash?: string;
  alt_text?: string;
  status: 'uploading' | 'processing' | 'ready' | 'failed';
  failure_reason?: string;
  variants?: MediaVariant[];
  folder?: string;
  tags?: string[];
  usage_count: number;
  url: string;
  created_at?: string;
  updated_at?: string;
}

export interface MediaUploadProgress {
  fileId: string;
  filename: string;
  progress: number;
  status: 'uploading' | 'processing' | 'ready' | 'failed';
  error?: string;
}
