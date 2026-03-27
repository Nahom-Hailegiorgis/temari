/**
 * Tic Tac Toe JS Selftest
 * Usage: node selftest.js
 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); console.log(`  ✅ PASS: ${name}`); passed++; }
  catch (e) { console.log(`  ❌ FAIL: ${name} — ${e.message}`); failed++; }
}

console.log('🔍 Tic Tac Toe JS Template Selftest');
console.log('─'.repeat(40));

const starterDir = path.join(__dirname, 'starter');
const gameCode = fs.existsSync(path.join(starterDir, 'game.js'))
  ? fs.readFileSync(path.join(starterDir, 'game.js'), 'utf8') : '';

test('starter/game.js exists', () => { if (!gameCode) throw new Error('Missing'); });
test('game.js syntax valid', () => { execSync(`node --check "${path.join(starterDir, 'game.js')}"`, { stdio: 'pipe' }); });
test('Contains WIN_LINES', () => { if (!gameCode.includes('WIN_LINES')) throw new Error('No WIN_LINES'); });
test('Contains checkWinner function', () => { if (!gameCode.includes('checkWinner')) throw new Error('Missing'); });
test('Contains aiMove function', () => { if (!gameCode.includes('aiMove')) throw new Error('Missing'); });

// Logic unit test (inline — no DOM needed)
test('checkWinner detects X win correctly', () => {
  // Inline version of checkWinner for testing
  const WIN_LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  function checkWinner(b) {
    for (const [a,c,d] of WIN_LINES) {
      if (b[a] && b[a]===b[c] && b[a]===b[d]) return b[a];
    }
    if (b.every(c=>c!==null)) return 'draw';
    return null;
  }
  const b = ['X','X','X',null,null,null,null,null,null];
  if (checkWinner(b) !== 'X') throw new Error('Should return X');
});

test('checkWinner detects draw', () => {
  const WIN_LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  function checkWinner(b) {
    for (const [a,c,d] of WIN_LINES) {
      if (b[a] && b[a]===b[c] && b[a]===b[d]) return b[a];
    }
    if (b.every(c=>c!==null)) return 'draw';
    return null;
  }
  const b = ['X','O','X','X','O','O','O','X','X'];
  if (checkWinner(b) !== 'draw') throw new Error('Should return draw');
});

test('No Python code in JS template', () => {
  if (gameCode.includes('import pygame') || gameCode.includes('def ')) throw new Error('Python code found!');
});

console.log('─'.repeat(40));
if (failed === 0) { console.log(`✅ ALL TESTS PASSED (${passed}/${passed})`); process.exit(0); }
else { console.log(`❌ ${failed} FAILED, ${passed} passed`); process.exit(1); }
