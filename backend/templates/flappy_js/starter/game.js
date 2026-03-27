// ─── Flappy Bird Mini — Temari Starter ───────────────────────────────────────
// Language: JavaScript (ES6+)

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

const W = canvas.width;
const H = canvas.height;

// ─── CHECKPOINT 1: Bird with gravity ───────────────────────────────────────
const bird = {
  x: 80, y: H / 2,
  vy: 0,         // vertical velocity
  gravity: 0.5,
  jumpForce: -9,
  width: 28, height: 24
};

// ─── CHECKPOINT 3: Pipes ────────────────────────────────────────────────────
const PIPE_WIDTH = 44;
const PIPE_GAP = 120;
const PIPE_SPEED = 2.5;
let pipes = [];
let frameCount = 0;

// ─── Game state ────────────────────────────────────────────────────────────
let score = 0;
let state = 'waiting'; // 'waiting' | 'playing' | 'dead'

// ─── CHECKPOINT 2: Flap on click or space ──────────────────────────────────
function flap() {
  if (state === 'dead') return restart();
  if (state === 'waiting') state = 'playing';
  bird.vy = bird.jumpForce;
}
document.addEventListener('click', flap);
document.addEventListener('keydown', e => { if (e.code === 'Space') { e.preventDefault(); flap(); } });

// ─── Spawn a pipe ───────────────────────────────────────────────────────────
function spawnPipe() {
  const top = 60 + Math.random() * (H - PIPE_GAP - 120);
  pipes.push({ x: W, topH: top, passed: false });
}

// ─── CHECKPOINT 4: Collision detection ─────────────────────────────────────
function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function checkCollision() {
  if (bird.y + bird.height >= H || bird.y <= 0) return true;
  for (const p of pipes) {
    if (rectsOverlap(bird.x, bird.y, bird.width, bird.height, p.x, 0, PIPE_WIDTH, p.topH)) return true;
    if (rectsOverlap(bird.x, bird.y, bird.width, bird.height, p.x, p.topH + PIPE_GAP, PIPE_WIDTH, H)) return true;
  }
  return false;
}

// ─── Update ─────────────────────────────────────────────────────────────────
function update() {
  if (state !== 'playing') return;

  bird.vy += bird.gravity;
  bird.y += bird.vy;
  frameCount++;

  // Spawn pipes every 90 frames
  if (frameCount % 90 === 0) spawnPipe();

  // Move pipes
  pipes.forEach(p => { p.x -= PIPE_SPEED; });
  pipes = pipes.filter(p => p.x > -PIPE_WIDTH);

  // Score
  pipes.forEach(p => {
    if (!p.passed && p.x + PIPE_WIDTH < bird.x) { p.passed = true; score++; }
  });

  if (checkCollision()) state = 'dead';
}

// ─── Draw ───────────────────────────────────────────────────────────────────
function draw() {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#16213e';
  ctx.fillRect(0, 0, W, H);

  // Pipes
  ctx.fillStyle = '#4caf50';
  pipes.forEach(p => {
    ctx.fillRect(p.x, 0, PIPE_WIDTH, p.topH);
    ctx.fillRect(p.x, p.topH + PIPE_GAP, PIPE_WIDTH, H - p.topH - PIPE_GAP);
  });

  // Bird (simple rectangle with a yellow body + orange beak)
  ctx.fillStyle = '#ffd54f';
  ctx.fillRect(bird.x, bird.y, bird.width, bird.height);
  ctx.fillStyle = '#ff9800';
  ctx.fillRect(bird.x + bird.width - 6, bird.y + bird.height / 2 - 3, 8, 6);

  // Score
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px monospace';
  ctx.fillText(`${score}`, W / 2 - 10, 40);

  // Overlays
  if (state === 'waiting') {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#4caf50';
    ctx.font = 'bold 22px monospace';
    ctx.fillText('Click or SPACE to start!', 20, H / 2);
  }
  if (state === 'dead') {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ff9800';
    ctx.font = 'bold 28px monospace';
    ctx.fillText('Game Over!', W / 2 - 70, H / 2 - 20);
    ctx.fillStyle = '#ffffff';
    ctx.font = '18px monospace';
    ctx.fillText(`Score: ${score}`, W / 2 - 40, H / 2 + 16);
    ctx.fillText('Click to restart', W / 2 - 68, H / 2 + 48);
  }
}

// ─── Restart ────────────────────────────────────────────────────────────────
function restart() {
  bird.y = H / 2; bird.vy = 0;
  pipes = []; frameCount = 0; score = 0;
  state = 'playing';
}

// ─── Game loop ───────────────────────────────────────────────────────────────
function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}
loop();
