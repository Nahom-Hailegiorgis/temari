# README-IB-APPENDIX — Temari Academic Appendix

## AI Acknowledgement Paragraph

> This project (Temari) uses the OpenAI API (GPT-4o model) to provide code suggestions, error explanations, and beginner-friendly "why this works" explanations within the application. All AI interactions are logged locally in JSONL format in the `logs/` directory. No data is transmitted to any third-party service other than the OpenAI API endpoint called from the local machine. The AI is used as a **review-required assistant**: no code change is applied to a project file without explicit user acceptance via the "Accept & Apply" button. Major saves (tagged `#temari-ai`) are created automatically upon acceptance to preserve an audit trail.

---

## AI Log Entry Template

Each entry in `logs/<projectId>_ai_log.jsonl` follows this schema:

```json
{
  "timestamp": "2025-01-01T12:00:00.000Z",
  "type": "suggestion | fix_error | fix_cycle_limit | validate_objective | qa_test",
  "projectId": "uuid-v4",
  "question": "User's question (for type=suggestion)",
  "errorMsg": "Error string (for type=fix_error)",
  "cycleNum": 1,
  "suggestion": {
    "summary": "1-3 sentence description",
    "code": "// code snippet",
    "why": "Beginner-friendly explanation"
  },
  "objective": "User's stated project objective (for type=validate_objective)",
  "summary": "AI's objective summary"
}
```

---

## Template Validation Report Format

Running `node scripts/selftest_runner.js` produces `logs/selftest_report.json`:

```json
{
  "timestamp": "2025-01-01T12:00:00.000Z",
  "allPassed": true,
  "results": [
    {
      "id": "snake_js",
      "status": "pass",
      "output": "✅ ALL TESTS PASSED (9/9)\n",
      "errors": []
    },
    {
      "id": "tictactoe_js",
      "status": "pass",
      "output": "✅ ALL TESTS PASSED (8/8)\n",
      "errors": []
    },
    {
      "id": "flappy_js",
      "status": "pass",
      "output": "✅ ALL TESTS PASSED (8/8)\n",
      "errors": []
    },
    {
      "id": "tictactoe_py",
      "status": "pass",
      "output": "✅ ALL TESTS PASSED (8/8)\n",
      "errors": []
    }
  ]
}
```

### Sample FAILING Report Entry

```json
{
  "id": "snake_js",
  "status": "fail",
  "output": "  ❌ FAIL: game.js syntax is valid — Command failed: node --check...\n",
  "errors": ["SyntaxError: Unexpected token 'const' at line 12"]
}
```

**How to repair a failing template:**
1. Read the `errors` field to identify the issue
2. Open the file mentioned in the error output
3. Fix the syntax or logic error
4. Re-run: `node scripts/selftest_runner.js`
5. Confirm status changes to `pass` before the template becomes selectable in the dashboard

---

## Implemented Fix List (All 10 Major Behavioral Fixes)

| # | Fix | Location |
|---|-----|----------|
| 1 | Language enforcement | `routes/projects.js`, `routes/files.js`, `routes/templates.js`, `routes/ai.js` system prompt |
| 2 | Template self-test & validation | `templates/*/selftest.js`, `templates/*/selftest.py`, `routes/templates.js` `validateAllTemplates()` |
| 3 | File system — create folders/files | `FileTree.js`, `routes/files.js` POST `/create` |
| 4 | File click duplication bug fix | `ProjectEditor.js` `handleFileClick()` — canonical `activeFile` state, dedup by path |
| 5 | Keyboard shortcuts + major saves | `ProjectEditor.js` `useEffect` keydown, `routes/saves.js` last-5 tracking |
| 6 | Large AI panel | `AIPanel.js` (380px right panel), compact notifier in top bar |
| 7 | Language-aware preview | `PreviewPanel.js` — iframe for JS, terminal view for Python |
| 8 | AI suggestion format | `routes/ai.js` JSON schema: `{summary, code, why}`, `AIPanel.js` visual sections |
| 9 | Two-cycle fix limit | `routes/ai.js` `fix-error` route, `aiFixCycles` in project meta |
| 10 | Project objective + AI confirmation | `NewProjectModal.js` step 2, `routes/ai.js` `validate-objective` |

---

## Local-Only Feature Notes

The following features require local terminal use and cannot be provided inside the browser:

- **Pygame preview**: Use `pip install pygame && python3 your_file.py` in terminal
- **Full network sandboxing**: Enforced at OS level when running in a proper sandbox; the current implementation uses `child_process` timeout
- **In-browser Python execution**: Not implemented — Python runs locally via terminal only
