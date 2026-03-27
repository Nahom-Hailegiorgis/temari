/**
 * Preview Route — serves project index.html with inlined JS/CSS for iframe.
 * Mounted at /api/preview (separate from /api/files to avoid conflicts).
 */

const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');

const PROJECTS_DIR = process.env.PROJECTS_DIR || './projects';

// GET /api/preview/:projectId
router.get('/:projectId', (req, res) => {
  const projectDir = path.resolve(PROJECTS_DIR, req.params.projectId);

  // Security: ensure we stay inside projects dir
  if (!projectDir.startsWith(path.resolve(PROJECTS_DIR))) {
    return res.status(403).send('Forbidden');
  }

  const indexPath = path.join(projectDir, 'index.html');

  if (!fs.existsSync(indexPath)) {
    return res.status(200).send(`<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"></head>
<body style="background:#0d1117;color:#8b949e;font-family:monospace;padding:30px;margin:0;">
  <h3 style="color:#4caf50;">No preview available yet</h3>
  <p>This project has no <code>index.html</code> file.</p>
  <p>Apply a JavaScript template (Snake, Flappy, Tic Tac Toe) to get a live preview.</p>
</body>
</html>`);
  }

  let html = fs.readFileSync(indexPath, 'utf8');

  // Inline local <script src="..."> so iframe needs no extra requests
  html = html.replace(/<script\s+src="([^"]+)"\s*><\/script>/gi, (match, src) => {
    if (src.startsWith('http') || src.startsWith('//')) return match;
    const jsPath = path.join(projectDir, src);
    if (fs.existsSync(jsPath)) {
      return `<script>\n${fs.readFileSync(jsPath, 'utf8')}\n</script>`;
    }
    return match;
  });

  // Inline local <link> CSS
  html = html.replace(/<link[^>]+href="([^"]+\.css)"[^>]*\/?>/gi, (match, src) => {
    if (src.startsWith('http') || src.startsWith('//')) return match;
    const cssPath = path.join(projectDir, src);
    if (fs.existsSync(cssPath)) {
      return `<style>\n${fs.readFileSync(cssPath, 'utf8')}\n</style>`;
    }
    return match;
  });

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.removeHeader('X-Frame-Options');
  res.send(html);
});

module.exports = router;
