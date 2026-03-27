import React, { useState } from 'react';

export default function NewProjectModal({ templates, skillLevel, onCreated, onClose }) {
  const [step, setStep] = useState(1); // 1=details, 2=objective confirm
  const [name, setName] = useState('');
  const [language, setLanguage] = useState('javascript');
  const [templateId, setTemplateId] = useState('');
  const [objective, setObjective] = useState('');
  const [aiSummary, setAiSummary] = useState('');
  const [loadingAI, setLoadingAI] = useState(false);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);

  const compatibleTemplates = templates.filter(t => t.language === language && t.selectable);

  async function handleStep1() {
    setError('');
    if (!name.trim()) return setError('Please enter a project name.');
    if (!objective.trim() || objective.length < 10) return setError('Please describe what you want to build (at least 10 characters).');
    setStep(2);
    // Get AI to validate the objective
    setLoadingAI(true);
    try {
      // We create a temp project first, then validate — or we just call AI directly
      // For the modal, skip project creation until final confirm
      // Use a simple fetch to ask AI to rephrase objective
      const res = await fetch('/api/ai/validate-objective', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: '__preview__', objective, language, skillLevel })
      });
      if (res.ok) {
        const data = await res.json();
        setAiSummary(data.summary || 'Your objective looks great!');
      } else {
        setAiSummary('(AI unavailable — please confirm your objective below.)');
      }
    } catch {
      setAiSummary('(AI unavailable — please confirm your objective below.)');
    }
    setLoadingAI(false);
  }

  async function handleCreate() {
    setCreating(true);
    setError('');
    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, language, templateId: templateId || null, objective, skillLevel })
      });
      const data = await res.json();
      if (!res.ok) return setError(data.error || 'Failed to create project');

      // Apply template if selected
      if (templateId) {
        await fetch(`/api/templates/${templateId}/apply`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ projectId: data.id })
        });
      }
      onCreated(data);
    } catch (e) {
      setError(e.message);
    }
    setCreating(false);
  }

  const overlay = {
    position: 'fixed', inset: 0,
    background: 'rgba(0,0,0,0.7)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    zIndex: 1000, padding: '20px',
  };
  const modal = {
    background: 'var(--bg-surface)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius-lg)',
    padding: '32px',
    width: '100%', maxWidth: '520px',
    animation: 'fadeIn 0.2s ease',
  };
  const label = { display: 'block', fontWeight: 700, marginBottom: '6px', fontSize: '13px', color: 'var(--text-secondary)' };
  const field = { width: '100%', marginBottom: '18px' };
  const inputStyle = { width: '100%', fontSize: '14px' };
  const btnRow = { display: 'flex', gap: '10px', marginTop: '24px' };
  const primaryBtn = { flex: 1, background: 'var(--temari-green)', color: '#0d1117', fontWeight: 700, padding: '10px', borderRadius: 'var(--radius-sm)', fontSize: '14px' };
  const cancelBtn = { padding: '10px 20px', background: 'var(--bg-elevated)', color: 'var(--text-secondary)', borderRadius: 'var(--radius-sm)' };

  return (
    <div style={overlay} onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={modal}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
          <h2 style={{ fontSize: '20px', fontWeight: 700 }}>
            {step === 1 ? '✨ New Project' : '🤖 Confirm Your Goal'}
          </h2>
          <button onClick={onClose} style={{ background: 'none', color: 'var(--text-secondary)', fontSize: '20px', padding: '4px 8px' }}>✕</button>
        </div>

        {step === 1 && (
          <>
            <div style={field}>
              <label style={label}>Project Name</label>
              <input style={inputStyle} value={name} onChange={e => setName(e.target.value)} placeholder="e.g. My Snake Game" maxLength={60} />
            </div>

            <div style={field}>
              <label style={label}>Language</label>
              <div style={{ display: 'flex', gap: '10px' }}>
                {['javascript', 'python'].map(l => (
                  <button
                    key={l}
                    onClick={() => { setLanguage(l); setTemplateId(''); }}
                    style={{
                      flex: 1, padding: '10px',
                      background: language === l ? 'var(--bg-active)' : 'var(--bg-elevated)',
                      border: `2px solid ${language === l ? 'var(--temari-green)' : 'var(--border)'}`,
                      borderRadius: 'var(--radius-sm)', fontWeight: 700, fontSize: '14px',
                      color: language === l ? 'var(--temari-green)' : 'var(--text-secondary)',
                    }}
                  >
                    {l === 'javascript' ? '🟡 JavaScript' : '🐍 Python'}
                  </button>
                ))}
              </div>
              <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '6px' }}>
                ⚠️ Language cannot be changed after creation.
              </p>
            </div>

            <div style={field}>
              <label style={label}>Start from Template (optional)</label>
              <select style={inputStyle} value={templateId} onChange={e => setTemplateId(e.target.value)}>
                <option value="">— Blank project —</option>
                {compatibleTemplates.map(t => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
              {language && compatibleTemplates.length === 0 && (
                <p style={{ fontSize: '11px', color: 'var(--color-warning)', marginTop: '4px' }}>
                  No validated templates for {language} yet.
                </p>
              )}
            </div>

            <div style={field}>
              <label style={label}>What do you want to build? <span style={{ color: 'var(--color-error)' }}>*</span></label>
              <textarea
                style={{ ...inputStyle, minHeight: '80px', resize: 'vertical', lineHeight: 1.5 }}
                value={objective}
                onChange={e => setObjective(e.target.value)}
                placeholder="e.g. I want to make a snake game where the snake grows when it eats food and the game ends if it hits the wall."
                maxLength={300}
              />
              <div style={{ fontSize: '11px', color: 'var(--text-muted)', textAlign: 'right' }}>{objective.length}/300</div>
            </div>

            {error && <div style={{ color: 'var(--color-error)', fontSize: '13px', marginBottom: '12px' }}>⚠️ {error}</div>}

            <div style={btnRow}>
              <button style={cancelBtn} onClick={onClose}>Cancel</button>
              <button style={primaryBtn} onClick={handleStep1}>Next →</button>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div style={{ background: 'var(--bg-panel)', border: '1px solid var(--temari-green)', borderRadius: 'var(--radius-md)', padding: '16px', marginBottom: '20px' }}>
              <div style={{ fontSize: '12px', color: 'var(--temari-green)', fontWeight: 700, marginBottom: '8px' }}>🤖 AI understood your goal as:</div>
              {loadingAI
                ? <div style={{ color: 'var(--text-muted)', fontSize: '13px' }}>Thinking...</div>
                : <div style={{ fontSize: '14px', lineHeight: 1.6 }}>{aiSummary}</div>
              }
            </div>

            <div style={{ marginBottom: '16px' }}>
              <label style={label}>Your objective (you can edit it):</label>
              <textarea
                style={{ ...inputStyle, minHeight: '70px', resize: 'vertical', lineHeight: 1.5 }}
                value={objective}
                onChange={e => setObjective(e.target.value)}
              />
            </div>

            <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '16px' }}>
              <strong>Language:</strong> {language} &nbsp;&nbsp;
              {templateId && <><strong>Template:</strong> {templates.find(t => t.id === templateId)?.name}</>}
            </div>

            {error && <div style={{ color: 'var(--color-error)', fontSize: '13px', marginBottom: '12px' }}>⚠️ {error}</div>}

            <div style={btnRow}>
              <button style={cancelBtn} onClick={() => setStep(1)}>← Back</button>
              <button style={primaryBtn} onClick={handleCreate} disabled={creating}>
                {creating ? 'Creating…' : '🚀 Create Project'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
