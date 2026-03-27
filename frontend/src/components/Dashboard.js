import React, { useState, useEffect } from 'react';
import NewProjectModal from './NewProjectModal';

export default function Dashboard({ onOpenProject, skillLevel }) {
  const [projects, setProjects] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [showNew, setShowNew] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch('/api/projects').then(r => r.json()),
      fetch('/api/templates').then(r => r.json())
    ]).then(([p, t]) => {
      setProjects(Array.isArray(p) ? p : []);
      setTemplates(Array.isArray(t) ? t : []);
    }).finally(() => setLoading(false));
  }, []);

  function handleProjectCreated(project) {
    setProjects(prev => [...prev, project]);
    setShowNew(false);
    onOpenProject(project.id);
  }

  async function deleteProject(id, e) {
    e.stopPropagation();
    if (!window.confirm('Delete this project?')) return;
    await fetch(`/api/projects/${id}`, { method: 'DELETE' });
    setProjects(prev => prev.filter(p => p.id !== id));
  }

  const s = {
    root: { display: 'flex', flexDirection: 'column', height: '100vh', background: 'var(--bg-base)' },
    topBar: {
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '0 24px', height: '56px',
      background: 'var(--bg-surface)', borderBottom: '1px solid var(--border)',
      flexShrink: 0,
    },
    logo: { fontFamily: 'Nunito, sans-serif', fontWeight: 900, fontSize: '22px', color: 'var(--temari-green)' },
    skillBadge: {
      background: 'var(--bg-elevated)', border: '1px solid var(--border)',
      borderRadius: '20px', padding: '4px 12px', fontSize: '12px', color: 'var(--text-secondary)',
    },
    newBtn: {
      background: 'var(--temari-green)', color: '#0d1117',
      fontWeight: 700, padding: '8px 18px', borderRadius: 'var(--radius-sm)',
      fontSize: '14px',
    },
    body: { flex: 1, overflow: 'auto', padding: '32px 40px' },
    section: { marginBottom: '40px' },
    sectionTitle: { fontSize: '18px', fontWeight: 700, marginBottom: '16px', color: 'var(--text-primary)' },
    projectGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '16px' },
    projectCard: {
      background: 'var(--bg-surface)', border: '1px solid var(--border)',
      borderRadius: 'var(--radius-md)', padding: '18px 20px',
      cursor: 'pointer', transition: 'border-color 150ms ease, background 150ms ease',
      position: 'relative',
    },
    projectName: { fontWeight: 700, fontSize: '16px', marginBottom: '6px', color: 'var(--text-primary)' },
    langBadge: (lang) => ({
      display: 'inline-block', padding: '2px 8px', borderRadius: '10px', fontSize: '11px',
      fontWeight: 700, marginBottom: '8px',
      background: lang === 'javascript' ? 'rgba(255,152,0,0.15)' : 'rgba(76,175,80,0.15)',
      color: lang === 'javascript' ? 'var(--temari-orange)' : 'var(--temari-green)',
    }),
    objective: { fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.5 },
    deleteBtn: {
      position: 'absolute', top: '12px', right: '12px',
      background: 'none', color: 'var(--text-muted)', fontSize: '16px',
      padding: '2px 6px', borderRadius: '4px',
    },
    tplGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '14px' },
    tplCard: (selectable) => ({
      background: 'var(--bg-surface)',
      border: `1px solid ${selectable ? 'var(--border)' : 'var(--color-error)'}`,
      borderRadius: 'var(--radius-md)', padding: '16px',
      opacity: selectable ? 1 : 0.6,
    }),
    tplName: { fontWeight: 700, marginBottom: '4px' },
    tplStatus: (s) => ({
      display: 'inline-block', fontSize: '10px', fontWeight: 700, padding: '2px 7px',
      borderRadius: '10px', marginBottom: '8px',
      background: s === 'pass' ? 'rgba(76,175,80,0.2)' : s === 'fail' ? 'rgba(248,81,73,0.2)' : 'rgba(139,148,158,0.2)',
      color: s === 'pass' ? 'var(--temari-green)' : s === 'fail' ? 'var(--color-error)' : 'var(--text-secondary)',
    }),
    emptyState: {
      textAlign: 'center', padding: '60px 20px', color: 'var(--text-secondary)',
    },
  };

  return (
    <div style={s.root}>
      {/* Top bar */}
      <div style={s.topBar}>
        <div style={s.logo}>Temari ቴማሪ</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span style={s.skillBadge}>🎓 {skillLevel}</span>
          <button style={s.newBtn} onClick={() => setShowNew(true)}>+ New Project</button>
        </div>
      </div>

      {/* Body */}
      <div style={s.body}>
        {/* Projects */}
        <div style={s.section}>
          <div style={s.sectionTitle}>📁 My Projects</div>
          {loading ? (
            <div style={{ color: 'var(--text-muted)' }}>Loading...</div>
          ) : projects.length === 0 ? (
            <div style={s.emptyState}>
              <div style={{ fontSize: '48px', marginBottom: '12px' }}>🌱</div>
              <div style={{ fontWeight: 700, marginBottom: '8px' }}>No projects yet!</div>
              <div style={{ fontSize: '13px' }}>Click <strong>+ New Project</strong> to get started.</div>
            </div>
          ) : (
            <div style={s.projectGrid}>
              {projects.map(p => (
                <div
                  key={p.id}
                  style={s.projectCard}
                  onClick={() => onOpenProject(p.id)}
                  onMouseOver={e => { e.currentTarget.style.borderColor = 'var(--temari-green)'; e.currentTarget.style.background = 'var(--bg-panel)'; }}
                  onMouseOut={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.background = 'var(--bg-surface)'; }}
                >
                  <div style={s.projectName}>{p.name}</div>
                  <div style={s.langBadge(p.language)}>{p.language === 'javascript' ? 'JavaScript' : 'Python'}</div>
                  <div style={s.objective}>{p.objective?.slice(0, 100)}{p.objective?.length > 100 ? '…' : ''}</div>
                  <button
                    style={s.deleteBtn}
                    onClick={(e) => deleteProject(p.id, e)}
                    title="Delete project"
                  >✕</button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Templates */}
        <div style={s.section}>
          <div style={s.sectionTitle}>📦 Available Templates</div>
          <div style={s.tplGrid}>
            {templates.map(t => (
              <div key={t.id} style={s.tplCard(t.selectable)}>
                <div style={s.tplName}>{t.name}</div>
                <span style={s.tplStatus(t.testStatus)}>
                  {t.testStatus === 'pass' ? '✅ Validated' : t.testStatus === 'fail' ? '❌ Failed test' : '⏳ Pending'}
                </span>
                <div style={s.langBadge(t.language)}>{t.language}</div>
                <p style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.5, marginTop: '6px' }}>
                  {t.description}
                </p>
                {!t.selectable && t.testErrors?.length > 0 && (
                  <details style={{ marginTop: '8px', fontSize: '11px' }}>
                    <summary style={{ color: 'var(--color-error)', cursor: 'pointer' }}>View diagnostics</summary>
                    <ul style={{ marginTop: '4px', paddingLeft: '16px', color: 'var(--text-secondary)' }}>
                      {t.testErrors.map((e, i) => <li key={i}>{e}</li>)}
                    </ul>
                  </details>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {showNew && (
        <NewProjectModal
          templates={templates}
          skillLevel={skillLevel}
          onCreated={handleProjectCreated}
          onClose={() => setShowNew(false)}
        />
      )}
    </div>
  );
}
