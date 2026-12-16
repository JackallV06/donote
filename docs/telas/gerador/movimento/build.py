"""Monta o protótipo de movimento num HTML único a partir do CSS e dos ícones do gerador das telas."""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import base
from tokens import LIGHT, DARK

def vars_(d):
    return ";".join(f"--{k}:{v}" for k, v in d.items())

tokens = ":root{" + vars_(LIGHT) + "}\n:root[data-dn=dark]{" + vars_(DARK) + "}"
read = lambda n: open(os.path.join(HERE, n), encoding="utf-8").read()
icons = {k: base._fix_svg(v) for k, v in base.ICONS.items()}
page = read("proto.html")
subs = {
    "__FONT_LINK__": base.FONT_LINK,
    "__TOKENS__": tokens,
    "__BASE_CSS__": base.CSS,
    "__MOTION_CSS__": read("motion.css"),
    "__PROTO_CSS__": read("proto.css"),
    "__LOGO__": base.logo(22, "var(--bg-sidebar)"),
    "__IC_PANEL__": '<svg class="ic" width="17" height="17" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 3h11v10h-11zM6.5 3v10"></path></svg>',
    "__IC_TASK__": base.ic("check-square", 17),
    "__IC_BELL__": base.ic("bell", 17),
    "__IC_CLIP__": base.ic("clip", 17),
    "__IC_HIST__": base.ic("history", 17),
    "__IC_DOTS__": base.ic("dots", 17),
    "__IC_SHIELD__": base.ic("shield", 18),
    "__IC_LOCK__": base.ic("lock", 14),
    "__PROTO_JS__": read("proto.js").replace("__ICONS__", json.dumps(icons, ensure_ascii=False)),
}
for k, v in subs.items():
    assert k in page or k == "__PROTO_JS__" or k in page, k
    page = page.replace(k, v)
left = [t for t in subs if t in page]
assert not left, left
out = os.path.join(HERE, "prototipo.html")
open(out, "w", encoding="utf-8").write(page)
print(out, len(page) // 1024, "KB")
