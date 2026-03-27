# ─── Snake Game — Python (tkinter edition) ────────────────────────────────────
# Uses Python's built-in tkinter library — NO pip install needed!
# Run: python main.py  (Windows)  OR  python3 main.py  (Mac/Linux)
#
# Controls: Arrow keys to move. The game starts automatically.
# Eat the red food squares to grow. Avoid walls and your own tail!
# When you die the screen flashes red. Press R to restart.

import tkinter as tk
import random
import sys

# ─── Settings ──────────────────────────────────────────────────────────────────
CELL   = 20       # pixel size of each grid cell
COLS   = 30       # number of columns
ROWS   = 25       # number of rows
W      = CELL * COLS   # canvas width  (600px)
H      = CELL * ROWS   # canvas height (500px)
SPEED  = 120      # ms between each game tick (lower = faster)

# ─── Colours ──────────────────────────────────────────────────────────────────
BG_COLOUR    = '#0d1117'  # dark background
HEAD_COLOUR  = '#76ff03'  # bright green head
BODY_COLOUR  = '#4caf50'  # green body
FOOD_COLOUR  = '#ff4444'  # red food square
WALL_COLOUR  = '#30363d'  # subtle border
TEXT_COLOUR  = '#e6edf3'  # score text
DEAD_COLOUR  = '#ff0000'  # death flash

