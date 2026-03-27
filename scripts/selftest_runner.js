#!/usr/bin/env node
/**
 * Temari Selftest Runner
 * Runs all template selftests and outputs a summary.
 * Used by qa_check.sh and populates dashboard flags.
 * Usage: node scripts/selftest_runner.js
 */

const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const TEMPLATES_DIR = path.join(__dirname, '../backend/templates');

const TEMPLATES = [
  { id: 'snake_js',      lang: 'javascript', selftest: 'selftest.js',  runner: 'node' },
  { id: 'tictactoe_js',  lang: 'javascript', selftest: 'selftest.js',  runner: 'node' },
  { id: 'flappy_js',     lang: 'javascript', selftest: 'selftest.js',  runner: 'node' },
  { id: 'tictactoe_py',  lang: 'python',     selftest: 'selftest.py',  runner: process.platform === 'win32' ? 'python' : 'python3' },
  { id: 'snake_py',      lang: 'python',     selftest: 'selftest.py',  runner: process.platform === 'win32' ? 'python' : 'python3' },
];

const results = [];
let allPassed = true;

console.log('\n🌟 Temari Template Selftest Runner');
console.log('═'.repeat(50));

for (const t of TEMPLATES) {
  const selftestPath = path.join(TEMPLATES_DIR, t.id, t.selftest);
  console.log(`\n📦 Template: ${t.id} (${t.lang})`);
  console.log('─'.repeat(40));

  if (!fs.existsSync(selftestPath)) {
    console.log(`  ⚠️  WARN: No selftest found at ${selftestPath}`);
    results.push({ id: t.id, status: 'warn', output: 'No selftest file', errors: ['Missing selftest'] });
    continue;
  }

  try {
    const output = execSync(`${t.runner} "${selftestPath}"`, {
      timeout: 10000,
      env: { ...process.env, NODE_ENV: 'test', PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' }
    }).toString();
    console.log(output);
    results.push({ id: t.id, status: 'pass', output });
  } catch (e) {
    const output = (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : '');
    console.log(output || e.message);
    results.push({ id: t.id, status: 'fail', output, errors: [e.message.slice(0, 200)] });
    allPassed = false;
  }
}

// ─── Summary ─────────────────────────────────────────────────────────────────
console.log('\n' + '═'.repeat(50));
console.log('📊 SELFTEST SUMMARY');
console.log('═'.repeat(50));

for (const r of results) {
  const icon = r.status === 'pass' ? '✅' : r.status === 'warn' ? '⚠️ ' : '❌';
  console.log(`  ${icon} ${r.id.padEnd(16)} ${r.status.toUpperCase()}`);
  if (r.errors && r.errors.length) {
    r.errors.forEach(e => console.log(`       ↳ ${e}`));
  }
}

console.log('═'.repeat(50));

// Write results to JSON (used by QA check)
const reportPath = path.join(__dirname, '../logs/selftest_report.json');
fs.mkdirSync(path.dirname(reportPath), { recursive: true });
const report = {
  timestamp: new Date().toISOString(),
  allPassed,
  results
};
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
console.log(`\n📄 Report saved: ${reportPath}`);

if (allPassed) {
  console.log('\n✅ ALL TEMPLATES PASSED — safe to use in Temari dashboard');
  process.exit(0);
} else {
  const failed = results.filter(r => r.status === 'fail').map(r => r.id);
  console.log(`\n❌ FAILING TEMPLATES: ${failed.join(', ')}`);
  console.log('   These templates will be DISABLED in the dashboard.');
  console.log('   Fix selftest errors and re-run: node scripts/selftest_runner.js');
  process.exit(1);
}
