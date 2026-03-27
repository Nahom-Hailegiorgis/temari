# Temari ቴማሪ — AI-Powered Local Coding Tutor

**Temari** (ቴማሪ = "student/learner" in Amharic) is a fully local, privacy-first coding tutor for young learners (~age 11+). It provides an AI-assisted code editor with game templates, live browser preview, and a beginner-friendly AI explanation system.

> **No data leaves your machine.** No telemetry, no cloud sync, no parental consent form required.

---

## 📦 Project Structure

```
temari/
├── config/
│   └── .env.example          ← Copy to .env and add your OpenAI key
├── backend/
│   ├── server.js             ← Express server (runs on :3001)
│   ├── routes/
│   │   ├── projects.js       ← Project CRUD (language enforcement)
│   │   ├── files.js          ← File browser CRUD (language check)
│   │   ├── ai.js             ← AI suggestions, fix cycles (max 2)
│   │   ├── templates.js      ← Template registry + validation
│   │   ├── saves.js          ← Major saves (last 5, with diffs)
│   │   └── preview.js        ← Inlines HTML/JS for iframe preview
│   └── templates/
│       ├── snake_js/         ← Snake (JavaScript, Canvas)
│       ├── tictactoe_js/     ← Tic Tac Toe vs AI (JavaScript)
│       ├── flappy_js/        ← Flappy Bird Mini (JavaScript)
│       └── tictactoe_py/     ← Tic Tac Toe (Python CLI)
├── frontend/
│   ├── public/index.html
│   └── src/
│       ├── App.js            ← Screen router (onboarding/dashboard/editor)
│       ├── components/
│       │   ├── OnboardingScreen.js  ← Skill selector + AI disclaimer
│       │   ├── Dashboard.js         ← Project list + template status
│       │   ├── NewProjectModal.js   ← 2-step: details → AI objective confirm
│       │   ├── ProjectEditor.js     ← Main IDE layout
│       │   ├── FileTree.js          ← File browser with create/hidden toggle
│       │   ├── EditorArea.js        ← Monaco editor wrapper
│       │   ├── AIPanel.js           ← Large AI panel (right side)
│       │   ├── PreviewPanel.js      ← iframe (JS) or terminal view (Python)
│       │   └── SavesHistory.js      ← Last-5 saves + diff + rollback
│       └── styles/globals.css       ← CSS variables: --temari-green, --temari-orange
├── scripts/
│   ├── selftest_runner.js    ← Runs all template selftests, writes report
│   └── qa_check.sh           ← Full QA: selftests + syntax + sandbox + logs
├── logs/                     ← AI logs (JSONL), selftest report
├── saves/                    ← Major save snapshots per project
├── projects/                 ← User project files (auto-created)
└── package.json
```

---

## 🚀 Quick Start

### 1. Prerequisites

- **Node.js 18+** — https://nodejs.org
- **Python 3.8+** — https://python.org (for Python templates)
- **npm** (comes with Node)

### 2. Install dependencies

```bash
cd temari
npm install

cd frontend
npm install
cd ..
```

### 3. Configure your OpenAI key

```bash
cp config/.env.example config/.env
```

Open `config/.env` and set:
```
OPENAI_API_KEY=sk-your-real-key-here
AI_MODEL=gpt-4o
```

> ⚠️ This key is used **locally only** for development/testing. Never commit `.env` to git.

### 4. Validate templates (recommended before first run)

```bash
node scripts/selftest_runner.js
```

All 4 templates should show `✅ PASS`.

### 5. Start the backend

```bash
npm start
# Server starts at http://localhost:3001
```

### 6. Start the frontend (separate terminal)

```bash
cd frontend
npm start
# Opens at http://localhost:3000
```

---

## 🧪 Running the QA Suite

```bash
# All platforms (Windows, Mac, Linux):
npm run qa

# Or directly:
node scripts/qa_check.js
```

> **Windows users:** `bash scripts/qa_check.sh` will not work. Always use `node scripts/qa_check.js` or `npm run qa` instead.

### Python on Windows