class SnakeGame:
    def __init__(self, root):
        self.root = root
        self.root.title('Snake — Temari Python Game')
        self.root.resizable(False, False)
        self.root.configure(bg=BG_COLOUR)

        # Score label above canvas
        self.score_var = tk.StringVar(value='Score: 0  |  Press any arrow key to start  |  R = restart')
        self.score_label = tk.Label(root, textvariable=self.score_var,
            bg=BG_COLOUR, fg='#ff9800', font=('Courier', 11, 'bold'), pady=4)
        self.score_label.pack()

        # Canvas
        self.canvas = tk.Canvas(root, width=W, height=H,
            bg=BG_COLOUR, highlightthickness=2, highlightbackground='#4caf50')
        self.canvas.pack(padx=8, pady=(0, 8))

        # Key bindings
        root.bind('<Up>',    lambda e: self.set_dir(0, -1))
        root.bind('<Down>',  lambda e: self.set_dir(0,  1))
        root.bind('<Left>',  lambda e: self.set_dir(-1, 0))
        root.bind('<Right>', lambda e: self.set_dir( 1, 0))
        root.bind('<r>',     lambda e: self.reset())
        root.bind('<R>',     lambda e: self.reset())
        root.bind('<w>',     lambda e: self.set_dir(0, -1))
        root.bind('<s>',     lambda e: self.set_dir(0,  1))
        root.bind('<a>',     lambda e: self.set_dir(-1, 0))
        root.bind('<d>',     lambda e: self.set_dir( 1, 0))

        self.reset()

    def reset(self):
        """Reset all game state and start fresh."""
        mid_x, mid_y = COLS // 2, ROWS // 2
        # Snake starts as 3 cells moving right
        self.snake = [(mid_x, mid_y), (mid_x - 1, mid_y), (mid_x - 2, mid_y)]
        self.dx, self.dy = 0, 0      # not moving until first key press
        self.next_dx, self.next_dy = 1, 0
        self.food = self.spawn_food()
        self.score = 0
        self.speed = SPEED
        self.alive = True
        self.started = False
        self.flash_count = 0
        self.score_var.set('Score: 0  |  Press any arrow key to start  |  R = restart')
        self.draw()
        self.root.after(self.speed, self.tick)

    def spawn_food(self):
        """Pick a random empty cell that isn't part of the snake."""
        while True:
            pos = (random.randint(1, COLS - 2), random.randint(1, ROWS - 2))
            if pos not in self.snake:
                return pos

    def set_dir(self, dx, dy):
        """Queue the next direction. Prevent 180-degree reversal."""
        if not self.alive:
            return
        # Ignore if it would reverse direction
        if (dx, dy) == (-self.dx, -self.dy) and self.started:
            return
        self.next_dx, self.next_dy = dx, dy
        if not self.started:
            self.started = True

    def tick(self):
        """Main game loop — called every SPEED milliseconds."""
        if not self.alive:
            return

        if not self.started:
            # Not started yet — just redraw and wait
            self.root.after(self.speed, self.tick)
            return

        # Apply queued direction
        self.dx, self.dy = self.next_dx, self.next_dy

        # Calculate new head position
        hx, hy = self.snake[0]
        new_head = (hx + self.dx, hy + self.dy)

        # ── CHECKPOINT 5: Collision checks ─────────────────────────────────
        nx, ny = new_head
        # Wall collision
        if nx < 0 or nx >= COLS or ny < 0 or ny >= ROWS:
            self.die()
            return
        # Self collision
        if new_head in self.snake:
            self.die()
            return

        # Move snake forward
        self.snake.insert(0, new_head)

        # ── CHECKPOINT 4: Eating food ───────────────────────────────────────
        if new_head == self.food:
            self.score += 10
            self.food = self.spawn_food()
            # Speed up slightly every 50 points (min 60ms)
            self.speed = max(60, self.speed - 2)
            self.score_var.set(f'Score: {self.score}  |  R = restart')
        else:
            self.snake.pop()   # Remove tail

        self.draw()
        self.root.after(self.speed, self.tick)

    def die(self):
        """Handle death — flash the screen red, show game over."""
        self.alive = False
        self.flash_count = 0
        self.score_var.set(f'  GAME OVER!  Score: {self.score}  |  Press R to restart  ')
        self.flash_red()

    def flash_red(self):
        """Flash the canvas red 4 times."""
        if self.flash_count >= 6:
            # Done flashing — show final state with message
            self.draw()
            self.canvas.create_text(W // 2, H // 2 - 20,
                text='GAME OVER', fill='#ff4444',
                font=('Courier', 36, 'bold'))
            self.canvas.create_text(W // 2, H // 2 + 24,
                text=f'Score: {self.score}', fill=TEXT_COLOUR,
                font=('Courier', 18))
            self.canvas.create_text(W // 2, H // 2 + 58,
                text='Press R to play again', fill='#8b949e',
                font=('Courier', 12))
            return

        colour = DEAD_COLOUR if self.flash_count % 2 == 0 else BG_COLOUR
        self.canvas.configure(bg=colour)
        self.flash_count += 1
        self.root.after(120, self.flash_red)

    def draw(self):
        """Redraw the entire game state."""
        self.canvas.configure(bg=BG_COLOUR)
        self.canvas.delete('all')

        # Draw subtle grid lines (optional — comment out if too busy)
        # for x in range(0, W, CELL):
        #     self.canvas.create_line(x, 0, x, H, fill='#161b22', width=1)
        # for y in range(0, H, CELL):
        #     self.canvas.create_line(0, y, W, y, fill='#161b22', width=1)

        # Draw food — bright red square with inner highlight
        fx, fy = self.food
        self.canvas.create_rectangle(
            fx * CELL + 2, fy * CELL + 2,
            fx * CELL + CELL - 2, fy * CELL + CELL - 2,
            fill=FOOD_COLOUR, outline='#ff8888', width=1)

        # Draw snake body (drawn back-to-front so head is on top)
        for i, (sx, sy) in enumerate(reversed(self.snake)):
            idx = len(self.snake) - 1 - i
            colour = HEAD_COLOUR if idx == 0 else BODY_COLOUR
            # Slightly rounded look — 3px padding
            pad = 1 if idx == 0 else 3
            self.canvas.create_rectangle(
                sx * CELL + pad, sy * CELL + pad,
                sx * CELL + CELL - pad, sy * CELL + CELL - pad,
                fill=colour, outline='', width=0)

        # Draw "waiting to start" hint
        if not self.started and self.alive:
            self.canvas.create_text(W // 2, H // 2,
                text='Press an arrow key to start!',
                fill='#ff9800', font=('Courier', 14, 'bold'))

def main():
    root = tk.Tk()
    game = SnakeGame(root)
    root.mainloop()

if __name__ == '__main__':
    main()
