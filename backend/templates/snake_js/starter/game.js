// ─── Snake Game — Temari Starter Template ────────────────────────────────────
// Language: JavaScript (ES6+)
// CHECKPOINT 1: You should see the canvas and a green snake head appear.
// CHECKPOINT 2: The snake should move automatically.
// CHECKPOINT 3: Arrow keys control direction.
// CHECKPOINT 4: Food appears — eat it to grow!
// CHECKPOINT 5: Collision ends the game.

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const messageEl = document.getElementById('message');

// ─── Game settings ─────────────────────────────────────────────────────────
const GRID = 20;       // Size of each grid cell in pixels
const COLS = canvas.width / GRID;   // 20 columns
const ROWS = canvas.height / GRID;  // 20 rows

// ─── Game state ────────────────────────────────────────────────────────────
let snake = [{ x: 10, y: 10 }]; // CHECKPOINT 1: snake starts as one square
let direction = { x: 0, y: 0 }; // Not moving yet
let food = spawnFood();
let score = 0;
let gameLoop = null;
let started = false;

// ─── Spawn food at a random position ───────────────────────────────────────
function spawnFood() {
  let pos;
  do {
    pos = {
      x: Math.floor(Math.random() * COLS),
      y: Math.floor(Math.random() * ROWS)
    };
  } while (snake.some(s => s.x === pos.x && s.y === pos.y));
  return pos;
}

// ─── CHECKPOINT 3: Keyboard controls ───────────────────────────────────────
document.addEventListener('keydown', (e) => {
  const dirs = {
    ArrowUp:    { x: 0,  y: -1 },
    ArrowDown:  { x: 0,  y:  1 },
    ArrowLeft:  { x: -1, y:  0 },
    ArrowRight: { x:  1, y:  0 }
  };
  const next = dirs[e.key];
  if (!next) return;
  // Prevent 180-degree reverse
  if (next.x === -direction.x && next.y === -direction.y) return;
  direction = next;
  if (!started) {
    started = true;
    messageEl.textContent = '';
    gameLoop = setInterval(update, 150); // CHECKPOINT 2: auto move
  }
});

// ─── Update game state ─────────────────────────────────────────────────────
function update() {
  // Move: add new head
  const head = { x: snake[0].x + direction.x, y: snake[0].y + direction.y };

  // CHECKPOINT 5: Wall collision
  if (head.x < 0 || head.x >= COLS || head.y < 0 || head.y >= ROWS) return endGame();
  // Self collision
  if (snake.some(s => s.x === head.x && s.y === head.y)) return endGame();

  snake.unshift(head);

  // CHECKPOINT 4: Eating food
  if (head.x === food.x && head.y === food.y) {
    score++;
    scoreEl.textContent = `Score: ${score}`;
    food = spawnFood();
  } else {
    snake.pop(); // Remove tail if no food eaten
  }

  draw();
}

// ─── Draw everything ───────────────────────────────────────────────────────
function draw() {
  // Clear
  ctx.fillStyle = '#0d0d1a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Draw snake
  snake.forEach((seg, i) => {
    ctx.fillStyle = i === 0 ? '#76ff03' : '#4caf50'; // Head brighter
    ctx.fillRect(seg.x * GRID + 1, seg.y * GRID + 1, GRID - 2, GRID - 2);
  });

  // Draw food
  ctx.fillStyle = '#ff9800';
  ctx.beginPath();
  ctx.arc(
    food.x * GRID + GRID / 2,
    food.y * GRID + GRID / 2,
    GRID / 2 - 2, 0, Math.PI * 2
  );
  ctx.fill();
}

// ─── End game ──────────────────────────────────────────────────────────────
function endGame() {
  clearInterval(gameLoop);
  started = false;
  direction = { x: 0, y: 0 };
  messageEl.textContent = `Game Over! Score: ${score} — Press an arrow key to restart`;
  snake = [{ x: 10, y: 10 }];
  food = spawnFood();
  score = 0;
  scoreEl.textContent = 'Score: 0';
  draw();
}

// ─── Initial draw ──────────────────────────────────────────────────────────
draw();
