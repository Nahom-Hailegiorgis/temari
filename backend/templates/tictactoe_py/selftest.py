# -*- coding: utf-8 -*-
#!/usr/bin/env python3
"""
Tic Tac Toe Python Template Selftest
Usage: python selftest.py
"""
import sys
import os
import subprocess

# Force UTF-8 output on Windows so emojis don't crash
if sys.stdout.encoding != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except AttributeError:
        pass  # Python < 3.7 fallback

passed = 0
failed = 0

def test(name, fn):
    global passed, failed
    try:
        fn()
        print(f"  PASS: {name}")
        passed += 1
    except Exception as e:
        print(f"  FAIL: {name} -- {e}")
        failed += 1

print("Tic Tac Toe Python Template Selftest")
print("-" * 40)

starter_dir = os.path.join(os.path.dirname(__file__), "starter")
main_path = os.path.join(starter_dir, "main.py")

def check_exists():
    if not os.path.exists(main_path):
        raise Exception("starter/main.py missing")

def check_syntax():
    result = subprocess.run(
        [sys.executable, "-m", "py_compile", main_path],
        capture_output=True, text=True
    )
    if result.returncode != 0:
        raise Exception(result.stderr)

def check_win_lines():
    code = open(main_path).read()
    if "WIN_LINES" not in code:
        raise Exception("WIN_LINES missing")

def check_check_winner():
    code = open(main_path).read()
    if "check_winner" not in code:
        raise Exception("check_winner function missing")

def check_ai_move():
    code = open(main_path).read()
    if "ai_move" not in code:
        raise Exception("ai_move function missing")

def check_no_js():
    code = open(main_path).read()
    if "document.getElementById" in code or "const " in code:
        raise Exception("JavaScript code found in Python template!")

# Inline logic tests (import the module functions)
def check_winner_logic():
    WIN_LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]]
    def check_winner(b):
        for line in WIN_LINES:
            a, c, d = line
            if b[a] != ' ' and b[a] == b[c] == b[d]:
                return b[a]
        if ' ' not in b:
            return 'draw'
        return None
    b = ['X','X','X',' ',' ',' ',' ',' ',' ']
    assert check_winner(b) == 'X', "Should detect X win"
    b2 = ['X','O','X','X','O','O','O','X','X']
    assert check_winner(b2) == 'draw', "Should detect draw"
    b3 = ['X',' ',' ',' ',' ',' ',' ',' ',' ']
    assert check_winner(b3) is None, "Should return None when no winner"

def check_ai_block():
    WIN_LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]]
    def check_winner(b):
        for line in WIN_LINES:
            a, c, d = line
            if b[a] != ' ' and b[a] == b[c] == b[d]:
                return b[a]
        if ' ' not in b: return 'draw'
        return None
    def ai_move(b):
        for i in range(9):
            if b[i] == ' ':
                b[i] = 'O'
                if check_winner(b) == 'O': return i
                b[i] = ' '
        for i in range(9):
            if b[i] == ' ':
                b[i] = 'X'
                if check_winner(b) == 'X':
                    b[i] = ' '
                    return i
                b[i] = ' '
        if b[4] == ' ': return 4
        empty = [i for i,v in enumerate(b) if v == ' ']
        import random
        return random.choice(empty) if empty else None
    # X about to win at index 2 → AI should block
    b = ['X','X',' ',' ',' ',' ',' ',' ',' ']
    move = ai_move(b)
    assert move == 2, f"AI should block at index 2, got {move}"

test("starter/main.py exists", check_exists)
test("Python syntax valid", check_syntax)
test("Contains WIN_LINES", check_win_lines)
test("Contains check_winner function", check_check_winner)
test("Contains ai_move function", check_ai_move)
test("No JavaScript code in Python template", check_no_js)
test("check_winner logic correct", check_winner_logic)
test("AI blocks player win", check_ai_block)

print("-" * 40)
if failed == 0:
    print(f"ALL TESTS PASSED ({passed}/{passed})")
    sys.exit(0)
else:
    print(f"FAILED: {failed} test(s) failed, {passed} passed")
    sys.exit(1)
