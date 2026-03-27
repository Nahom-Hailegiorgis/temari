/**
 * Temari AI Route
 *
 * Patch strategy: AI returns the COMPLETE new file after its changes.
 * The backend diffs original vs new to show what changed.
 * No search/replace string matching — nothing can silently fail.
 * Integration is guaranteed because AI must produce a working whole file.
 */

const express    = require('express');
const router     = express.Router();
const fs         = require('fs');
const path       = require('path');
const { execSync } = require('child_process');

const LOGS_DIR     = process.env.LOGS_DIR     || './logs';
const PROJECTS_DIR = process.env.PROJECTS_DIR || './projects';
const MAX_FIX_CYCLES = 2;

// ─── OpenAI call ─────────────────────────────────────────────────────────────
async function callAI(messages, maxTokens = 3000) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey.startsWith('sk-YOUR')) {
    throw new Error('No OpenAI API key. Open config/.env and set OPENAI_API_KEY=sk-...');
  }
  const https = require('https');
  const body  = JSON.stringify({
    model: process.env.AI_MODEL || 'gpt-4o',
    max_tokens: maxTokens,
    messages
  });
  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname: 'api.openai.com',
      path: '/v1/chat/completions',
      method: 'POST',
      headers: {
        'Content-Type':  'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'Content-Length': Buffer.byteLength(body)
      }
    }, (res) => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          if (json.error) return reject(new Error(`OpenAI: ${json.error.message}`));
          if (!json.choices?.[0]) return reject(new Error('No response from OpenAI'));
          resolve(json.choices[0].message.content);
        } catch (e) {
          reject(new Error(`Parse error: ${data.slice(0, 300)}`));
        }
      });
    });
    req.on('error', reject);
    req.setTimeout(60000, () => { req.destroy(); reject(new Error('OpenAI timed out after 60s')); });
    req.write(body);
    req.end();
  });
}

// ─── Read all project files ───────────────────────────────────────────────────
function readAllProjectFiles(projectId) {
  const dir  = path.join(PROJECTS_DIR, projectId);
  if (!fs.existsSync(dir)) return '';
  const SKIP = new Set(['temari_meta.json', 'node_modules', '__pycache__', '.git']);
  const out  = [];
  function walk(d, rel = '') {
    let entries;
    try { entries = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (SKIP.has(e.name)) continue;
      const full = path.join(d, e.name);
      const r    = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) { walk(full, r); continue; }
      try {
        const txt = fs.readFileSync(full, 'utf8');
        out.push(`=== FILE: ${r} ===\n${txt.length > 8000 ? txt.slice(0, 8000) + '\n…(truncated)' : txt}`);
      } catch {}
    }
  }
  walk(dir);
  return out.join('\n\n');
}

// ─── Simple line diff: returns [{type:'keep'|'remove'|'add', text}] ───────────
function lineDiff(oldText, newText) {
  const oldLines = (oldText || '').split('\n');
  const newLines = (newText || '').split('\n');
  // Build LCS table
  const m = oldLines.length, n = newLines.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++)
      dp[i][j] = oldLines[i-1] === newLines[j-1] ? dp[i-1][j-1] + 1 : Math.max(dp[i-1][j], dp[i][j-1]);
  // Trace back
  const diff = [];
  let i = m, j = n;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && oldLines[i-1] === newLines[j-1]) {
      diff.push({ type: 'keep', text: oldLines[i-1] }); i--; j--;
    } else if (j > 0 && (i === 0 || dp[i][j-1] >= dp[i-1][j])) {
      diff.push({ type: 'add', text: newLines[j-1] }); j--;
    } else {
      diff.push({ type: 'remove', text: oldLines[i-1] }); i--;
    }
  }
  return diff.reverse();
}

// ─── Logging ─────────────────────────────────────────────────────────────────
function logAI(projectId, type, data) {
  if (!fs.existsSync(LOGS_DIR)) fs.mkdirSync(LOGS_DIR, { recursive: true });
  fs.appendFileSync(
    path.join(LOGS_DIR, `${projectId}_ai_log.jsonl`),
    JSON.stringify({ timestamp: new Date().toISOString(), type, projectId, ...data }) + '\n'
  );
}

