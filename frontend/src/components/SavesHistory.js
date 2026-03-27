import React, { useState, useEffect } from 'react';

export default function SavesHistory({ projectId, onClose, onRollback }) {
  const [saves, setSaves] = useState([]);
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/saves/${projectId}`)
      .then(r => r.json())
      .then(d => { setSaves((d.saves || []).slice().reverse()); setLoading(false); });
  }, [projectId]);

  async function loadDetail(saveId) {
    const res = await fetch(`/api/saves/${projectId}/${saveId}`);
    const data = await res.json();
    setDetail(data);
  }

  const overlay = {
    position: 'absolute', inset: 0,
    background: 'rgba(0,0,0,0.65)',
    display: 'flex', alignItems: 'flex-start', justifyContent: 'flex-end',
    zIndex: 50, padding: '48px 8px 8px',
  };
  const panel = {
    width: '360px', height: '100%', maxHeight: 'calc(100vh - 60px)',
    background: 'var(--bg-surface)', border: '1px solid var(--border)',
    borderRadius: 'var(--radius-lg)', overflow: 'hidden',
    display: 'flex', flexDirection: 'column',
    animation: 'slideInRight 0.2s ease',
  };
  const s = {
    header: {
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      padding: '14px 16px', borderBottom: '1px solid var(--border)', flexShrink: 0,
    },
    title: { fontWeight: 700, fontSize: '15px' },
    closeBtn: { background: 'none', color: 'var(--text-muted)', fontSize: '18px', padding: '2px 6px' },
    body: { flex: 1, overflowY: 'auto', padding: '12px' },
    saveRow: {
      background: 'var(--bg-panel)', border: '1px solid var(--border)',
      borderRadius: 'var(--radius-sm)', padding: '10px 12px', marginBottom: '8px',
      cursor: 'pointer', transition: 'border-color 150ms',
    },
    saveLabel: { fontWeight: 700, fontSize: '13px', marginBottom: '2px' },
    saveMeta: { fontSize: '11px', color: 'var(--text-muted)' },
    tag: {
      display: 'inline-block', fontSize: '10px', padding: '1px 6px',
      borderRadius: '10px', background: 'rgba(76,175,80,0.15)',
      color: 'var(--temari-green)', marginLeft: '6px',
    },
    rollbackBtn: {
      background: 'rgba(248,81,73,0.1)', border: '1px solid var(--color-error)',
      color: 'var(--color-error)', padding: '5px 12px',
      borderRadius: 'var(--radius-sm)', fontSize: '12px', marginTop: '8px',
    },
    diffSection: {
      background: 'var(--bg-base)', borderRadius: 'var(--radius-sm)',
      padding: '8px 10px', marginTop: '8px', fontSize: '11px', fontFamily: 'var(--font-code)',
    },
    emptyMsg: { textAlign: 'center', padding: '32px', color: 'var(--text-muted)', fontSize: '13px' },
  };

  return (
    <div style={overlay} onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={panel}>
        <div style={s.header}>
          <span style={s.title}>📚 Save History (last 5)</span>
          <button style={s.closeBtn} onClick={onClose}>✕</button>
        </div>
        <div style={s.body}>
          {loading && <div style={s.emptyMsg}>Loading saves…</div>}
          {!loading && saves.length === 0 && (
            <div style={s.emptyMsg}>
              <div style={{ fontSize: '32px', marginBottom: '8px' }}>💾</div>
              No major saves yet.<br />
              Accept an AI suggestion or use<br />📚 History to create a save.
            </div>
          )}
          {saves.map(save => (
            <div key={save.id}>
              <div
                style={s.saveRow}
                onClick={() => loadDetail(detail?.id === save.id ? null : save.id)}
                onMouseOver={e => e.currentTarget.style.borderColor = 'var(--temari-green)'}
                onMouseOut={e => e.currentTarget.style.borderColor = 'var(--border)'}
              >
                <div style={s.saveLabel}>
                  {save.label}
                  <span style={s.tag}>{save.tag || '#manual'}</span>
                </div>
                <div style={s.saveMeta}>
                  {new Date(save.timestamp).toLocaleString()}
                </div>
              </div>

              {detail?.id === save.id && (
                <div style={{ padding: '0 4px 12px' }}>
                  {/* Diff preview */}
                  {Object.keys(detail.diffs || {}).length > 0 && (
                    <div style={s.diffSection}>
                      <div style={{ fontWeight: 700, marginBottom: '4px', color: 'var(--text-secondary)' }}>Changes vs previous save:</div>
                      {Object.entries(detail.diffs).map(([f, d]) => (
                        <div key={f} style={{ marginBottom: '3px' }}>
                          <span style={{ color: 'var(--text-muted)' }}>{f}: </span>
                          <span style={{ color: 'var(--temari-green)' }}>+{d.added}</span>
                          {' / '}
                          <span style={{ color: 'var(--color-error)' }}>-{d.removed}</span>
                          <span style={{ color: 'var(--text-muted)' }}> lines</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {/* Files in this save */}
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)', margin: '6px 0' }}>
                    Files: {(detail.files || []).map(f => f.path).join(', ') || 'none'}
                  </div>
                  <button
                    style={s.rollbackBtn}
                    onClick={() => {
                      if (window.confirm(`Roll back to "${save.label}"? Current files will be overwritten.`)) {
                        onRollback(save.id);
                      }
                    }}
                  >
                    ↩️ Roll back to this save
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
