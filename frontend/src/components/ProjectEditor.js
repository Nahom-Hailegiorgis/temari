import React, { useState, useEffect, useCallback, useRef } from 'react';
import FileTree from './FileTree';
import EditorArea from './EditorArea';
import AIPanel from './AIPanel';
import PreviewPanel from './PreviewPanel';
import SavesHistory from './SavesHistory';

export default function ProjectEditor({ projectId, onBack, skillLevel }) {
  const [project, setProject]     = useState(null);
  const [files, setFiles]         = useState([]);
  const [activeFile, setActiveFile] = useState(null);
  const [openTabs, setOpenTabs]   = useState([]);
  const [showHidden, setShowHidden] = useState(false);
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [savesOpen, setSavesOpen] = useState(false);
  const [notification, setNotification] = useState('');
  // Incremented every save/AI-accept — tells PreviewPanel to reload the iframe
  const [previewRefreshTrigger, setPreviewRefreshTrigger] = useState(0);
  const editorRef = useRef(null);

  // ── Preview window state ─────────────────────────────────────────────────────
  // mode: 'hidden' | 'float' | 'bottom' | 'right'
  const [previewMode, setPreviewMode] = useState('hidden');
  // Floating window position & size
  const [floatPos, setFloatPos]   = useState({ x: 80, y: 80 });
  const [floatSize, setFloatSize] = useState({ w: 520, h: 420 });
  const dragRef  = useRef(null);   // tracks drag state
  const resizeRef = useRef(null);  // tracks resize state

  useEffect(() => {
    fetch(`/api/projects/${projectId}`).then(r => r.json()).then(p => setProject(p));
    refreshTree();
  }, [projectId]);

  function refreshTree() {
    const q = showHidden ? '?showHidden=true' : '';
    fetch(`/api/files/${projectId}${q}`).then(r => r.json()).then(d => setFiles(d.tree || []));
  }
  useEffect(() => { refreshTree(); }, [showHidden, projectId]);

  // ── File management ──────────────────────────────────────────────────────────
  async function handleFileClick(filePath) {
    const existing = openTabs.find(t => t.path === filePath);
    if (existing) { setActiveFile(existing); return; }
    const res  = await fetch(`/api/files/${projectId}/read?path=${encodeURIComponent(filePath)}`);
    const data = await res.json();
    const tab  = { path: filePath, content: data.content || '', dirty: false };
    setOpenTabs(prev => [...prev, tab]);
    setActiveFile(tab);
  }

  function handleCloseTab(filePath) {
    setOpenTabs(prev => {
      const next = prev.filter(t => t.path !== filePath);
      if (activeFile?.path === filePath) setActiveFile(next.length ? next[next.length - 1] : null);
      return next;
    });
  }

  function handleCodeChange(newContent) {
    setOpenTabs(prev => prev.map(t => t.path === activeFile?.path ? { ...t, content: newContent, dirty: true } : t));
    setActiveFile(prev => prev ? { ...prev, content: newContent, dirty: true } : prev);
  }

  const handleSave = useCallback(async () => {
    if (!activeFile) return;
    await fetch(`/api/files/${projectId}/write`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: activeFile.path, content: activeFile.content })
    });
    setOpenTabs(prev => prev.map(t => t.path === activeFile.path ? { ...t, dirty: false } : t));
    setActiveFile(prev => prev ? { ...prev, dirty: false } : prev);
    setPreviewRefreshTrigger(n => n + 1);   // auto-reload preview
    showNotif('✅ Saved');
  }, [activeFile, projectId]);

  async function createMajorSave(label = 'AI Accept', triggeredBy = 'ai_accept') {
    const allFiles = openTabs.map(t => ({ path: t.path, content: t.content }));
    await fetch(`/api/saves/${projectId}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ label, triggeredBy, files: allFiles })
    });
    await fetch('/api/ai/reset-cycles', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId })
    });
    showNotif(`💾 Major save: ${label}`);
  }

  function showNotif(msg) { setNotification(msg); setTimeout(() => setNotification(''), 2500); }

  useEffect(() => {
    const onKey = e => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); handleSave(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleSave]);

  async function handleAIAccept(suggestion) {
    if (!activeFile) return;
    const newContent   = suggestion.code;
    const targetPath   = suggestion._targetFile || activeFile.path;
    const isActiveFile = targetPath === activeFile.path;

    if (isActiveFile) {
      // Update the editor view
      handleCodeChange(newContent);
      setOpenTabs(prev => prev.map(t => t.path === targetPath ? { ...t, content: newContent, dirty: false } : t));
      setActiveFile(prev => prev ? { ...prev, content: newContent, dirty: false } : prev);
    } else {
      // AI patched a different file — refresh the tree so it shows any new files
      refreshTree();
      showNotif(`✅ Updated ${targetPath.split('/').pop()}`);
    }

    setPreviewRefreshTrigger(n => n + 1);

    // apply-patch already saved the file on the server, so skip re-saving
    if (!suggestion._alreadySaved) {
      await fetch(`/api/files/${projectId}/write`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: targetPath, content: newContent })
      });
    }

    await createMajorSave('AI suggestion accepted', 'ai_accept');
  }

  async function handleCreateItem(itemPath, type) {
    const res  = await fetch(`/api/files/${projectId}/create`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: itemPath, type })
    });
    const data = await res.json();
    if (!res.ok) { showNotif(`❌ ${data.error}`); return; }
    refreshTree();
    if (type === 'file') handleFileClick(itemPath);
  }

  async function handleDeleteItem(itemPath) {
    const res = await fetch(`/api/files/${projectId}/delete`, {
      method: 'DELETE', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: itemPath })
    });
    const data = await res.json();
    if (!res.ok) { showNotif(`❌ ${data.error}`); return; }
    // Close the tab if it was open
    handleCloseTab(itemPath);
    refreshTree();
    showNotif(`🗑️ Deleted ${itemPath.split('/').pop()}`);
  }

  // ── Drag logic for floating preview window ───────────────────────────────────
  function onDragStart(e) {
    e.preventDefault();
    const startX = e.clientX - floatPos.x;
    const startY = e.clientY - floatPos.y;
    function onMove(ev) { setFloatPos({ x: ev.clientX - startX, y: ev.clientY - startY }); }
    function onUp() { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); }
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }

  // ── Resize logic (bottom-right handle) ──────────────────────────────────────
  function onResizeStart(e) {
    e.preventDefault();
    const startX = e.clientX, startY = e.clientY;
    const startW = floatSize.w, startH = floatSize.h;
    function onMove(ev) {
      setFloatSize({
        w: Math.max(320, startW + ev.clientX - startX),
        h: Math.max(240, startH + ev.clientY - startY)
      });
    }
    function onUp() { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); }
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }

  if (!project) return <div style={{ padding: 40, color: 'var(--text-muted)' }}>Loading…</div>;

  const s = {
    root:      { display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' },
    topBar:    {
      display: 'flex', alignItems: 'center', gap: 12, padding: '0 16px', height: 48,
      background: 'var(--bg-surface)', borderBottom: '1px solid var(--border)', flexShrink: 0, zIndex: 10,
    },
    backBtn:   { background: 'none', color: 'var(--text-secondary)', fontSize: 18, padding: '4px 8px' },
    projName:  { fontWeight: 700, color: 'var(--text-primary)', fontSize: 15 },
    langBadge: {
      background: project.language === 'javascript' ? 'rgba(255,152,0,.15)' : 'rgba(76,175,80,.15)',
      color: project.language === 'javascript' ? 'var(--temari-orange)' : 'var(--temari-green)',
      fontWeight: 700, fontSize: 11, padding: '2px 8px', borderRadius: 10,
    },
    topBtns:   { marginLeft: 'auto', display: 'flex', gap: 6, alignItems: 'center' },
    iconBtn:   (active) => ({
      background: active ? 'var(--bg-active)' : 'var(--bg-elevated)',
      border: `1px solid ${active ? 'var(--temari-green)' : 'var(--border)'}`,
      color: active ? 'var(--temari-green)' : 'var(--text-secondary)',
      padding: '5px 11px', borderRadius: 'var(--radius-sm)', fontSize: 12, fontWeight: 700, cursor: 'pointer',
    }),
    main:      { flex: 1, display: 'flex', overflow: 'hidden', position: 'relative' },
    sidebar:   {
      width: 220, flexShrink: 0,
      background: 'var(--bg-panel)', borderRight: '1px solid var(--border)',
      display: 'flex', flexDirection: 'column', overflow: 'hidden',
    },
    center:    { flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0 },
    rightPanel: {
      width: aiPanelOpen ? 380 : 0, flexShrink: 0, overflow: 'hidden',
      borderLeft: aiPanelOpen ? '1px solid var(--border)' : 'none',
      transition: 'width 250ms ease', background: 'var(--bg-panel)',
    },
    notif: {
      position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)',
      background: 'var(--bg-elevated)', border: '1px solid var(--border)',
      borderRadius: 'var(--radius-md)', padding: '8px 20px', fontSize: 13,
      zIndex: 9999, animation: 'fadeIn .2s ease', pointerEvents: 'none',
    },
  };

  // ── Preview panel layout helpers ─────────────────────────────────────────────
  const previewIsBottom = previewMode === 'bottom';
  const previewIsRight  = previewMode === 'right';
  const previewIsFloat  = previewMode === 'float';

  return (
    <div style={s.root}>
      {/* ── Top bar ── */}
      <div style={s.topBar}>
        <button style={s.backBtn} onClick={onBack}>←</button>
        <span style={s.projName}>{project.name}</span>
        <span style={s.langBadge}>{project.language}</span>
        {activeFile && (
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {activeFile.path}{activeFile.dirty ? ' •' : ''}
          </span>
        )}
        <div style={s.topBtns}>
          <button style={s.iconBtn(false)} onClick={handleSave} title="Save (Ctrl+S)">💾 Save</button>
          <button style={s.iconBtn(savesOpen)} onClick={() => setSavesOpen(v => !v)}>📚 History</button>

          {/* Preview mode picker */}
          <div style={{ display: 'flex', gap: 2 }}>
            <button
              style={{ ...s.iconBtn(previewMode !== 'hidden'), borderRadius: '4px 0 0 4px' }}
              title="Floating preview window"
              onClick={() => setPreviewMode(previewMode === 'float' ? 'hidden' : 'float')}
            >▶ Float</button>
            <button
              style={{ ...s.iconBtn(previewIsBottom), borderRadius: 0, borderLeft: 'none' }}
              title="Preview at bottom"
              onClick={() => setPreviewMode(previewMode === 'bottom' ? 'hidden' : 'bottom')}
            >⬇</button>
            <button
              style={{ ...s.iconBtn(previewIsRight), borderRadius: '0 4px 4px 0', borderLeft: 'none' }}
              title="Preview on right"
              onClick={() => setPreviewMode(previewMode === 'right' ? 'hidden' : 'right')}
            >⮕</button>
          </div>

          <button style={s.iconBtn(aiPanelOpen)} onClick={() => setAiPanelOpen(v => !v)}>🤖 AI</button>
        </div>
      </div>

      {/* ── Main area ── */}
      <div style={s.main}>
        {/* Sidebar */}
        <div style={s.sidebar}>
          <FileTree
            files={files} activeFilePath={activeFile?.path}
            onFileClick={handleFileClick} onCreateItem={handleCreateItem}
            onDeleteItem={handleDeleteItem}
            showHidden={showHidden} onToggleHidden={() => setShowHidden(h => !h)}
            projectLanguage={project.language}
          />
        </div>

        {/* Center column — editor + optional docked preview */}
        <div style={{ ...s.center, flexDirection: previewIsRight ? 'row' : 'column' }}>
          {/* Editor + bottom preview wrapper */}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0 }}>
            {/* Tabs */}
            <div style={{ display: 'flex', background: 'var(--bg-surface)', borderBottom: '1px solid var(--border)', overflowX: 'auto', flexShrink: 0 }}>
              {openTabs.map(tab => (
                <div key={tab.path} onClick={() => setActiveFile(tab)} style={{
                  display: 'flex', alignItems: 'center', gap: 6,
                  padding: '6px 14px', cursor: 'pointer', whiteSpace: 'nowrap',
                  borderRight: '1px solid var(--border)',
                  background: activeFile?.path === tab.path ? 'var(--bg-panel)' : 'transparent',
                  borderBottom: activeFile?.path === tab.path ? '2px solid var(--temari-green)' : '2px solid transparent',
                  fontSize: 12, color: activeFile?.path === tab.path ? 'var(--text-primary)' : 'var(--text-secondary)',
                }}>
                  <span>{tab.path.split('/').pop()}{tab.dirty ? ' •' : ''}</span>
                  <button onClick={e => { e.stopPropagation(); handleCloseTab(tab.path); }}
                    style={{ background: 'none', color: 'var(--text-muted)', fontSize: 12, padding: '0 2px' }}>✕</button>
                </div>
              ))}
              {openTabs.length === 0 && (
                <div style={{ padding: '6px 14px', fontSize: 12, color: 'var(--text-muted)' }}>Click a file to open it</div>
              )}
            </div>

            {/* Editor */}
            <div style={{ flex: previewIsBottom ? '0 0 55%' : '1 1 auto', overflow: 'hidden', minHeight: 0 }}>
              <EditorArea ref={editorRef} file={activeFile} language={project.language} onChange={handleCodeChange} onSave={handleSave} />
            </div>

            {/* Docked bottom preview */}
            {previewIsBottom && (
              <div style={{ flex: '0 0 45%', borderTop: '1px solid var(--border)', overflow: 'hidden' }}>
                <PreviewPanel project={project} activeFile={activeFile} refreshTrigger={previewRefreshTrigger} />
              </div>
            )}
          </div>

          {/* Docked right preview */}
          {previewIsRight && (
            <div style={{ width: 440, flexShrink: 0, borderLeft: '1px solid var(--border)', overflow: 'hidden' }}>
              <PreviewPanel project={project} activeFile={activeFile} refreshTrigger={previewRefreshTrigger} />
            </div>
          )}
        </div>

        {/* Right AI panel */}
        <div style={s.rightPanel}>
          {aiPanelOpen && (
            <AIPanel project={project} activeFile={activeFile} skillLevel={skillLevel}
              onAccept={handleAIAccept} onClose={() => setAiPanelOpen(false)} />
          )}
        </div>

        {/* ── FLOATING preview window ── */}
        {previewIsFloat && (
          <div style={{
            position: 'absolute',
            left: floatPos.x, top: floatPos.y,
            width: floatSize.w, height: floatSize.h,
            background: 'var(--bg-surface)',
            border: '2px solid var(--temari-green)',
            borderRadius: 'var(--radius-lg)',
            boxShadow: '0 8px 32px rgba(0,0,0,0.6)',
            display: 'flex', flexDirection: 'column',
            zIndex: 500, overflow: 'hidden',
          }}>
            {/* Drag handle / title bar */}
            <div
              onMouseDown={onDragStart}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '6px 12px', background: 'var(--bg-elevated)',
                borderBottom: '1px solid var(--border)',
                cursor: 'grab', flexShrink: 0, userSelect: 'none',
              }}
            >
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--temari-green)' }}>
                ▶ Preview — drag to move
              </span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  onClick={() => setPreviewMode('bottom')}
                  style={{ background: 'none', color: 'var(--text-muted)', fontSize: 14, padding: '1px 5px' }}
                  title="Dock to bottom">⬇</button>
                <button
                  onClick={() => setPreviewMode('right')}
                  style={{ background: 'none', color: 'var(--text-muted)', fontSize: 14, padding: '1px 5px' }}
                  title="Dock to right">⮕</button>
                <button
                  onClick={() => setPreviewMode('hidden')}
                  style={{ background: 'none', color: 'var(--text-muted)', fontSize: 14, padding: '1px 5px' }}
                  title="Close">✕</button>
              </div>
            </div>

            {/* Preview content */}
            <div style={{ flex: 1, overflow: 'hidden' }}>
              <PreviewPanel project={project} activeFile={activeFile} refreshTrigger={previewRefreshTrigger} />
            </div>

            {/* Resize handle — bottom-right corner */}
            <div
              onMouseDown={onResizeStart}
              style={{
                position: 'absolute', bottom: 0, right: 0,
                width: 18, height: 18, cursor: 'nwse-resize',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: 'var(--temari-green)', fontSize: 14, userSelect: 'none',
              }}
              title="Drag to resize"
            >⤡</div>
          </div>
        )}

        {/* Saves history */}
        {savesOpen && (
          <SavesHistory projectId={projectId} onClose={() => setSavesOpen(false)}
            onRollback={async (saveId) => {
              await fetch(`/api/saves/${projectId}/${saveId}/rollback`, { method: 'POST' });
              setSavesOpen(false); refreshTree(); setOpenTabs([]); setActiveFile(null);
              showNotif('↩️ Rolled back!');
            }} />
        )}
      </div>

      {notification && <div style={s.notif}>{notification}</div>}
    </div>
  );
}