// ─── Meta helpers ─────────────────────────────────────────────────────────────
function getMeta(id) {
  const p = path.join(PROJECTS_DIR, id, 'temari_meta.json');
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}
function saveMeta(id, meta) {
  fs.writeFileSync(path.join(PROJECTS_DIR, id, 'temari_meta.json'), JSON.stringify(meta, null, 2));
}

// ─── Strip markdown fences and parse JSON ────────────────────────────────────
function parseJSON(raw) {
  return JSON.parse(
    raw.replace(/^```(?:json)?\s*/im, '').replace(/\s*```\s*$/im, '').trim()
  );
}

// ─── Syntax check ─────────────────────────────────────────────────────────────
function syntaxCheck(content, language, refPath) {
  const tmp = (refPath || path.join(PROJECTS_DIR, 'tmp')) + '.syntax_check';
  try {
    fs.writeFileSync(tmp, content, 'utf8');
    const py  = process.platform === 'win32' ? 'python' : 'python3';
    const cmd = language === 'javascript' ? `node --check "${tmp}"` : `${py} -m py_compile "${tmp}"`;
    execSync(cmd, { stdio: 'pipe', timeout: 8000 });
    return null;
  } catch (e) {
    const msg = (e.stderr?.toString() || e.stdout?.toString() || e.message)
      .replace(new RegExp(tmp.replace(/[\\\/]/g, p => '\\' + p), 'g'), refPath || 'file');
    return msg.trim();
  } finally {
    try { fs.unlinkSync(tmp); } catch {}
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/ai/validate-objective
// ─────────────────────────────────────────────────────────────────────────────
router.post('/validate-objective', async (req, res) => {
  const { projectId, objective } = req.body;
  const meta = getMeta(projectId);
  if (!meta) return res.status(404).json({ error: 'Project not found' });
  try {
    const summary = await callAI([{
      role: 'user',
      content: `A young student (skill: ${meta.skillLevel}) wants to build a ${meta.language} project.\nObjective: "${objective}"\nIn 2-3 friendly sentences confirm what they want to build and what they will learn. Be encouraging. Plain text only.`
    }], 300);
    logAI(projectId, 'validate_objective', { objective, summary });
    res.json({ summary });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/ai/suggest
//
// The AI returns the COMPLETE new file after its changes, plus teaching content.
// Backend diffs old vs new so the UI can show exactly what changed.
// ─────────────────────────────────────────────────────────────────────────────
router.post('/suggest', async (req, res) => {
  const { projectId, activeFilePath, activeFileContent, question } = req.body;
  const meta = getMeta(projectId);
  if (!meta) return res.status(404).json({ error: 'Project not found' });

  try {
    const allFiles = readAllProjectFiles(projectId);
    const lang     = meta.language;
    const other    = lang === 'python' ? 'JavaScript' : 'Python';

    const system = `You are Temari, a patient and encouraging coding tutor for young learners (age ~11, skill: ${meta.skillLevel}).
Language: ${lang.toUpperCase()} only. NEVER write ${other}.
Project goal: "${meta.objective}"

YOUR JOB:
1. Read ALL the project files carefully before answering.
2. Understand how all the code connects — variables, functions, event listeners, game loops.
3. Make ONLY the changes needed to achieve the student's goal.
4. Produce the COMPLETE new file content with your changes integrated.
5. Add a comment on EVERY line you add or change so the student understands it.
6. Make sure new code connects properly to existing code — use the same variable names, follow the same patterns already in the file.

CRITICAL INTEGRATION RULES:
- If the file has a game loop, plug into it — don't create a second one.
- If a variable is already defined, use it — don't redefine it.
- If a function already exists that does something similar, extend it — don't duplicate.
- Remove any lines that become redundant or contradictory after your change.

Return ONLY valid JSON (no markdown fences):
{
  "lessonTitle":     "short concept name e.g. 'Score Counter' or 'Collision Detection'",
  "summary":         "1-2 sentences: what you changed and why",
  "explanation":     "2-4 sentences teaching the concept, using a real-world analogy a child would understand",
  "patchType":       "full_file_replace" | "concept-only",
  "filePath":        "which file you changed, e.g. game.js",
  "fullFileContent": "THE COMPLETE NEW FILE CONTENT — every line, with comments on changed/added lines. Empty string if patchType is concept-only.",
  "steps":           ["Step 1…", "Step 2…"],
  "tryItYourself":   "a small follow-up challenge for the student"
}`;

    const user = `ALL PROJECT FILES:
${allFiles || '(no files yet)'}

OPEN FILE: ${activeFilePath || 'none'}
\`\`\`${lang}
${activeFileContent || '(empty)'}
\`\`\`

STUDENT QUESTION: ${question}`;

    const raw = await callAI([
      { role: 'system', content: system },
      { role: 'user',   content: user   }
    ], 3000);

    let s;
    try { s = parseJSON(raw); }
    catch {
      s = {
        lessonTitle: 'Coding Help', summary: raw.slice(0, 200),
        explanation: raw, patchType: 'concept-only',
        fullFileContent: '', filePath: activeFilePath || '',
        steps: [], tryItYourself: ''
      };
    }

    // Compute diff so the UI can show what changed
    if (s.patchType === 'full_file_replace' && s.fullFileContent) {
      s.diff = lineDiff(activeFileContent || '', s.fullFileContent);
    }

    logAI(projectId, 'suggestion', { question, activeFilePath, lessonTitle: s.lessonTitle });
    res.json(s);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/ai/fix-error
// ─────────────────────────────────────────────────────────────────────────────
router.post('/fix-error', async (req, res) => {
  const { projectId, activeFilePath, activeFileContent, error: errorMsg } = req.body;
  const meta = getMeta(projectId);
  if (!meta) return res.status(404).json({ error: 'Project not found' });

  if ((meta.aiFixCycles || 0) >= MAX_FIX_CYCLES) {
    logAI(projectId, 'fix_cycle_limit', { errorMsg, cycles: meta.aiFixCycles });
    return res.json({
      cycleLimitReached: true,
      message: `We tried fixing this ${MAX_FIX_CYCLES} times. Even professionals get stuck! Options:`,
      options: [
        { action: 'rollback',   label: '↩️ Roll back to the last working save' },
        { action: 'simplify',   label: '🎯 Try a smaller, simpler step' },
        { action: 'export_bug', label: '📤 Export bug report for your teacher' }
      ]
    });
  }

  try {
    const allFiles = readAllProjectFiles(projectId);
    const lang     = meta.language;

    const system = `You are Temari, debugging a ${lang} project for a young student (skill: ${meta.skillLevel}).

DEBUGGING PROCESS:
1. Read the error message — find the EXACT line it refers to.
2. Look at that line AND the lines before and after it.
3. Understand WHY it fails — not just what the error says.
4. Fix the root cause by producing the COMPLETE corrected file.
5. Make sure ALL existing functionality still works after your fix.
6. Add a comment on every line you change explaining what was wrong.

Return ONLY valid JSON:
{
  "diagnosis":       "Plain English: what exactly caused this error (refer to the specific line)",
  "lessonTitle":     "the concept this error relates to",
  "explanation":     "why this happens, with a simple analogy for a child",
  "patchType":       "full_file_replace",
  "filePath":        "${activeFilePath || 'unknown'}",
  "fullFileContent": "THE COMPLETE FIXED FILE — every line, comments on every changed line",
  "steps":           ["What to watch out for next time to avoid this error"]
}`;

    const user = `ERROR MESSAGE:
${errorMsg}

FILE TO FIX: ${activeFilePath}
\`\`\`${lang}
${activeFileContent}
\`\`\`

OTHER PROJECT FILES (for context):
${allFiles}`;

    const raw = await callAI([
      { role: 'system', content: system },
      { role: 'user',   content: user   }
    ], 3000);

    let fix;
    try { fix = parseJSON(raw); }
    catch {
      fix = {
        diagnosis: 'Could not parse AI response.', lessonTitle: 'Error Fix',
        explanation: raw.slice(0, 400), patchType: 'concept-only',
        fullFileContent: '', steps: []
      };
    }

    if (fix.patchType === 'full_file_replace' && fix.fullFileContent) {
      fix.diff = lineDiff(activeFileContent || '', fix.fullFileContent);
    }

    const newMeta = { ...meta, aiFixCycles: (meta.aiFixCycles || 0) + 1 };
    saveMeta(projectId, newMeta);
    logAI(projectId, 'fix_error', { errorMsg, cycleNum: newMeta.aiFixCycles });
    res.json({ ...fix, cycleNum: newMeta.aiFixCycles, maxCycles: MAX_FIX_CYCLES });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/ai/apply-patch
// Validates and saves the full new file content
// ─────────────────────────────────────────────────────────────────────────────
router.post('/apply-patch', async (req, res) => {
  const { projectId, filePath, patch } = req.body;
  const meta = getMeta(projectId);
  if (!meta) return res.status(404).json({ error: 'Project not found' });

  if (patch.patchType === 'concept-only') {
    return res.json({ applied: false, reason: 'concept-only — nothing to apply' });
  }

  const absPath = path.resolve(PROJECTS_DIR, projectId, filePath);
  if (!absPath.startsWith(path.resolve(PROJECTS_DIR, projectId))) {
    return res.status(403).json({ error: 'Path traversal denied' });
  }

  const newContent = patch.fullFileContent;
  if (!newContent || !newContent.trim()) {
    return res.status(400).json({ applied: false, message: 'No file content to apply.' });
  }

  // Syntax check before saving
  let syntaxErr = syntaxCheck(newContent, meta.language, absPath);

  // Self-correction attempt if syntax failed
  if (syntaxErr) {
    try {
      const fixPrompt = `Fix the syntax error in this ${meta.language} file. Keep all logic. Comment changed lines.
Return ONLY the raw fixed code — no JSON, no markdown.

Syntax error: ${syntaxErr}

\`\`\`${meta.language}
${newContent}
\`\`\``;
      const fixed      = await callAI([{ role: 'user', content: fixPrompt }], 3000);
      const cleanFixed = fixed.replace(/^```[\w]*\n?/m, '').replace(/\n?```\s*$/m, '').trim();
      const err2       = syntaxCheck(cleanFixed, meta.language, absPath);
      if (!err2) {
        fs.mkdirSync(path.dirname(absPath), { recursive: true });
        fs.writeFileSync(absPath, cleanFixed, 'utf8');
        logAI(projectId, 'patch_applied', { filePath, selfFixed: true });
        return res.json({ applied: true, content: cleanFixed, selfFixed: true });
      }
      // Still broken — return both errors
      return res.status(422).json({
        applied: false,
        syntaxError: `Original error: ${syntaxErr}\n\nAfter self-correction: ${err2}`,
        message: 'The AI could not fix the syntax error automatically. Use 🐛 Fix Error and paste the error message.'
      });
    } catch (aiErr) {
      return res.status(422).json({
        applied: false,
        syntaxError: syntaxErr,
        message: 'Syntax error — self-correction also failed. Use 🐛 Fix Error.'
      });
    }
  }

  // Save the validated file
  fs.mkdirSync(path.dirname(absPath), { recursive: true });
  fs.writeFileSync(absPath, newContent, 'utf8');
  logAI(projectId, 'patch_applied', { filePath, selfFixed: false });
  res.json({ applied: true, content: newContent, selfFixed: false });
});

// ─── POST /api/ai/reset-cycles ────────────────────────────────────────────────
router.post('/reset-cycles', (req, res) => {
  const meta = getMeta(req.body.projectId);
  if (!meta) return res.status(404).json({ error: 'Project not found' });
  saveMeta(req.body.projectId, { ...meta, aiFixCycles: 0 });
  res.json({ reset: true });
});

// ─── GET /api/ai/logs/:projectId ──────────────────────────────────────────────
router.get('/logs/:projectId', (req, res) => {
  const f = path.join(LOGS_DIR, `${req.params.projectId}_ai_log.jsonl`);
  if (!fs.existsSync(f)) return res.json({ logs: [] });
  const logs = fs.readFileSync(f, 'utf8').trim().split('\n').filter(Boolean)
    .map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  res.json({ logs });
});

// ─── POST /api/ai/export-bug-report ──────────────────────────────────────────
router.post('/export-bug-report', (req, res) => {
  const meta = getMeta(req.body.projectId);
  if (!meta) return res.status(404).json({ error: 'Project not found' });
  const f    = path.join(LOGS_DIR, `${req.body.projectId}_ai_log.jsonl`);
  const logs = fs.existsSync(f)
    ? fs.readFileSync(f, 'utf8').trim().split('\n').filter(Boolean)
        .map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean)
    : [];
  res.json({ generatedAt: new Date().toISOString(), project: meta, aiLogs: logs.slice(-20) });
});

module.exports = router;
