# ─── Tic Tac Toe vs AI — Python Starter ─────────────────────────────────────
# Language: Python 3
# Run: python3 main.py
#
# CHECKPOINT 1: Print the empty board
# CHECKPOINT 2: Accept player input and place X
# CHECKPOINT 3: Check for win conditions
# CHECKPOINT 4: AI places O (random empty cell)
# CHECKPOINT 5: Play-again loop

import random

# ─── CHECKPOINT 1: Board as a list ─────────────────────────────────────────
board = [' '] * 9  # 9 cells, indexed 1-9 for the player

WIN_LINES = [
    [0,1,2],[3,4,5],[6,7,8],  # rows
    [0,3,6],[1,4,7],[2,5,8],  # cols
    [0,4,8],[2,4,6]           # diagonals
]

def print_board(b):
    """Print the 3x3 board to the console."""
    print()
    for row in range(3):
        cells = b[row*3 : row*3+3]
        print(f" {cells[0]} | {cells[1]} | {cells[2]} ")
        if row < 2:
            print("---+---+---")
    print()
    # Also print the position guide on first call
    print(" Position guide:")
    for row in range(3):
        nums = [str(row*3+i+1) for i in range(3)]
        print(f"  {nums[0]}  |  {nums[1]}  |  {nums[2]} ")
        if row < 2:
            print(" ----+-----+---- ")
    print()

# ─── CHECKPOINT 3: Check for winner ────────────────────────────────────────
def check_winner(b):
    for line in WIN_LINES:
        a, c, d = line
        if b[a] != ' ' and b[a] == b[c] == b[d]:
            return b[a]
    if ' ' not in b:
        return 'draw'
    return None

# ─── CHECKPOINT 4: AI move ──────────────────────────────────────────────────
def ai_move(b):
    """AI picks a move. First tries to win, then block, then random."""
    # Try to win
    for i in range(9):
        if b[i] == ' ':
            b[i] = 'O'
            if check_winner(b) == 'O':
                return i
            b[i] = ' '
    # Try to block player
    for i in range(9):
        if b[i] == ' ':
            b[i] = 'X'
            if check_winner(b) == 'X':
                b[i] = ' '
                return i
            b[i] = ' '
    # Take center if free
    if b[4] == ' ':
        return 4
    # Random empty cell
    empty = [i for i, v in enumerate(b) if v == ' ']
    return random.choice(empty) if empty else None

# ─── CHECKPOINT 2: Get player input ────────────────────────────────────────
def get_player_move(b):
    while True:
        try:
            move = int(input("Enter your move (1-9): ")) - 1
            if 0 <= move <= 8 and b[move] == ' ':
                return move
            else:
                print("❌ Invalid move. Try again.")
        except ValueError:
            print("❌ Please enter a number 1-9.")

# ─── CHECKPOINT 5: Main game loop ───────────────────────────────────────────
def play_game():
    global board
    board = [' '] * 9
    print("\n🎮 Welcome to Tic Tac Toe!")
    print("You are X, AI is O.")
    print_board(board)

    while True:
        # Player turn
        move = get_player_move(board)
        board[move] = 'X'
        print_board(board)
        result = check_winner(board)
        if result:
            if result == 'X': print("🎉 You win! Great job!")
            elif result == 'draw': print("🤝 It's a draw!")
            return

        # AI turn
        print("🤖 AI is thinking...")
        ai = ai_move(board)
        if ai is not None:
            board[ai] = 'O'
            print(f"AI placed O at position {ai + 1}")
            print_board(board)
        result = check_winner(board)
        if result:
            if result == 'O': print("🤖 AI wins! Try again!")
            elif result == 'draw': print("🤝 It's a draw!")
            return

# ─── Entry point ───────────────────────────────────────────────────────────
if __name__ == '__main__':
    while True:
        play_game()
        again = input("\nPlay again? (y/n): ").strip().lower()
        if again != 'y':
            print("Thanks for playing! 👋")
            break
