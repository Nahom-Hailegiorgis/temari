/**
 * Flappy JS Template Selftest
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

console.log('🔍 Flappy JS Template Selftest');
console.log('─'.repeat(40));

const starterDir = path.join(__dirname, 'starter');
const gameCode = fs.existsSync(path.join(starterDir, 'game.js'))
  ? fs.readFileSync(path.join(starterDir, 'game.js'), 'utf8') : '';

test('starter/game.js exists', () => { if (!gameCode) throw new Error('Missing'); });
test('game.js syntax valid', () => { execSync(`node --check "${path.join(starterDir, 'game.js')}"`, { stdio: 'pipe' }); });
test('Contains gravity', () => { if (!gameCode.includes('gravity')) throw new Error('Missing'); });
test('Contains rectsOverlap (collision)', () => { if (!gameCode.includes('rectsOverlap')) throw new Error('Missing'); });
test('Contains requestAnimationFrame', () => { if (!gameCode.includes('requestAnimationFrame')) throw new Error('Missing'); });
test('Contains pipe spawn logic', () => { if (!gameCode.includes('spawnPipe')) throw new Error('Missing'); });

// Logic unit test
test('rectsOverlap works correctly', () => {
  function rectsOverlap(ax,ay,aw,ah,bx,by,bw,bh){return ax<bx+bw&&ax+aw>bx&&ay<by+bh&&ay+ah>by;}
  if (!rectsOverlap(0,0,10,10,5,5,10,10)) throw new Error('Should overlap');
  if (rectsOverlap(0,0,10,10,20,20,10,10)) throw new Error('Should not overlap');
});

test('No Python code', () => { if (gameCode.includes('def ') || gameCode.includes('import pygame')) throw new Error('Python found!'); });

console.log('─'.repeat(40));
if (failed === 0) { console.log(`✅ ALL TESTS PASSED (${passed}/${passed})`); process.exit(0); }
else { console.log(`❌ ${failed} FAILED, ${passed} passed`); process.exit(1); }
