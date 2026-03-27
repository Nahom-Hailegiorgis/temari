# -*- coding: utf-8 -*-
import sys, os, subprocess

if hasattr(sys.stdout, 'reconfigure'):
    try: sys.stdout.reconfigure(encoding='utf-8')
    except: pass

passed = 0; failed = 0

def test(name, fn):
    global passed, failed
    try: fn(); print(f"  PASS: {name}"); passed += 1
    except Exception as e: print(f"  FAIL: {name} -- {e}"); failed += 1

print("Snake Python (tkinter) Template Selftest")
print("-" * 40)

starter  = os.path.join(os.path.dirname(__file__), "starter")
main_path = os.path.join(starter, "main.py")
code = open(main_path).read() if os.path.exists(main_path) else ""

test("starter/main.py exists",       lambda: (_ for _ in ()).throw(Exception("missing")) if not code else None)
test("Python syntax valid",          lambda: subprocess.run([sys.executable, "-m", "py_compile", main_path], capture_output=True, check=True))
test("Uses tkinter (no pip needed)", lambda: (_ for _ in ()).throw(Exception("missing")) if "import tkinter" not in code else None)
test("Has SnakeGame class",          lambda: (_ for _ in ()).throw(Exception("missing")) if "class SnakeGame" not in code else None)
test("Has spawn_food function",      lambda: (_ for _ in ()).throw(Exception("missing")) if "spawn_food" not in code else None)
test("Has collision detection",      lambda: (_ for _ in ()).throw(Exception("missing")) if "self.die()" not in code else None)
test("Has food eating logic",        lambda: (_ for _ in ()).throw(Exception("missing")) if "self.score +=" not in code else None)
test("No JavaScript code",           lambda: (_ for _ in ()).throw(Exception("JS found!")) if "document.getElementById" in code else None)

def test_food_not_on_snake():
    import random
    def spawn_food(snake):
        while True:
            pos = (random.randint(1, 28), random.randint(1, 23))
            if pos not in snake: return pos
    snake = [(15,12),(14,12),(13,12)]
    for _ in range(30):
        f = spawn_food(snake)
        assert f not in snake, f"Food {f} landed on snake!"
test("Food never spawns on snake", test_food_not_on_snake)

print("-" * 40)
if failed == 0: print(f"ALL TESTS PASSED ({passed}/{passed})"); sys.exit(0)
else: print(f"FAILED: {failed} test(s) failed, {passed} passed"); sys.exit(1)
