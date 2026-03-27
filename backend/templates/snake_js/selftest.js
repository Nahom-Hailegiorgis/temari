/**
 * Snake JS Template Selftest
 * Runs syntax check and smoke tests. Outputs PASS or FAIL.
 * Usage: node selftest.js
 */

const fs = require('fs');
const path = require('path');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✅ PASS: ${name}`);
    passed++;
  } catch (e) {
    console.log(`  ❌ FAIL: ${name} — ${e.message}`);
    failed++;
  }
}

console.log('🔍 Snake JS Template Selftest');
console.log('─'.repeat(40));

const starterDir = path.join(__dirname, 'starter');

test('starter/index.html exists', () => {
  if (!fs.existsSync(path.join(starterDir, 'index.html'))) throw new Error('Missing index.html');
});

test('starter/game.js exists', () => {
  if (!fs.existsSync(path.join(starterDir, 'game.js'))) throw new Error('Missing game.js');
});

test('game.js syntax is valid (node --check)', () => {
  const { execSync } = require('child_process');
  execSync(`node --check "${path.join(starterDir, 'game.js')}"`, { stdio: 'pipe' });
});

test('game.js contains canvas usage', () => {
  const code = fs.readFileSync(path.join(starterDir, 'game.js'), 'utf8');
  if (!code.includes('getContext')) throw new Error('No canvas getContext found');
});

test('game.js contains snake array', () => {
  const code = fs.readFileSync(path.join(starterDir, 'game.js'), 'utf8');
  if (!code.includes('snake')) throw new Error('No snake variable found');
});

test('game.js contains spawnFood function', () => {
  const code = fs.readFileSync(path.join(starterDir, 'game.js'), 'utf8');
  if (!code.includes('spawnFood')) throw new Error('No spawnFood function found');
});

test('index.html references game.js', () => {
  const html = fs.readFileSync(path.join(starterDir, 'index.html'), 'utf8');
  if (!html.includes('game.js')) throw new Error('index.html does not reference game.js');
});

test('index.html has canvas element', () => {
  const html = fs.readFileSync(path.join(starterDir, 'index.html'), 'utf8');
  if (!html.includes('<canvas')) throw new Error('No canvas element in index.html');
});

test('No Python code in JS template', () => {
  const code = fs.readFileSync(path.join(starterDir, 'game.js'), 'utf8');
  if (code.includes('import pygame') || code.includes('def ')) throw new Error('Python code found in JS template!');
});

console.log('─'.repeat(40));
if (failed === 0) {
  console.log(`✅ ALL TESTS PASSED (${passed}/${passed})`);
  process.exit(0);
} else {
  console.log(`❌ ${failed} TEST(S) FAILED, ${passed} passed`);
  process.exit(1);
}
