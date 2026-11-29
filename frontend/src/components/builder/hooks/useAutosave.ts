import { useState, useEffect, useRef } from 'react';
import type { PageJSONTree, PageMeta } from '../../../types/builder';

interface AutosaveOptions {
  pageId: string | null;
  tree: PageJSONTree;
  title: string;
  slug: string;
  seoMeta: PageMeta;
  enabled?: boolean;
  debounceMs?: number;
  onSave: (payload: { title: string; slug: string; json_tree: PageJSONTree; seo_meta: PageMeta }) => Promise<void>;
}

export type SaveStatus = 'saved' | 'saving' | 'unsaved' | 'error';

export function useAutosave({
  pageId,
  tree,
  title,
  slug,
  seoMeta,
  enabled = true,
  debounceMs = 2500,
  onSave,
}: AutosaveOptions) {
  const [status, setStatus] = useState<SaveStatus>('saved');
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(new Date());
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isInitialMount = useRef(true);

  // Avoid firing on initial load
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }

    if (!enabled || !pageId) return;

    setStatus('unsaved');

    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    timerRef.current = setTimeout(async () => {
      try {
        setStatus('saving');
        await onSave({ title, slug, json_tree: tree, seo_meta: seoMeta });
        setStatus('saved');
        setLastSavedAt(new Date());
      } catch (err) {
        console.error('Autosave error:', err);
        setStatus('error');
      }
    }, debounceMs);

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, [tree, title, slug, seoMeta, enabled, pageId, debounceMs, onSave]);

  const triggerSaveNow = async () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    try {
      setStatus('saving');
      await onSave({ title, slug, json_tree: tree, seo_meta: seoMeta });
      setStatus('saved');
      setLastSavedAt(new Date());
    } catch (err) {
      console.error('Manual save error:', err);
      setStatus('error');
      throw err;
    }
  };

  return {
    status,
    lastSavedAt,
    triggerSaveNow,
  };
}
