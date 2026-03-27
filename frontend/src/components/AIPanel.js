import React, { useState, useMemo } from 'react';

// ── Renders a compact diff (hide long unchanged runs) ─────────────────────────
function DiffView({ diff }) {
  if (!diff || diff.length === 0) return null;

  // Collapse long runs of unchanged lines
  const CONTEXT = 3;
  const visible = [];
  let i = 0;
  while (i < diff.length) {
    const item = diff[i];
    if (item.type !== 'keep') { visible.push({ ...item, idx: i }); i++; continue; }
    // Count how many consecutive 'keep' lines
    let j = i;
    while (j < diff.length && diff[j].type === 'keep') j++;
    const keepCount = j - i;
    if (keepCount <= CONTEXT * 2) {
      for (let k = i; k < j; k++) visible.push({ ...diff[k], idx: k });
    } else {
      for (let k = i; k < i + CONTEXT; k++) visible.push({ ...diff[k], idx: k });
      visible.push({ type: 'ellipsis', text: `… ${keepCount - CONTEXT * 2} unchanged lines …`, idx: -1 });
      for (let k = j - CONTEXT; k < j; k++) visible.push({ ...diff[k], idx: k });
    }
    i = j;
  }

  const hasChanges = diff.some(d => d.type !== 'keep');
  if (!hasChanges) return (
    <div style={{ padding: '8px 12px', fontSize: 11, color: 'var(--text-muted)', fontStyle: 'italic' }}>
      No changes — AI says the file is already correct.
    </div>
  );

  return (
    <div style={{ fontFamily: 'var(--font-code)', fontSize: 11, lineHeight: 1.6, overflowX: 'auto', maxHeight: 280, overflowY: 'auto' }}>
      {visible.map((item, idx) => {
        if (item.type === 'ellipsis') return (
          <div key={idx} style={{ padding: '1px 12px', color: 'var(--text-muted)', fontStyle: 'italic', background: 'var(--bg-panel)' }}>
            {item.text}
          </div>
        );
        const bg    = item.type === 'add' ? '#0a1f0a' : item.type === 'remove' ? '#1f0a0a' : 'transparent';
        const color = item.type === 'add' ? '#7ee787' : item.type === 'remove' ? '#ff7b72' : 'var(--text-secondary)';
        const prefix= item.type === 'add' ? '+ ' : item.type === 'remove' ? '− ' : '  ';
        return (
          <div key={idx} style={{ padding: '0 12px', background: bg, color, whiteSpace: 'pre', borderLeft: item.type === 'add' ? '2px solid #2ea043' : item.type === 'remove' ? '2px solid #da3633' : '2px solid transparent' }}>
            {prefix}{item.text}
          </div>
        );
      })}
    </div>
  );
}

