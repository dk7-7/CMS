with open('frontend/src/components/builder/topbar/BuilderTopBar.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

old_block = """        {/* Publish Site (Atomic Release Snapshot) */}
        {currentSite && onOpenPublishSite && (
          <button
            onClick={onOpenPublishSite}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0a3d73] hover:bg-[#082e57] text-white text-xs font-semibold shadow-xs transition cursor-pointer"
            title="Publish all staged pages of this website atomically"
          >
            <UploadCloud className="w-3.5 h-3.5" />
            <span>Publish Site</span>
          </button>
        )}

        {/* Publish Page Live */}
        <button
          onClick={onPublish}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0b6bcb] hover:bg-[#0a3d73] text-white text-xs font-semibold shadow-xs transition cursor-pointer"
          title="Publish current page only"
        >
          <UploadCloud className="w-3.5 h-3.5" />
          <span>{currentSite ? 'Publish Page' : 'Publish'}</span>
        </button>"""

new_block = """        {/* Unified Publish Button */}
        <button
          onClick={onPublish}
          className="flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-[#0b6bcb] hover:bg-[#0a3d73] text-white text-xs font-semibold shadow-xs transition cursor-pointer select-none"
          title="Publish live"
        >
          <UploadCloud className="w-3.5 h-3.5" />
          <span>Publish</span>
        </button>"""

content_norm = content.replace('\r\n', '\n')
old_norm = old_block.replace('\r\n', '\n')
if old_norm in content_norm:
    content_updated = content_norm.replace(old_norm, new_block)
    with open('frontend/src/components/builder/topbar/BuilderTopBar.tsx', 'w', encoding='utf-8', newline='\n') as f:
        f.write(content_updated)
    print('SUCCESS')
else:
    print('BLOCK NOT FOUND')