The Python Tic Tac Toe template requires Python 3. On Windows, install it from **https://python.org** (tick "Add Python to PATH" during install). The selftest runner auto-detects `python` vs `python3` per platform.

If Python is not installed, the Python template will be **disabled** in the dashboard (shown with ❌) but all JavaScript templates will still work normally.

---

## 🔐 Language Enforcement

When a project is created, the user must choose **JavaScript** or **Python**. This choice is permanent.

- **Files:** The backend (`routes/files.js`) checks file extensions on every write/create. A `.py` file cannot be created in a JavaScript project (and vice versa).
- **Templates:** `routes/templates.js` checks `template.language === project.language` before applying.
- **AI:** The system prompt explicitly forbids the AI from suggesting the wrong language.
- **Changing language:** Not allowed. Users must create a new project.

### Adding a New Template

1. Create `backend/templates/your_template_id/`
2. Add `starter/` directory with your code files
3. Add a `selftest.js` (JS) or `selftest.py` (Python) that:
   - Checks all required files exist
   - Runs `node --check` or `py_compile`
   - Tests any pure logic functions
   - Exits with code `0` for PASS, `1` for FAIL
4. Register it in `backend/routes/templates.js` → `TEMPLATE_REGISTRY` array
5. Run `node scripts/selftest_runner.js` — it must pass before users can select it

---

## 🤖 AI Suggestion Lifecycle

1. User types a question in the AI Panel and clicks **Ask AI**
2. Backend calls OpenAI with a system prompt that enforces language and skill level
3. AI returns JSON: `{ summary, code, why, location? }`
4. Frontend shows the three sections: Summary / Code / Why This Works
5. User clicks **Accept & Apply** → code is inserted into the editor
6. A **Major Save** is created with tag `#temari-ai`
7. Fix cycle counter is reset to 0

### Two-Cycle Fix Limit

When the user reports an error (`🐛 Fix Error` button):
- The backend calls `POST /api/ai/fix-error`
- `aiFixCycles` counter increments in project metadata
- **After 2 cycles**, the API returns `cycleLimitReached: true` with options:
  - Roll back to last major save
  - Simplify to a smaller checkpoint
  - Export bug report for teacher review (downloads a JSON with last 20 AI log entries)
- The counter resets when the user accepts a fix or creates a major save

---

## 💾 Major Saves

- Triggered by: AI suggestion accepted, or explicitly via `POST /api/saves/:projectId`
- Stores: full file contents snapshot + shallow diff vs previous save
- Maximum: **5 saves** per project (oldest is auto-deleted)
- Rollback: restores all files in the snapshot

---

## 🎨 Theming

Change the two primary color tokens in `frontend/src/styles/globals.css`:

```css
--temari-green: #4caf50;    /* Primary: buttons, active states, borders */
--temari-orange: #ff9800;   /* Accent: warnings, AI badge, food in Snake */
```

All colors cascade from these two variables.

---

## 🐍 Python + Pygame Notes

Python CLI programs run in your terminal, not the browser. The Preview Panel shows a terminal-style code preview and instructions.

**For Pygame projects:**
```bash
pip install pygame
python3 your_game.py
```

The browser cannot run Pygame. This is a local-only limitation. The Preview Panel clearly explains this.

---

## 📝 AI Logs

All AI interactions are logged locally to `logs/<projectId>_ai_log.jsonl`. Each line is a JSON object:
```json
{"timestamp":"...","type":"suggestion","projectId":"...","question":"...","suggestion":{...}}
```

Log types: `suggestion`, `fix_error`, `fix_cycle_limit`, `validate_objective`, `qa_test`

Logs are **never uploaded**. They are used for:
- The "Export bug report" feature
- Debugging AI behavior during development

---

## 🛡️ Security Notes

- All file paths are sanitized against path traversal
- Sandbox execution uses `child_process` with a configurable timeout (`SANDBOX_TIMEOUT_MS`)
- No external network calls during sandbox test execution
- The `preview.js` route inlines local JS/CSS only — no CDN fetches

---

## 📚 README-IB-APPENDIX.md

See `README-IB-APPENDIX.md` for IB/academic acknowledgement, AI log template, and validation pass/fail report format.