// ─── Main AIPanel ─────────────────────────────────────────────────────────────
export default function AIPanel({ project, activeFile, skillLevel, onAccept, onClose }) {
  const [question, setQuestion]             = useState('');
  const [suggestion, setSuggestion]         = useState(null);
  const [loading, setLoading]               = useState(false);
  const [loadingMsg, setLoadingMsg]         = useState('');
  const [error, setError]                   = useState('');
  const [cycleLimitData, setCycleLimitData] = useState(null);
  const [errorInput, setErrorInput]         = useState('');
  const [showErrorInput, setShowErrorInput] = useState(false);
  const [applying, setApplying]             = useState(false);

  const addedLines   = useMemo(() => suggestion?.diff?.filter(d => d.type === 'add').length    || 0, [suggestion]);
  const removedLines = useMemo(() => suggestion?.diff?.filter(d => d.type === 'remove').length || 0, [suggestion]);

  async function askAI() {
    if (!question.trim()) return;
    setLoading(true); setLoadingMsg('Reading your project…');
    setError(''); setSuggestion(null); setCycleLimitData(null);
    try {
      const res  = await fetch('/api/ai/suggest', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId:         project.id,
          activeFilePath:    activeFile?.path    || '',
          activeFileContent: activeFile?.content || '',
          question
        })
      });
      const data = await res.json();
      if (!res.ok) setError(data.error || 'AI error');
      else setSuggestion(data);
    } catch (e) { setError(e.message); }
    setLoading(false);
  }

  async function fixError() {
    if (!errorInput.trim()) return;
    setLoading(true); setLoadingMsg('Diagnosing error…');
    setError(''); setSuggestion(null); setCycleLimitData(null);
    try {
      const res  = await fetch('/api/ai/fix-error', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId:         project.id,
          activeFilePath:    activeFile?.path    || '',
          activeFileContent: activeFile?.content || '',
          error:             errorInput
        })
      });
      const data = await res.json();
      if (!res.ok) setError(data.error || 'AI error');
      else if (data.cycleLimitReached) setCycleLimitData(data);
      else setSuggestion(data);
    } catch (e) { setError(e.message); }
    setLoading(false);
    setShowErrorInput(false); setErrorInput('');
  }

  async function applyPatch() {
    if (!activeFile || !suggestion) return;
    if (suggestion.patchType === 'concept-only') return;
    if (!suggestion.fullFileContent) { setError('No file content from AI.'); return; }

    setApplying(true); setError('');
    try {
      const targetFile = suggestion.filePath || activeFile.path;
      const res  = await fetch('/api/ai/apply-patch', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: project.id,
          filePath:  targetFile,
          patch: {
            patchType:       suggestion.patchType,
            fullFileContent: suggestion.fullFileContent
          }
        })
      });
      const data = await res.json();

      if (!res.ok || !data.applied) {
        setError(
          (data.syntaxError ? `Syntax error:\n\n${data.syntaxError}\n\n` : '') +
          (data.message || 'Could not apply change.')
        );
        setApplying(false); return;
      }

      onAccept({ ...suggestion, code: data.content, _alreadySaved: true, _targetFile: targetFile });
      setSuggestion(null); setQuestion('');
    } catch (e) { setError(`Apply failed: ${e.message}`); }
    setApplying(false);
  }

  async function exportBugReport() {
    const res  = await fetch('/api/ai/export-bug-report', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId: project.id })
    });
    const data = await res.json();
    const url  = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: `bug_report_${project.id.slice(0,8)}.json` }).click();
  }

  const S = {
    root:        { display: 'flex', flexDirection: 'column', height: '100%', background: 'var(--bg-panel)' },
    header:      { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', borderBottom: '1px solid var(--border)', flexShrink: 0 },
    title:       { fontWeight: 700, fontSize: 14, color: 'var(--temari-green)' },
    closeBtn:    { background: 'none', color: 'var(--text-muted)', fontSize: 18, padding: '2px 6px', cursor: 'pointer' },
    goalBar:     { padding: '6px 14px', fontSize: 11, color: 'var(--text-muted)', background: 'var(--bg-elevated)', borderBottom: '1px solid var(--border)', flexShrink: 0 },
    inputArea:   { padding: 12, borderBottom: '1px solid var(--border)', flexShrink: 0 },
    textarea:    { width: '100%', minHeight: 64, resize: 'vertical', fontSize: 13, lineHeight: 1.5, fontFamily: 'var(--font-ui)', marginBottom: 8 },
    btnRow:      { display: 'flex', gap: 8 },
    askBtn:      { flex: 1, background: 'var(--temari-green)', color: '#0d1117', fontWeight: 700, padding: 7, borderRadius: 'var(--radius-sm)', fontSize: 13, cursor: 'pointer' },
    errToggle:   { background: 'rgba(248,81,73,.12)', color: 'var(--color-error)', border: '1px solid var(--color-error)', padding: '7px 11px', borderRadius: 'var(--radius-sm)', fontSize: 12, fontWeight: 700, cursor: 'pointer' },
    errInputWrap:{ marginTop: 8 },
    errInput:    { width: '100%', minHeight: 50, resize: 'vertical', fontSize: 12, fontFamily: 'var(--font-code)', marginBottom: 6 },
    fixBtn:      { background: 'var(--color-error)', color: '#fff', fontWeight: 700, padding: '6px 14px', borderRadius: 'var(--radius-sm)', fontSize: 12, cursor: 'pointer' },
    body:        { flex: 1, overflowY: 'auto', padding: 12 },
    loadingWrap: { textAlign: 'center', padding: 32, color: 'var(--text-muted)', fontSize: 13 },
    errBox:      { background: 'rgba(248,81,73,.08)', border: '1px solid var(--color-error)', borderRadius: 'var(--radius-sm)', padding: '10px 12px', fontSize: 12, color: 'var(--color-error)', marginBottom: 12, whiteSpace: 'pre-wrap', lineHeight: 1.6 },
    card:        { background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', overflow: 'hidden', marginBottom: 12, animation: 'slideInRight .2s ease' },
    sec:         (c) => ({ padding: '10px 12px', borderBottom: '1px solid var(--border)', borderLeft: `3px solid ${c}` }),
    secLabel:    (c) => ({ fontSize: 10, fontWeight: 700, color: c, textTransform: 'uppercase', letterSpacing: '.5px', marginBottom: 4 }),
    body2:       { fontSize: 13, lineHeight: 1.65 },
    diffHeader:  { padding: '8px 12px', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', background: 'var(--bg-panel)', borderBottom: '1px solid var(--border)', display: 'flex', gap: 12, alignItems: 'center' },
    addedBadge:  { color: '#7ee787', fontWeight: 700 },
    removedBadge:{ color: '#ff7b72', fontWeight: 700 },
    steps:       { padding: '10px 12px', background: 'rgba(255,152,0,.05)', borderLeft: '3px solid var(--temari-orange)' },
    stepItem:    { fontSize: 13, lineHeight: 1.7, padding: '1px 0' },
    tryBox:      { padding: '8px 12px', background: 'rgba(76,175,80,.06)', borderLeft: '3px solid var(--temari-green)', fontSize: 13, lineHeight: 1.6, fontStyle: 'italic' },
    acceptBtn:   { width: '100%', background: applying ? 'var(--bg-hover)' : 'var(--temari-green)', color: applying ? 'var(--text-muted)' : '#0d1117', fontWeight: 700, padding: 10, borderRadius: 'var(--radius-sm)', fontSize: 14, margin: '8px 0', cursor: applying ? 'wait' : 'pointer' },
    dismissBtn:  { width: '100%', background: 'none', color: 'var(--text-muted)', padding: 4, fontSize: 12, cursor: 'pointer' },
    cycleCard:   { background: 'rgba(255,152,0,.08)', border: '1px solid var(--temari-orange)', borderRadius: 'var(--radius-md)', padding: 14, marginBottom: 12 },
    optBtn:      { display: 'block', width: '100%', textAlign: 'left', background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: '8px 12px', marginBottom: 6, fontSize: 13, cursor: 'pointer', color: 'var(--text-primary)' },
    empty:       { textAlign: 'center', padding: '32px 12px', color: 'var(--text-muted)', fontSize: 13, lineHeight: 1.8 },
  };

  return (
    <div style={S.root}>
      <div style={S.header}>
        <span style={S.title}>🤖 AI Tutor</span>
        <button style={S.closeBtn} onClick={onClose}>✕</button>
      </div>

      {project.objective && (
        <div style={S.goalBar}>🎯 {project.objective.slice(0, 90)}{project.objective.length > 90 ? '…' : ''}</div>
      )}

      <div style={S.inputArea}>
        <textarea
          style={S.textarea}
          value={question}
          onChange={e => setQuestion(e.target.value)}
          placeholder={`Ask anything!\ne.g. "Add a score counter"\n     "Why does my game freeze?"\n     "What is a function?"\n\nCtrl+Enter to send`}
          onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) askAI(); }}
        />
        <div style={S.btnRow}>
          <button style={S.askBtn} onClick={askAI} disabled={loading || !question.trim()}>
            {loading ? `⏳ ${loadingMsg}` : '✨ Ask AI'}
          </button>
          <button style={S.errToggle} onClick={() => setShowErrorInput(v => !v)}>🐛 Fix Error</button>
        </div>

        {showErrorInput && (
          <div style={S.errInputWrap}>
            <textarea style={S.errInput} value={errorInput} onChange={e => setErrorInput(e.target.value)}
              placeholder="Paste your error message here…" autoFocus />
            <button style={S.fixBtn} onClick={fixError} disabled={loading || !errorInput.trim()}>
              Diagnose & fix →
            </button>
          </div>
        )}
      </div>

      <div style={S.body}>
        {loading && (
          <div style={S.loadingWrap}>
            <div style={{ fontSize: 36, marginBottom: 10 }}>🔍</div>
            {loadingMsg}<br />
            <span style={{ fontSize: 11 }}>Reads the full project, then writes the complete updated file</span>
          </div>
        )}

        {error && <div style={S.errBox}>{error}</div>}

        {cycleLimitData && (
          <div style={S.cycleCard}>
            <div style={{ fontWeight: 700, color: 'var(--temari-orange)', marginBottom: 8 }}>⚠️ Stuck on the same error</div>
            <p style={{ fontSize: 13, lineHeight: 1.6, marginBottom: 12 }}>{cycleLimitData.message}</p>
            {cycleLimitData.options?.map(opt => (
              <button key={opt.action} style={S.optBtn} onClick={() => {
                if (opt.action === 'export_bug') exportBugReport();
                else if (opt.action === 'rollback') alert('Click 📚 History in the top bar to roll back to a working version.');
                else alert('Try working on just one checkpoint at a time!');
              }}>{opt.label}</button>
            ))}
          </div>
        )}

        {suggestion && (() => {
          const isConceptOnly = suggestion.patchType === 'concept-only';
          const hasChanges    = addedLines > 0 || removedLines > 0;

          return (
            <div style={S.card}>
              {/* Lesson title */}
              <div style={S.sec('var(--color-info)')}>
                <div style={S.secLabel('var(--color-info)')}>📚 Lesson</div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{suggestion.lessonTitle || 'Code Help'}</div>
                {suggestion.filePath && (
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2, fontFamily: 'var(--font-code)' }}>
                    in {suggestion.filePath}
                  </div>
                )}
              </div>

              {/* Diagnosis (errors) */}
              {suggestion.diagnosis && (
                <div style={S.sec('var(--color-error)')}>
                  <div style={S.secLabel('var(--color-error)')}>🔎 Root cause</div>
                  <div style={S.body2}>{suggestion.diagnosis}</div>
                </div>
              )}

              {/* Summary */}
              <div style={S.sec('var(--text-muted)')}>
                <div style={S.secLabel('var(--text-muted)')}>💡 What changed</div>
                <div style={S.body2}>{suggestion.summary}</div>
              </div>

              {/* Explanation */}
              <div style={S.sec('var(--temari-green)')}>
                <div style={S.secLabel('var(--temari-green)')}>🌱 Why this works</div>
                <div style={S.body2}>{suggestion.explanation}</div>
              </div>

              {/* Diff view */}
              {!isConceptOnly && suggestion.diff && (
                <div>
                  <div style={S.diffHeader}>
                    <span>🔧 Changes to {suggestion.filePath || activeFile?.path || 'file'}</span>
                    {addedLines   > 0 && <span style={S.addedBadge}>+{addedLines} added</span>}
                    {removedLines > 0 && <span style={S.removedBadge}>−{removedLines} removed</span>}
                  </div>
                  <DiffView diff={suggestion.diff} />
                </div>
              )}

              {/* Steps */}
              {suggestion.steps?.length > 0 && (
                <div style={S.steps}>
                  <div style={{ ...S.secLabel('var(--temari-orange)'), marginBottom: 6 }}>📋 Steps</div>
                  {suggestion.steps.map((step, i) => (
                    <div key={i} style={S.stepItem}>
                      <span style={{ color: 'var(--temari-orange)', fontWeight: 700 }}>{i + 1}. </span>{step}
                    </div>
                  ))}
                </div>
              )}

              {/* Try it yourself */}
              {suggestion.tryItYourself && (
                <div style={S.tryBox}>
                  <span style={{ fontWeight: 700, fontStyle: 'normal', color: 'var(--temari-green)' }}>🎯 Try it yourself: </span>
                  {suggestion.tryItYourself}
                </div>
              )}

              {suggestion.cycleNum && (
                <div style={{ padding: '4px 12px', fontSize: 11, color: 'var(--text-muted)' }}>
                  Fix attempt {suggestion.cycleNum}/{suggestion.maxCycles}
                </div>
              )}

              {/* Apply / Dismiss */}
              <div style={{ padding: '8px 12px' }}>
                {!isConceptOnly && hasChanges ? (
                  <>
                    <button style={S.acceptBtn} disabled={applying} onClick={() => {
                      const summary = `Apply ${addedLines > 0 ? `+${addedLines} lines` : ''}${addedLines > 0 && removedLines > 0 ? ', ' : ''}${removedLines > 0 ? `−${removedLines} lines` : ''} to ${suggestion.filePath || activeFile?.path}?`;
                      if (window.confirm(summary + '\n\nThe AI will check for syntax errors before saving.')) {
                        applyPatch();
                      }
                    }}>
                      {applying
                        ? '⏳ Checking for errors…'
                        : `✅ Apply (${addedLines > 0 ? `+${addedLines}` : ''}${removedLines > 0 ? ` −${removedLines}` : ''} lines)`}
                    </button>
                    <button style={S.dismissBtn} onClick={() => setSuggestion(null)}>Dismiss</button>
                  </>
                ) : (
                  <button style={S.dismissBtn} onClick={() => { setSuggestion(null); setQuestion(''); }}>
                    Got it — close
                  </button>
                )}
              </div>
            </div>
          );
        })()}

        {!loading && !suggestion && !cycleLimitData && !error && (
          <div style={S.empty}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>🌟</div>
            <strong>I read your whole project before answering.</strong><br /><br />
            I produce the complete updated file<br />
            so new code always fits with the old code.<br /><br />
            <span style={{ fontSize: 11 }}>You see exactly what lines get added<br />and removed before anything is touched.</span>
          </div>
        )}
      </div>
    </div>
  );
}
