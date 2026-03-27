/**
 * Files API Route
 * File browser: list, read, write, create, delete files/folders.
 * Language consistency is validated before writing code files.
 */

const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');

const PROJECTS_DIR = process.env.PROJECTS_DIR || './projects';

// ─── Helpers ──────────────────────────────────────────────────────────────────
function safeProjectPath(projectId, relPath = '') {
  const base = path.resolve(PROJECTS_DIR, projectId);
  const full = path.resolve(base, relPath);
  // Prevent path traversal
  if (!full.startsWith(base)) throw new Error('Path traversal detected');
  return full;
}

function getProjectMeta(projectId) {
  const metaPath = path.join(PROJECTS_DIR, projectId, 'temari_meta.json');
  if (!fs.existsSync(metaPath)) return null;
  return JSON.parse(fs.readFileSync(metaPath, 'utf8'));
}

// LANGUAGE ENFORCEMENT: map file extensions to languages
const LANG_EXTENSIONS = {
  javascript: ['.js', '.mjs', '.jsx', '.ts', '.tsx', '.html', '.css', '.json'],
  python: ['.py', '.pyw', '.txt', '.json', '.md', '.cfg', '.ini', '.toml']
};

function isLanguageConsistent(projectLang, filename) {
  const ext = path.extname(filename).toLowerCase();
  if (!ext || ['.md', '.txt', '.json', '.gitignore', '.env', '.sh'].includes(ext)) return true;
  const allowed = LANG_EXTENSIONS[projectLang] || [];
  return allowed.includes(ext);
}

// ─── GET /api/files/:projectId ────────────────────────────────────────────────
// Returns directory tree for the project
router.get('/:projectId', (req, res) => {
  const { showHidden } = req.query;
  try {
    const base = safeProjectPath(req.params.projectId);
    if (!fs.existsSync(base)) return res.status(404).json({ error: 'Project not found' });

    const HIDDEN_FILES = new Set(['.gitignore', '.env', '.env.example', '.DS_Store', 'node_modules', '__pycache__', '.git']);

    function buildTree(dir, relBase = '') {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      return entries
        .filter(e => showHidden === 'true' ? true : !HIDDEN_FILES.has(e.name) && !e.name.startsWith('.'))
        .map(e => {
          const rel = path.join(relBase, e.name);
          const isDir = e.isDirectory();
          const node = { name: e.name, path: rel, type: isDir ? 'folder' : 'file' };
          if (isDir) node.children = buildTree(path.join(dir, e.name), rel);
          return node;
        });
    }

    res.json({ tree: buildTree(base) });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// ─── GET /api/files/:projectId/read ──────────────────────────────────────────
// Query: ?path=relative/file.js
router.get('/:projectId/read', (req, res) => {
  try {
    const full = safeProjectPath(req.params.projectId, req.query.path);
    if (!fs.existsSync(full)) return res.status(404).json({ error: 'File not found' });
    if (fs.statSync(full).isDirectory()) return res.status(400).json({ error: 'Path is a directory' });
    const content = fs.readFileSync(full, 'utf8');
    res.json({ content, path: req.query.path });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// ─── POST /api/files/:projectId/write ────────────────────────────────────────
// Body: { path, content }
router.post('/:projectId/write', (req, res) => {
  const { path: filePath, content } = req.body;
  try {
    const meta = getProjectMeta(req.params.projectId);
    if (!meta) return res.status(404).json({ error: 'Project not found' });

    // LANGUAGE ENFORCEMENT: check file extension before saving
    const filename = path.basename(filePath);
    if (!isLanguageConsistent(meta.language, filename)) {
      return res.status(400).json({
        error: `File extension not allowed for ${meta.language} project. Allowed: ${LANG_EXTENSIONS[meta.language].join(', ')}`,
        languageError: true
      });
    }

    const full = safeProjectPath(req.params.projectId, filePath);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content || '', 'utf8');

    // Update project updatedAt
    const metaPath = path.join(PROJECTS_DIR, req.params.projectId, 'temari_meta.json');
    const updatedMeta = { ...meta, updatedAt: new Date().toISOString() };
    fs.writeFileSync(metaPath, JSON.stringify(updatedMeta, null, 2));

    res.json({ saved: true, path: filePath });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// ─── POST /api/files/:projectId/create ───────────────────────────────────────
// Body: { path, type: 'file'|'folder' }
router.post('/:projectId/create', (req, res) => {
  const { path: itemPath, type } = req.body;
  try {
    const meta = getProjectMeta(req.params.projectId);
    if (!meta) return res.status(404).json({ error: 'Project not found' });

    const full = safeProjectPath(req.params.projectId, itemPath);
    if (fs.existsSync(full)) return res.status(400).json({ error: 'Path already exists' });

    if (type === 'folder') {
      fs.mkdirSync(full, { recursive: true });
    } else {
      const filename = path.basename(itemPath);
      if (!isLanguageConsistent(meta.language, filename)) {
        return res.status(400).json({
          error: `File type not allowed for ${meta.language} project.`,
          languageError: true
        });
      }
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, '', 'utf8');
    }
    res.json({ created: true, path: itemPath, type });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// ─── DELETE /api/files/:projectId/delete ─────────────────────────────────────
// Body: { path }
router.delete('/:projectId/delete', (req, res) => {
  const itemPath = req.body.path || req.query.path;
  try {
    const full = safeProjectPath(req.params.projectId, itemPath);
    if (!fs.existsSync(full)) return res.status(404).json({ error: 'File not found' });
    fs.rmSync(full, { recursive: true, force: true });
    res.json({ deleted: true, path: itemPath });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

module.exports = router;
