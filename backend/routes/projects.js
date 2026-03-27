/**
 * Projects API Route
 * Handles CRUD for projects. Enforces language consistency.
 */

const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const PROJECTS_DIR = process.env.PROJECTS_DIR || './projects';
const VALID_LANGUAGES = ['javascript', 'python'];

// ─── Helper: get project meta path ────────────────────────────────────────────
function projectMetaPath(id) {
  return path.join(PROJECTS_DIR, id, 'temari_meta.json');
}

// ─── GET /api/projects ────────────────────────────────────────────────────────
router.get('/', (req, res) => {
  if (!fs.existsSync(PROJECTS_DIR)) return res.json([]);
  const projects = fs.readdirSync(PROJECTS_DIR)
    .filter(f => fs.statSync(path.join(PROJECTS_DIR, f)).isDirectory())
    .map(id => {
      const metaPath = projectMetaPath(id);
      if (fs.existsSync(metaPath)) {
        try { return JSON.parse(fs.readFileSync(metaPath, 'utf8')); }
        catch { return null; }
      }
      return null;
    })
    .filter(Boolean);
  res.json(projects);
});

// ─── POST /api/projects ───────────────────────────────────────────────────────
// Body: { name, language, templateId, objective, skillLevel }
router.post('/', (req, res) => {
  const { name, language, templateId, objective, skillLevel } = req.body;

  // LANGUAGE ENFORCEMENT: validate language field
  if (!language || !VALID_LANGUAGES.includes(language.toLowerCase())) {
    return res.status(400).json({
      error: 'Invalid or missing language. Must be "javascript" or "python".',
      field: 'language'
    });
  }
  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Project name is required.', field: 'name' });
  }
  if (!objective || objective.trim().length < 10) {
    return res.status(400).json({
      error: 'Project objective is required (at least 10 characters).',
      field: 'objective'
    });
  }

  const id = uuidv4();
  const projectDir = path.join(PROJECTS_DIR, id);
  fs.mkdirSync(projectDir, { recursive: true });

  const meta = {
    id,
    name: name.trim(),
    language: language.toLowerCase(),
    templateId: templateId || null,
    objective: objective.trim(),
    skillLevel: skillLevel || 'beginner',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    aiFixCycles: 0,   // tracks how many AI-fix cycles have occurred
    majorSaves: []    // last-5 major saves metadata
  };

  fs.writeFileSync(projectMetaPath(id), JSON.stringify(meta, null, 2));

  // Write initial README
  fs.writeFileSync(
    path.join(projectDir, 'README.md'),
    `# ${meta.name}\n\n**Language:** ${meta.language}\n\n**Objective:** ${meta.objective}\n\n*Created with Temari*\n`
  );

  res.status(201).json(meta);
});

// ─── GET /api/projects/:id ────────────────────────────────────────────────────
router.get('/:id', (req, res) => {
  const metaPath = projectMetaPath(req.params.id);
  if (!fs.existsSync(metaPath)) return res.status(404).json({ error: 'Project not found' });
  res.json(JSON.parse(fs.readFileSync(metaPath, 'utf8')));
});

// ─── PUT /api/projects/:id ────────────────────────────────────────────────────
router.put('/:id', (req, res) => {
  const metaPath = projectMetaPath(req.params.id);
  if (!fs.existsSync(metaPath)) return res.status(404).json({ error: 'Project not found' });
  const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));

  // Language cannot be changed after project creation
  if (req.body.language && req.body.language !== meta.language) {
    return res.status(400).json({
      error: 'Language cannot be changed after project creation. Create a new project.'
    });
  }

  const updated = { ...meta, ...req.body, language: meta.language, id: meta.id, updatedAt: new Date().toISOString() };
  fs.writeFileSync(metaPath, JSON.stringify(updated, null, 2));
  res.json(updated);
});

// ─── DELETE /api/projects/:id ─────────────────────────────────────────────────
router.delete('/:id', (req, res) => {
  const projectDir = path.join(PROJECTS_DIR, req.params.id);
  if (!fs.existsSync(projectDir)) return res.status(404).json({ error: 'Project not found' });
  fs.rmSync(projectDir, { recursive: true, force: true });
  res.json({ deleted: true });
});

module.exports = router;
