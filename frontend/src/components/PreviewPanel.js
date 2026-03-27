import React, { useState, useEffect } from 'react';

// refreshTrigger: a number that increments from the parent whenever
// the file is saved — causes the iframe to reload automatically.
export default function PreviewPanel({ project, activeFile, refreshTrigger }) {
  const [manualKey, setManualKey]   = useState(0);
  const [iframeError, setIframeError] = useState(false);

  const isJS = project.language === 'javascript';

  // Combine external save trigger + manual refresh button into one key.
  // Any time either changes the iframe reloads.
  const iframeKey = `${refreshTrigger}-${manualKey}`;

  // Always use full backend URL — iframes bypass CRA proxy.
  const BACKEND    = 'http://localhost:3001';
  const previewUrl = `${BACKEND}/api/preview/${project.id}?t=${iframeKey}`;

  // When an external save happens, clear any previous error
  useEffect(() => {
    setIframeError(false);
  }, [refreshTrigger]);

  function manualRefresh() {
    setIframeError(false);
    setManualKey(k => k + 1);
  }

  const s = {
    root:       { height: '100%', display: 'flex', flexDirection: 'column', background: '#0d1117' },
    header:     { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 12px', background: 'var(--bg-surface)', borderBottom: '1px solid var(--border)', flexShrink: 0 },
    label:      { fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' },
    hint:       { fontSize: 11, color: 'var(--text-muted)' },
    refreshBtn: { background: 'var(--temari-green)', color: '#0d1117', padding: '3px 12px', borderRadius: 'var(--radius-sm)', fontSize: 11, fontWeight: 700, border: 'none', cursor: 'pointer' },
    openBtn:    { background: 'var(--bg-elevated)', color: 'var(--temari-orange)', border: '1px solid var(--temari-orange)', padding: '3px 10px', borderRadius: 'var(--radius-sm)', fontSize: 11, fontWeight: 700, cursor: 'pointer', marginRight: 4 },
    iframe:     { flex: 1, width: '100%', border: 'none', background: '#fff', display: 'block' },
    terminal:   { flex: 1, background: '#0a0e14', padding: 16, fontFamily: 'var(--font-code)', fontSize: 12, lineHeight: 1.7, color: '#c0caf5', overflowY: 'auto' },
    footer:     { padding: '8px 14px', borderTop: '1px solid var(--border)', background: 'var(--bg-panel)', flexShrink: 0, fontSize: 11, color: 'var(--text-muted)' },
    errorBox:   { flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 },
  };

  // ── JavaScript: live iframe ──────────────────────────────────────────────────
  if (isJS) {
    return (
      <div style={s.root}>
        <div style={s.header}>
          <span style={s.label}>▶ Live Preview</span>
          <span style={s.hint}>Auto-refreshes on save</span>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <button style={s.openBtn} onClick={() => window.open(previewUrl, '_blank')} title="Open fullscreen">⤢ Full tab</button>
            <button style={s.refreshBtn} onClick={manualRefresh}>↺ Refresh</button>
          </div>
        </div>

        {iframeError ? (
          <div style={s.errorBox}>
            <div style={{ fontSize: 36 }}>⚠️</div>
            <div style={{ fontWeight: 700, color: 'var(--color-error)' }}>Preview failed to load</div>
            <div style={{ fontSize: 12 }}>Make sure the backend is running on port 3001</div>
            <button style={s.refreshBtn} onClick={manualRefresh}>Try again</button>
          </div>
        ) : (
          <iframe
            key={iframeKey}
            src={previewUrl}
            style={s.iframe}
            title="Game Preview"
            sandbox="allow-scripts allow-same-origin"
            onError={() => setIframeError(true)}
          />
        )}
      </div>
    );
  }

  // ── Python: run instructions ──────────────────────────────────────────────────
  const isWindows = navigator.platform.toLowerCase().includes('win');
  const pyCmd   = isWindows ? 'python' : 'python3';
  const fileName = activeFile?.path?.split(/[\\/]/).pop() || 'main.py';
  const runCmd  = `${pyCmd} ${fileName}`;

  return (
    <div style={s.root}>
      <div style={s.header}>
        <span style={s.label}>🐍 Python — Run in Your Terminal</span>
      </div>
      <div style={s.terminal}>
        <div style={{ color: '#4caf50', marginBottom: 12, fontWeight: 700 }}>── How to run your Python game ──</div>
        <div style={{ color: '#a9b1d6', marginBottom: 4 }}>1. Open a terminal in your project folder:</div>
        <div style={{ color: '#ff9800', marginLeft: 16, marginBottom: 12, fontSize: 12 }}>cd projects\{project.id.slice(0,8)}...</div>
        <div style={{ color: '#a9b1d6', marginBottom: 4 }}>2. Run it:</div>
        <div
          style={{ background: '#111827', border: '1px solid #2d3748', borderRadius: 6, padding: '8px 14px', marginLeft: 16, marginBottom: 16, color: '#76ff03', fontWeight: 700, fontSize: 13, cursor: 'pointer', userSelect: 'all' }}
          onClick={e => { navigator.clipboard?.writeText(runCmd); e.currentTarget.style.background = '#1a2e1a'; setTimeout(() => { if (e.currentTarget) e.currentTarget.style.background = '#111827'; }, 800); }}
          title="Click to copy"
        >{runCmd}  ← click to copy</div>
        <div style={{ color: '#565f89', fontSize: 11, marginBottom: 16 }}>💡 A game window will open. Keep the terminal running while playing.</div>
        <div style={{ color: '#4caf50', marginBottom: 6, fontWeight: 700 }}>── Code preview ──</div>
        <pre style={{ color: '#8b9dc3', whiteSpace: 'pre-wrap', fontSize: 11, lineHeight: 1.6, opacity: .85 }}>
          {activeFile?.content?.slice(0, 800) || '# Open a .py file to see a preview here'}
          {(activeFile?.content?.length || 0) > 800 ? '\n\n…(open the file to see all code)' : ''}
        </pre>
      </div>
      <div style={s.footer}>
        🖥️ Python games run in a real window — browser preview isn't possible for Python.
      </div>
    </div>
  );
}
