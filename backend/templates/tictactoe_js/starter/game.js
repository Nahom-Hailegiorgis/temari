// ─── Tic Tac Toe vs AI — Temari Starter ──────────────────────────────────────
// Language: JavaScript (ES6+)
// Player = 'X', AI = 'O'

const boardEl = document.getElementById('board');
const statusEl = document.getElementById('status');
const restartBtn = document.getElementById('restart');

// ─── Game state ────────────────────────────────────────────────────────────
let board = Array(9).fill(null); // null = empty, 'X' or 'O'
let gameOver = false;

// CHECKPOINT 1: Win combinations
const WIN_LINES = [
  [0,1,2],[3,4,5],[6,7,8], // rows
  [0,3,6],[1,4,7],[2,5,8], // cols
  [0,4,8],[2,4,6]          // diagonals
];

// ─── CHECKPOINT 3: Check for winner ────────────────────────────────────────
function checkWinner(b) {
  for (const [a, c, d] of WIN_LINES) {
    if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a];
  }
  if (b.every(cell => cell !== null)) return 'draw';
  return null;
}

// ─── CHECKPOINT 4 & 5: AI logic ────────────────────────────────────────────
function aiMove() {
  // Try to win
  for (let i = 0; i < 9; i++) {
    if (!board[i]) {
      board[i] = 'O';
      if (checkWinner(board) === 'O') return i;
      board[i] = null;
    }
  }
  // Try to block player winning
  for (let i = 0; i < 9; i++) {
    if (!board[i]) {
      board[i] = 'X';
      if (checkWinner(board) === 'X') { board[i] = null; return i; }
      board[i] = null;
    }
  }
  // Take center
  if (!board[4]) return 4;
  // Take any empty
  const empty = board.map((v, i) => v === null ? i : -1).filter(i => i >= 0);
  return empty[Math.floor(Math.random() * empty.length)];
}

// ─── CHECKPOINT 2: Render board ─────────────────────────────────────────────
function renderBoard() {
  boardEl.innerHTML = '';
  board.forEach((val, i) => {
    const cell = document.createElement('div');
    cell.className = 'cell' + (val ? ` ${val.toLowerCase()}` : '');
    cell.textContent = val || '';
    cell.addEventListener('click', () => handleClick(i));
    boardEl.appendChild(cell);
  });
}

// ─── Handle player click ────────────────────────────────────────────────────
function handleClick(i) {
  if (gameOver || board[i]) return;
  board[i] = 'X';
  const winner = checkWinner(board);
  renderBoard();

  if (winner) return endGame(winner);

  statusEl.textContent = "AI is thinking...";
  setTimeout(() => {
    const idx = aiMove();
    if (idx !== undefined && idx !== null) board[idx] = 'O';
    const winner2 = checkWinner(board);
    renderBoard();
    if (winner2) return endGame(winner2);
    statusEl.textContent = "Your turn! (You are X)";
  }, 400);
}

function endGame(result) {
  gameOver = true;
  if (result === 'X') statusEl.textContent = '🎉 You win! Great job!';
  else if (result === 'O') statusEl.textContent = '🤖 AI wins! Try again!';
  else statusEl.textContent = "It's a draw!";
}

function restart() {
  board = Array(9).fill(null);
  gameOver = false;
  statusEl.textContent = 'Your turn! (You are X)';
  renderBoard();
}

restartBtn.addEventListener('click', restart);
renderBoard();
