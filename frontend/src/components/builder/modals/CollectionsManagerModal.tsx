import React, { useState, useEffect } from 'react';
import { X, Database, Plus, Trash2, Layers, Table } from 'lucide-react';
import { api } from '../../../lib/api';

interface CollectionField {
  name: string;
  key: string;
  type: string;
  required?: boolean;
}

interface Collection {
  id: string;
  name: string;
  slug: string;
  description?: string;
  fields: CollectionField[];
  items_count: number;
}

interface CollectionItem {
  id: string;
  collection_slug: string;
  data: Record<string, any>;
  status: string;
}

interface CollectionsManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CollectionsManagerModal: React.FC<CollectionsManagerModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [collections, setCollections] = useState<Collection[]>([]);
  const [selectedCol, setSelectedCol] = useState<Collection | null>(null);
  const [items, setItems] = useState<CollectionItem[]>([]);

  // New Collection Form
  const [isCreatingCol, setIsCreatingCol] = useState(false);
  const [newColName, setNewColName] = useState('');
  const [newColSlug, setNewColSlug] = useState('');

  // New Item Form
  const [isCreatingItem, setIsCreatingItem] = useState(false);
  const [itemFormData, setItemFormData] = useState<Record<string, any>>({});

  const fetchCollections = async () => {
    try {
      const res = await api.get('/collections');
      const data = res.data;
      setCollections(data);
      if (data.length > 0 && !selectedCol) {
        setSelectedCol(data[0]);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchItems = async (slug: string) => {
    try {
      const res = await api.get(`/collections/${slug}/items`);
      setItems(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchCollections();
    }
  }, [isOpen]);

  useEffect(() => {
    if (selectedCol) {
      fetchItems(selectedCol.slug);
    }
  }, [selectedCol]);

  if (!isOpen) return null;

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newColName.trim()) return;
    const slug = newColSlug.trim() || newColName.toLowerCase().replace(/\s+/g, '-');
    try {
      const res = await api.post('/collections', {
        name: newColName,
        slug,
        fields: [
          { name: 'Title', key: 'title', type: 'text', required: true },
          { name: 'Subtitle', key: 'subtitle', type: 'text', required: false },
          { name: 'Image', key: 'image', type: 'image', required: false },
        ],
      });
      const created = res.data;
      setCollections((prev) => [...prev, created]);
      setSelectedCol(created);
      setIsCreatingCol(false);
      setNewColName('');
      setNewColSlug('');
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCol) return;
    try {
      const res = await api.post(`/collections/${selectedCol.slug}/items`, {
        data: itemFormData,
        status: 'published',
      });
      const created = res.data;
      setItems((prev) => [...prev, created]);
      setIsCreatingItem(false);
      setItemFormData({});
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteItem = async (itemId: string) => {
    if (!selectedCol) return;
    try {
      await api.delete(`/collections/${selectedCol.slug}/items/${itemId}`);
      setItems((prev) => prev.filter((i) => i.id !== itemId));
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="bg-[#ffffff] rounded-xl border border-[#cfe3f7] shadow-2xl w-full max-w-4xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#cfe3f7] bg-[#f4f9ff]">
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-[#0b6bcb]" />
            <div>
              <h3 className="font-serif text-base font-semibold text-[#0a3d73]">CMS Collections & Dynamic Data</h3>
              <p className="text-xs text-[#4a6382]">Manage structured datasets and bind collection fields into visual pages</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-[#4a6382] hover:text-[#0a3d73] hover:bg-[#e6f2ff] transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Layout */}
        <div className="p-5 flex-1 grid grid-cols-1 md:grid-cols-3 gap-5 overflow-hidden">
          {/* Left: Collections List */}
          <div className="border border-[#cfe3f7] rounded-lg p-3 flex flex-col justify-between overflow-hidden">
            <div className="space-y-2 overflow-y-auto max-h-[360px]">
              <div className="flex items-center justify-between pb-2 border-b border-[#cfe3f7]">
                <span className="text-xs font-semibold text-[#0a3d73] uppercase tracking-wider flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#0b6bcb]" /> Collections
                </span>
                <button
                  onClick={() => setIsCreatingCol(!isCreatingCol)}
                  className="p-1 rounded bg-[#e6f2ff] hover:bg-[#cfe3f7] text-[#0b6bcb] text-[11px] font-medium flex items-center gap-1 transition"
                >
                  <Plus className="w-3 h-3" /> New
                </button>
              </div>

              {isCreatingCol && (
                <form onSubmit={handleCreateCollection} className="p-2.5 rounded-lg bg-[#f4f9ff] border border-[#cfe3f7] space-y-2 text-xs">
                  <input
                    type="text"
                    placeholder="Collection name (e.g. Products)"
                    value={newColName}
                    onChange={(e) => setNewColName(e.target.value)}
                    required
                    className="w-full px-2.5 py-1 text-xs rounded border border-[#cfe3f7] bg-white text-[#0a3d73]"
                  />
                  <div className="flex justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => setIsCreatingCol(false)}
                      className="px-2 py-0.5 text-[11px] text-[#4a6382]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-2.5 py-0.5 text-[11px] bg-[#0b6bcb] text-white rounded font-medium"
                    >
                      Save
                    </button>
                  </div>
                </form>
              )}

              {collections.map((col) => {
                const isSelected = selectedCol?.id === col.id;
                return (
                  <button
                    key={col.id}
                    onClick={() => {
                      setSelectedCol(col);
                      setIsCreatingItem(false);
                    }}
                    className={`w-full text-left p-2.5 rounded-lg border text-xs transition cursor-pointer flex items-center justify-between ${
                      isSelected
                        ? 'border-[#0b6bcb] bg-[#e6f2ff] text-[#0a3d73] font-semibold'
                        : 'border-transparent hover:bg-[#f4f9ff] text-[#4a6382]'
                    }`}
                  >
                    <span>{col.name}</span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] bg-[#cfe3f7]/50 font-mono text-[#0a3d73]">
                      {col.items_count ?? 0}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="pt-2 text-[10px] text-[#4a6382] border-t border-[#cfe3f7]">
              Reference fields in text elements using: <code>{`{{collection.field}}`}</code>
            </div>
          </div>

          {/* Right: Items Table */}
          <div className="md:col-span-2 border border-[#cfe3f7] rounded-lg p-3 flex flex-col justify-between overflow-hidden">
            {selectedCol ? (
              <div className="space-y-3 overflow-hidden flex-1 flex flex-col">
                <div className="flex items-center justify-between pb-2 border-b border-[#cfe3f7]">
                  <div>
                    <h4 className="text-xs font-semibold text-[#0a3d73] flex items-center gap-1.5">
                      <Table className="w-3.5 h-3.5 text-[#0b6bcb]" />
                      <span>{selectedCol.name} Records</span>
                    </h4>
                    <p className="text-[10px] text-[#4a6382] font-mono">slug: {selectedCol.slug}</p>
                  </div>
                  <button
                    onClick={() => setIsCreatingItem(!isCreatingItem)}
                    className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#0b6bcb] hover:bg-[#0a3d73] text-white text-xs font-medium transition"
                  >
                    <Plus className="w-3 h-3" /> Add Item
                  </button>
                </div>

                {isCreatingItem && (
                  <form onSubmit={handleCreateItem} className="p-3 rounded-lg bg-[#f4f9ff] border border-[#cfe3f7] space-y-2 text-xs">
                    <h5 className="font-semibold text-[#0a3d73] text-[11px]">New {selectedCol.name} Record</h5>
                    <div className="grid grid-cols-2 gap-2">
                      {selectedCol.fields.map((f) => (
                        <div key={f.key}>
                          <label className="block text-[10px] font-semibold text-[#4a6382] mb-0.5">{f.name}</label>
                          <input
                            type="text"
                            placeholder={f.key}
                            value={itemFormData[f.key] || ''}
                            onChange={(e) => setItemFormData({ ...itemFormData, [f.key]: e.target.value })}
                            className="w-full px-2 py-1 text-xs rounded border border-[#cfe3f7] bg-white text-[#0a3d73]"
                          />
                        </div>
                      ))}
                    </div>
                    <div className="flex justify-end gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => setIsCreatingItem(false)}
                        className="px-2.5 py-1 text-xs text-[#4a6382]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-3 py-1 text-xs bg-[#0b6bcb] text-white rounded font-medium"
                      >
                        Save Item
                      </button>
                    </div>
                  </form>
                )}

                {/* Items List */}
                <div className="overflow-y-auto flex-1 space-y-2 pr-1">
                  {items.length === 0 ? (
                    <div className="p-8 text-center text-xs text-[#4a6382]">
                      No records in this collection yet. Click "+ Add Item" to populate rows.
                    </div>
                  ) : (
                    items.map((item) => (
                      <div
                        key={item.id}
                        className="p-2.5 rounded-lg border border-[#cfe3f7] bg-white hover:bg-[#f4f9ff]/50 transition flex items-center justify-between text-xs"
                      >
                        <div className="space-y-0.5 truncate pr-2">
                          <div className="font-semibold text-[#0a3d73] truncate">
                            {item.data.title || item.data.name || item.id}
                          </div>
                          <div className="text-[10px] text-[#4a6382] truncate">
                            {Object.entries(item.data)
                              .filter(([k]) => k !== 'title' && k !== 'name')
                              .map(([k, v]) => `${k}: ${v}`)
                              .join(' · ')}
                          </div>
                        </div>
                        <button
                          onClick={() => handleDeleteItem(item.id)}
                          className="p-1 rounded text-red-500 hover:bg-red-50 transition"
                          title="Delete item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center h-full text-xs text-[#4a6382]">
                Select or create a collection on the left
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-5 py-3 border-t border-[#cfe3f7] bg-[#f4f9ff]">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-[#0b6bcb] hover:bg-[#0a3d73] text-xs font-medium text-white transition"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
