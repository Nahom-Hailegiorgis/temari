/**
 * Templates Route
 * Lists templates, validates them via selftest, and populates new projects.
 * Templates that fail selftest are disabled and flagged.
 */

const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const TEMPLATES_DIR = path.join(__dirname, '../templates');
const PROJECTS_DIR = process.env.PROJECTS_DIR || './projects';

// ─── Template registry ────────────────────────────────────────────────────────
// Each template: { id, name, language, description, lessonPlan, checkpoints, dir }
const TEMPLATE_REGISTRY = [
  {
    id: 'snake_js',
    name: 'Snake Game',
    language: 'javascript',
    description: 'Classic Snake game using HTML5 Canvas. Fully playable in the browser preview!',
    lessonPlan: ['Variables & loops', 'Arrays for body segments', 'Game loop with setInterval', 'Keyboard events', 'Collision detection'],
    checkpoints: [
      'Draw a green square (the snake head) on the canvas',
      'Make the snake move in one direction automatically',
      'Add keyboard controls (arrow keys)',
      'Add food that appears at random positions',
      'Add collision detection and game over screen'
    ],
    dir: path.join(TEMPLATES_DIR, 'snake_js'),
    status: 'pending'
  },
  {
    id: 'tictactoe_js',
    name: 'Tic Tac Toe vs AI',
    language: 'javascript',
    description: 'Play Tic Tac Toe against a simple AI opponent. Great for learning logic!',
    lessonPlan: ['Arrays for game board', 'Functions', 'Win condition logic', 'DOM manipulation', 'Basic AI (minimax lite)'],
    checkpoints: [
      'Draw the 3x3 grid on screen',
      'Place X or O when a cell is clicked',
      'Check for a winner after each move',
      'Add a simple AI that picks random moves',
      'Improve AI to block your winning moves'
    ],
    dir: path.join(TEMPLATES_DIR, 'tictactoe_js'),
    status: 'pending'
  },
  {
    id: 'flappy_js',
    name: 'Flappy Bird Mini',
    language: 'javascript',
    description: 'A mini Flappy Bird clone using Canvas. Tap/click to fly!',
    lessonPlan: ['Gravity simulation', 'Canvas drawing loop', 'Collision rectangles', 'Score tracking', 'Game states'],
    checkpoints: [
      'Draw a bird (rectangle) that falls due to gravity',
      'Make it jump when you click/tap',
      'Draw pipes that scroll from right to left',
      'Detect collision with pipes or floor/ceiling',
      'Add score counter and game over screen'
    ],
    dir: path.join(TEMPLATES_DIR, 'flappy_js'),
    status: 'pending'
  },
  {
    id: 'tictactoe_py',
    name: 'Tic Tac Toe (Python)',
    language: 'python',
    description: 'Play Tic Tac Toe in the terminal against a simple AI. Pure Python!',
    lessonPlan: ['Lists for game board', 'Functions & return values', 'Loops & conditionals', 'User input', 'Basic game AI'],
    checkpoints: [
      'Print the empty 3x3 board to the console',
      'Accept player input (1-9) and place X',
      'Check for win conditions',
      'Add a simple AI that picks empty cells',
      'Add play-again loop'
    ],
    dir: path.join(TEMPLATES_DIR, 'tictactoe_py'),
    status: 'pending'
  },
  {
    id: 'snake_py',
    name: 'Snake Game (Python Terminal)',
    language: 'python',
    description: 'Classic Snake in your terminal! Uses Python\'s built-in curses — no pip install needed. Arrow keys to move, eat food to grow, avoid walls and your tail!',
    lessonPlan: ['Lists for snake body', 'Loops & game timing', 'Keyboard input with curses', 'Collision detection', 'Terminal drawing'],
    checkpoints: [
      'See the game board with borders drawn in the terminal',
      'Snake moves automatically in one direction',
      'Arrow keys change the snake direction',
      'Food (*) spawns randomly — eat it to grow and score',
      'Hitting a wall or your tail ends the game with a red flash'
    ],
    dir: path.join(TEMPLATES_DIR, 'snake_py'),
    status: 'pending'
  }
];

// In-memory status cache
let templateStatusCache = {};

