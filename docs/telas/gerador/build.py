import os, sys, importlib
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import base

OUT_DC = os.path.join(HERE, "out", "dc")
OUT_HTML = os.path.join(HERE, "out", "html")
OUT_PNG = os.path.join(HERE, "out", "png")
for d in (OUT_DC, OUT_HTML, OUT_PNG):
    os.makedirs(d, exist_ok=True)

MODULES = [m for m in sys.argv[1:] if not m.startswith("--")] or ["screens_acesso", "screens_app", "screens_comp", "screens_config"]
only = [a[7:] for a in sys.argv[1:] if a.startswith("--only=")]

ALL = []
for m in MODULES:
    mod = importlib.import_module(m)
    for entry in mod.SCREENS:
        name, title, w, h, fn = entry[:5]
        theme = entry[5] if len(entry) > 5 else "light"
        if only and name not in only:
            continue
        base.write(name, title, w, h, theme, fn, OUT_DC, OUT_HTML)
        ALL.append((name, w, h))

from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(args=["--allow-file-access-from-files"])
    pg = b.new_page()
    for name, w, h in ALL:
        pg.set_viewport_size({"width": w, "height": h})
        pg.goto("file://" + os.path.join(OUT_HTML, name + ".html"))
        pg.wait_for_timeout(150)
        real_h = pg.evaluate("document.body.scrollHeight")
        pg.set_viewport_size({"width": w, "height": max(h, real_h)})
        pg.screenshot(path=os.path.join(OUT_PNG, name + ".png"), full_page=True)
        flag = "  (mais alto que o quadro: %d)" % real_h if real_h > h + 2 else ""
        print(name, w, h, flag)
    b.close()
