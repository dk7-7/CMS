import React from 'react';
import type { ComponentNode } from '../../../types/builder';
import { Database } from 'lucide-react';

interface CmsInspectorProps {
  selectedNode: ComponentNode;
  onUpdateNodeProps: (nodeId: string, props: Record<string, any>) => void;
}

const COMMON_BINDING_SUGGESTIONS = [
  'post.title',
  'post.excerpt',
  'post.slug',
  'post.published_at',
  'post.hero_image',
  'product.name',
  'product.price',
];

export const CmsInspector: React.FC<CmsInspectorProps> = ({
  selectedNode,
  onUpdateNodeProps,
}) => {
  const currentBinding = selectedNode.bindings?.content || selectedNode.bindings?.text || '';

  const handleBindingChange = (path: string) => {
    const trimmed = path.trim();
    const propKey = selectedNode.props.text !== undefined ? 'text' : 'content';
    const newBindings = { ...(selectedNode.bindings || {}) };
    if (trimmed) {
      newBindings[propKey] = trimmed;
    } else {
      delete newBindings[propKey];
    }
    onUpdateNodeProps(selectedNode.id, { bindings: newBindings });
  };

  return (
    <div className="space-y-4">
      <div className="p-3 rounded-lg bg-[#e6f2ff] border border-[#cfe3f7] text-xs text-[#0a3d73]">
        <div className="font-semibold flex items-center gap-1.5 mb-1">
          <Database className="w-3.5 h-3.5 text-[#0b6bcb]" />
          <span>Collection Binding</span>
        </div>
        <p className="text-[11px] text-[#4a6382] leading-relaxed">
          Bind this element to dynamic dataset fields. At render time, the value will be resolved from the current data context.
        </p>
      </div>

      <div>
        <label className="block text-xs font-medium text-[#0a3d73] mb-1">Dynamic Field Expression</label>
        <input
          type="text"
          value={currentBinding}
          onChange={(e) => handleBindingChange(e.target.value)}
          className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-none focus:border-[#0b6bcb] font-mono"
          placeholder="post.title, product.price"
        />
      </div>

      <div>
        <label className="block text-[11px] font-medium text-[#4a6382] mb-1.5">Common Field Suggestions</label>
        <div className="flex flex-wrap gap-1.5">
          {COMMON_BINDING_SUGGESTIONS.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => handleBindingChange(suggestion)}
              className="px-2 py-0.5 rounded text-[10px] font-mono border border-[#cfe3f7] bg-[#f4f9ff] hover:bg-[#e6f2ff] hover:border-[#0b6bcb] text-[#0a3d73] transition cursor-pointer"
            >
              {suggestion}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
