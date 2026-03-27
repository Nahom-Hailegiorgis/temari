/**
 * Temari Backend Server
 * Local-first AI coding tutor — no telemetry, no external uploads.
 */

require('dotenv').config({ path: './config/.env' });
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const projectsRouter = require('./routes/projects');
const aiRouter = require('./routes/ai');
const templatesRouter = require('./routes/templates');
const filesRouter = require('./routes/files');
const savesRouter = require('./routes/saves');
const previewRouter = require('./routes/preview');

const app = express();
const PORT = process.env.PORT || 3001;

// ─── Ensure required directories exist ────────────────────────────────────────
const dirs = ['./projects', './logs', './saves'];
dirs.forEach(d => { if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true }); });

// ─── Middleware ────────────────────────────────────────────────────────────────
app.use(cors({
  origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
  credentials: true
}));
// Also set headers for iframe access (preview route needs these)
app.use((req, res, next) => {
  if (req.path.startsWith('/api/preview/')) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('X-Frame-Options', 'ALLOWALL');
    res.removeHeader('X-Frame-Options');
  }
  next();
});
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

// ─── Serve frontend build (production) ────────────────────────────────────────
const frontendBuild = path.join(__dirname, '../frontend/build');
if (fs.existsSync(frontendBuild)) {
  app.use(express.static(frontendBuild));
}

// ─── API Routes ───────────────────────────────────────────────────────────────
app.use('/api/projects', projectsRouter);
app.use('/api/ai', aiRouter);
app.use('/api/templates', templatesRouter);
app.use('/api/files', filesRouter);
app.use('/api/saves', savesRouter);
app.use('/api/preview', previewRouter);

// ─── Health check ─────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', version: '1.0.0', timestamp: new Date().toISOString() });
});

// ─── SPA fallback ─────────────────────────────────────────────────────────────
app.get('*', (req, res) => {
  const indexPath = path.join(frontendBuild, 'index.html');
  if (fs.existsSync(indexPath)) {
    res.sendFile(indexPath);
  } else {
    res.json({ message: 'Temari API running. Start frontend with: cd frontend && npm start' });
  }
});

// ─── Run template validation on startup ───────────────────────────────────────
const { validateAllTemplates } = require('./routes/templates');
(async () => {
  console.log('🔍 Validating templates on startup...');
  try {
    await validateAllTemplates();
    console.log('✅ Template validation complete');
  } catch (e) {
    console.error('⚠️  Template validation error:', e.message);
  }
})();

app.listen(PORT, () => {
  console.log(`🌟 Temari server running at http://localhost:${PORT}`);
  console.log(`   AI Model: ${process.env.AI_MODEL || 'gpt-4o'}`);
  console.log(`   Projects dir: ./projects`);
  if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY.startsWith('sk-YOUR')) {
    console.warn('⚠️  No OpenAI API key set. AI features will be unavailable.');
    console.warn('   Copy config/.env.example to config/.env and add your key.');
  }
});

module.exports = app;
