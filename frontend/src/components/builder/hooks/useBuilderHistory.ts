import { useState, useCallback, useRef } from 'react';
import type { PageJSONTree } from '../../../types/builder';

export function useBuilderHistory(initialTree: PageJSONTree, maxHistory = 50) {
  const [history, setHistory] = useState<PageJSONTree[]>([initialTree]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const isInternalChange = useRef(false);

  const canUndo = currentIndex > 0;
  const canRedo = currentIndex < history.length - 1;

  const pushState = useCallback((newTree: PageJSONTree) => {
    if (isInternalChange.current) return;
    setHistory((prev) => {
      const upToCurrent = prev.slice(0, currentIndex + 1);
      const updated = [...upToCurrent, newTree];
      if (updated.length > maxHistory) {
        return updated.slice(updated.length - maxHistory);
      }
      return updated;
    });
    setCurrentIndex((prev) => Math.min(prev + 1, maxHistory - 1));
  }, [currentIndex, maxHistory]);

  const undo = useCallback((): PageJSONTree | null => {
    if (!canUndo) return null;
    isInternalChange.current = true;
    const targetIndex = currentIndex - 1;
    setCurrentIndex(targetIndex);
    const targetState = history[targetIndex];
    setTimeout(() => { isInternalChange.current = false; }, 50);
    return targetState;
  }, [canUndo, currentIndex, history]);

  const redo = useCallback((): PageJSONTree | null => {
    if (!canRedo) return null;
    isInternalChange.current = true;
    const targetIndex = currentIndex + 1;
    setCurrentIndex(targetIndex);
    const targetState = history[targetIndex];
    setTimeout(() => { isInternalChange.current = false; }, 50);
    return targetState;
  }, [canRedo, currentIndex, history]);

  const resetHistory = useCallback((tree: PageJSONTree) => {
    setHistory([tree]);
    setCurrentIndex(0);
  }, []);

  return {
    currentTree: history[currentIndex] || initialTree,
    pushState,
    undo,
    redo,
    canUndo,
    canRedo,
    resetHistory,
  };
}