// ─── Run selftest for a single template ──────────────────────────────────────
async function runTemplateSelftest(template) {
  const selftestPath = path.join(template.dir, 'selftest.js');
  const selftestPyPath = path.join(template.dir, 'selftest.py');
  const selftestShPath = path.join(template.dir, 'selftest.sh');

  let result = { id: template.id, status: 'pass', output: '', errors: [] };

  try {
    if (template.language === 'javascript' && fs.existsSync(selftestPath)) {
      const out = execSync(`node "${selftestPath}"`, {
        timeout: parseInt(process.env.SANDBOX_TIMEOUT_MS) || 5000,
        env: { ...process.env, NODE_ENV: 'test' }
      }).toString();
      result.output = out;
      if (out.includes('FAIL') || out.includes('Error')) {
        result.status = 'fail';
        result.errors.push('Selftest reported failures. See output.');
      }
    } else if (template.language === 'python' && fs.existsSync(selftestPyPath)) {
      const pyCmd = process.platform === 'win32' ? 'python' : 'python3';
      const out = execSync(`${pyCmd} "${selftestPyPath}"`, {
        timeout: parseInt(process.env.SANDBOX_TIMEOUT_MS) || 5000
      }).toString();
      result.output = out;
      if (out.includes('FAIL') || out.includes('Error')) {
        result.status = 'fail';
        result.errors.push('Selftest reported failures. See output.');
      }
    } else if (fs.existsSync(selftestShPath)) {
      const out = execSync(`bash "${selftestShPath}"`, { timeout: 5000 }).toString();
      result.output = out;
    } else {
      // No selftest file: do basic syntax check
      if (template.language === 'javascript') {
        const mainFile = path.join(template.dir, 'starter', 'game.js');
        if (fs.existsSync(mainFile)) {
          execSync(`node --check "${mainFile}"`, { timeout: 3000 });
          result.output = 'Syntax check PASS';
        } else {
          result.status = 'warn';
          result.errors.push('No selftest or starter file found.');
        }
      } else if (template.language === 'python') {
        const mainFile = path.join(template.dir, 'starter', 'main.py');
        const pyCmd = process.platform === 'win32' ? 'python' : 'python3';
        if (fs.existsSync(mainFile)) {
          execSync(`${pyCmd} -m py_compile "${mainFile}"`, { timeout: 3000 });
          result.output = 'Syntax check PASS';
        } else {
          result.status = 'warn';
          result.errors.push('No selftest or starter file found.');
        }
      }
    }
  } catch (e) {
    result.status = 'fail';
    result.errors.push(e.message.slice(0, 300));
    result.output = e.stdout ? e.stdout.toString() : '';
  }

  templateStatusCache[template.id] = result;
  return result;
}

// ─── Validate all templates (called on startup) ───────────────────────────────
async function validateAllTemplates() {
  for (const t of TEMPLATE_REGISTRY) {
    await runTemplateSelftest(t);
  }
}

// ─── GET /api/templates ───────────────────────────────────────────────────────
router.get('/', (req, res) => {
  const templates = TEMPLATE_REGISTRY.map(t => {
    const status = templateStatusCache[t.id] || { status: 'pending' };
    return {
      id: t.id,
      name: t.name,
      language: t.language,
      description: t.description,
      lessonPlan: t.lessonPlan,
      checkpoints: t.checkpoints,
      testStatus: status.status,
      testErrors: status.errors || [],
      selectable: status.status !== 'fail'
    };
  });
  res.json(templates);
});

// ─── GET /api/templates/validate ─────────────────────────────────────────────
router.get('/validate', async (req, res) => {
  await validateAllTemplates();
  const results = TEMPLATE_REGISTRY.map(t => templateStatusCache[t.id] || { id: t.id, status: 'pending' });
  res.json({ results });
});

// ─── GET /api/templates/:id/validate ─────────────────────────────────────────
router.get('/:id/validate', async (req, res) => {
  const t = TEMPLATE_REGISTRY.find(x => x.id === req.params.id);
  if (!t) return res.status(404).json({ error: 'Template not found' });
  const result = await runTemplateSelftest(t);
  res.json(result);
});

// ─── POST /api/templates/:id/apply ───────────────────────────────────────────
// Apply template to a project. Validates language match first.
router.post('/:id/apply', (req, res) => {
  const { projectId } = req.body;
  const t = TEMPLATE_REGISTRY.find(x => x.id === req.params.id);
  if (!t) return res.status(404).json({ error: 'Template not found' });

  const status = templateStatusCache[t.id];
  if (status && status.status === 'fail') {
    return res.status(400).json({
      error: 'Template failed validation. Cannot apply.',
      testErrors: status.errors,
      recommendation: 'Run GET /api/templates/:id/validate and check the output for details.'
    });
  }

  // Get project meta for language check
  const metaPath = path.join(PROJECTS_DIR, projectId, 'temari_meta.json');
  if (!fs.existsSync(metaPath)) return res.status(404).json({ error: 'Project not found' });
  const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));

  // LANGUAGE ENFORCEMENT: template language must match project language
  if (t.language !== meta.language) {
    return res.status(400).json({
      error: `Template is for ${t.language} but project is ${meta.language}. Languages must match.`,
      languageError: true
    });
  }

  const starterDir = path.join(t.dir, 'starter');
  if (!fs.existsSync(starterDir)) return res.status(500).json({ error: 'Template has no starter files.' });

  const projectDir = path.join(PROJECTS_DIR, projectId);
  function copyDir(src, dest) {
    fs.mkdirSync(dest, { recursive: true });
    fs.readdirSync(src).forEach(f => {
      const s = path.join(src, f), d = path.join(dest, f);
      if (fs.statSync(s).isDirectory()) copyDir(s, d);
      else fs.copyFileSync(s, d);
    });
  }
  copyDir(starterDir, projectDir);

  // Update meta with template info
  const updated = { ...meta, templateId: t.id, updatedAt: new Date().toISOString() };
  fs.writeFileSync(metaPath, JSON.stringify(updated, null, 2));

  res.json({ applied: true, templateId: t.id, files: fs.readdirSync(projectDir) });
});

module.exports = router;
module.exports.validateAllTemplates = validateAllTemplates;
module.exports.TEMPLATE_REGISTRY = TEMPLATE_REGISTRY;
module.exports.templateStatusCache = templateStatusCache;
