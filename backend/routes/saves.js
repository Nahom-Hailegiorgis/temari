/**
 * Saves Route
 * Major saves: up to 5 snapshots per project with shallow diffs.
 * Triggered on AI suggestion accept or explicit user save.
 */

const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const PROJECTS_DIR = process.env.PROJECTS_DIR || './projects';
const SAVES_DIR = process.env.SAVES_DIR || './saves';
const MAX_MAJOR_SAVES = 5;

function getProjectMeta(projectId) {
  const metaPath = path.join(PROJECTS_DIR, projectId, 'temari_meta.json');
  if (!fs.existsSync(metaPath)) return null;
  return JSON.parse(fs.readFileSync(metaPath, 'utf8'));
}

function saveProjectMeta(projectId, meta) {
  const metaPath = path.join(PROJECTS_DIR, projectId, 'temari_meta.json');
  fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2));
}

// Simple diff: returns added/removed line counts (shallow diff)
function shallowDiff(oldContent, newContent) {
  const oldLines = (oldContent || '').split('\n');
  const newLines = (newContent || '').split('\n');
  const added = newLines.filter(l => !oldLines.includes(l)).length;
  const removed = oldLines.filter(l => !newLines.includes(l)).length;
  return { added, removed, totalNew: newLines.length };
}

// ─── POST /api/saves/:projectId ───────────────────────────────────────────────
// Body: { label, triggeredBy: 'ai_accept'|'manual', files: [{path, content}] }
router.post('/:projectId', (req, res) => {
  const { label, triggeredBy, files } = req.body;
  const meta = getProjectMeta(req.params.projectId);
  if (!meta) return res.status(404).json({ error: 'Project not found' });

  const saveId = uuidv4();
  const saveDir = path.join(SAVES_DIR, req.params.projectId);
  fs.mkdirSync(saveDir, { recursive: true });

  // Compute diffs vs previous major save
  const prevSaves = meta.majorSaves || [];
  const prevSaveId = prevSaves.length ? prevSaves[prevSaves.length - 1].id : null;
  const diffs = {};
  if (prevSaveId) {
    const prevSavePath = path.join(saveDir, `${prevSaveId}.json`);
    if (fs.existsSync(prevSavePath)) {
      const prevData = JSON.parse(fs.readFileSync(prevSavePath, 'utf8'));
      (files || []).forEach(f => {
        const prev = (prevData.files || []).find(p => p.path === f.path);
        diffs[f.path] = shallowDiff(prev ? prev.content : '', f.content);
      });
    }
  }

  const saveData = {
    id: saveId,
    projectId: req.params.projectId,
    label: label || 'Major Save',
    triggeredBy: triggeredBy || 'manual',
    timestamp: new Date().toISOString(),
    tag: triggeredBy === 'ai_accept' ? '#temari-ai' : '#manual',
    files: files || [],
    diffs
  };

  fs.writeFileSync(path.join(saveDir, `${saveId}.json`), JSON.stringify(saveData, null, 2));

  // Keep only last MAX_MAJOR_SAVES
  const updatedSaves = [...prevSaves, { id: saveId, label: saveData.label, timestamp: saveData.timestamp, tag: saveData.tag }];
  if (updatedSaves.length > MAX_MAJOR_SAVES) {
    // Remove oldest save file
    const removed = updatedSaves.shift();
    const removedPath = path.join(saveDir, `${removed.id}.json`);
    if (fs.existsSync(removedPath)) fs.unlinkSync(removedPath);
  }

  saveProjectMeta(req.params.projectId, { ...meta, majorSaves: updatedSaves, aiFixCycles: 0 });
  res.json({ saved: true, saveId, tag: saveData.tag });
});

// ─── GET /api/saves/:projectId ────────────────────────────────────────────────
router.get('/:projectId', (req, res) => {
  const meta = getProjectMeta(req.params.projectId);
  if (!meta) return res.status(404).json({ error: 'Project not found' });
  res.json({ saves: meta.majorSaves || [] });
});

// ─── GET /api/saves/:projectId/:saveId ───────────────────────────────────────
router.get('/:projectId/:saveId', (req, res) => {
  const savePath = path.join(SAVES_DIR, req.params.projectId, `${req.params.saveId}.json`);
  if (!fs.existsSync(savePath)) return res.status(404).json({ error: 'Save not found' });
  res.json(JSON.parse(fs.readFileSync(savePath, 'utf8')));
});

// ─── POST /api/saves/:projectId/:saveId/rollback ──────────────────────────────
router.post('/:projectId/:saveId/rollback', (req, res) => {
  const savePath = path.join(SAVES_DIR, req.params.projectId, `${req.params.saveId}.json`);
  if (!fs.existsSync(savePath)) return res.status(404).json({ error: 'Save not found' });

  const saveData = JSON.parse(fs.readFileSync(savePath, 'utf8'));
  const projectDir = path.join(PROJECTS_DIR, req.params.projectId);

  // Restore each file
  (saveData.files || []).forEach(f => {
    const full = path.join(projectDir, f.path);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, f.content || '', 'utf8');
  });

  res.json({ rolledBack: true, saveId: req.params.saveId, filesRestored: (saveData.files || []).length });
});

module.exports = router;
