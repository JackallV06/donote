"""Base do gerador de telas do DoNote: tokens, CSS, ícones, peças comuns e escrita dos arquivos."""
import os, html
from tokens import LIGHT, DARK

TARGET = "dc"  # "dc" (canvas) ou "html" (render local)

FONT_LINK = ('<link href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;500;600;700'
             '&amp;family=Literata:ital,opsz,wght@0,7..72,400;0,7..72,600;0,7..72,700;1,7..72,400'
             '&amp;family=JetBrains+Mono:wght@400&amp;display=swap" rel="stylesheet">')

FONTDIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fonts", "node_modules", "@fontsource")
LOCAL_FONTS = "".join(
    f"@font-face{{font-family:'{fam}';font-style:{st};font-weight:{w};src:url('file://{FONTDIR}/{pkg}/files/{pkg}-latin-{w}-{st}.woff2') format('woff2')}}"
    for fam, pkg, ws, st in [
        ("Hanken Grotesk", "hanken-grotesk", (400, 500, 600, 700), "normal"),
        ("Literata", "literata", (400, 600, 700), "normal"),
        ("Literata", "literata", (400,), "italic"),
        ("JetBrains Mono", "jetbrains-mono", (400,), "normal"),
    ] for w in ws)

CSS = """
*{box-sizing:border-box}body{margin:0}
a{color:var(--accent-text)}a:hover{color:var(--accent-hover)}
button{font:inherit;color:inherit;cursor:pointer;border:0;background:transparent;padding:0;text-align:left}
button:focus-visible,input:focus-visible,textarea:focus-visible,select:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.app{position:relative;display:flex;flex-wrap:wrap;min-height:900px;font-family:'Hanken Grotesk',system-ui,sans-serif;font-size:14px;line-height:1.4;color:var(--text);background:var(--bg-list)}
.row{display:flex;align-items:center;gap:8px}.col{display:flex;flex-direction:column}.grow{flex:1;min-width:0}.ml{margin-left:auto}
.mut{color:var(--text-muted)}.sub{color:var(--text-subtle)}.sm{font-size:12.5px}.xs{font-size:12px}.b{font-weight:600}.acc{color:var(--accent-text)}.wrn{color:var(--warning)}.dgr{color:var(--danger)}
.side{flex:0 0 248px;background:var(--bg-sidebar);padding:12px;display:flex;flex-direction:column;gap:16px}
.tl{display:flex;gap:8px;height:20px;align-items:center;padding:0 4px}.tl i{width:12px;height:12px;border-radius:50%;display:block}
.nav{display:flex;align-items:center;gap:8px;width:100%;height:32px;padding:0 10px;border-radius:8px;font-size:14px}.nav:hover{background:var(--hover)}
.nav.on{background:var(--selected);color:var(--accent-text);font-weight:600}.nav .ic{color:var(--text-muted)}.nav.on .ic{color:var(--accent-text)}
.cnt{margin-left:auto;font-size:13px;color:var(--text-muted);font-weight:400}.sect{display:flex;align-items:center;padding:0 4px 4px 10px;color:var(--text-muted);font-size:12.5px;font-weight:600;height:28px}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:36px;padding:0 14px;border-radius:8px;font-weight:600;font-size:14px;white-space:nowrap}
.pri{background:var(--accent);color:var(--on-accent)}.pri:hover{background:var(--accent-hover)}.sec{background:var(--bg-raised);box-shadow:inset 0 0 0 1px var(--border-strong);color:var(--text)}
.gho{color:var(--text)}.gho:hover{background:var(--hover-list)}.dng{background:var(--danger);color:var(--bg-editor)}.dgo{color:var(--danger);box-shadow:inset 0 0 0 1px var(--danger-border)}
.sm-b{height:30px;padding:0 10px;font-size:13px}.full{width:100%}.dis{opacity:.45;cursor:not-allowed}
.ib{width:32px;height:32px;display:inline-flex;align-items:center;justify-content:center;border-radius:8px;color:var(--text-muted);flex-shrink:0}.ib:hover{background:var(--hover-list)}.ib.on{background:var(--accent-soft);color:var(--accent-text)}
.chip{display:inline-flex;align-items:center;gap:4px;height:24px;padding:0 9px;border-radius:999px;background:var(--chip);font-size:12.5px;color:var(--text-muted);white-space:nowrap}
.chip.add{background:transparent;box-shadow:inset 0 0 0 1px var(--border-strong)}
.kbd{display:inline-flex;align-items:center;height:20px;padding:0 6px;border-radius:5px;box-shadow:inset 0 0 0 1px var(--border-strong);background:var(--bg-raised);color:var(--text-muted);font-size:12px;font-weight:500;font-family:'Hanken Grotesk',sans-serif}
.list{flex:1 1 300px;max-width:340px;border-right:1px solid var(--border);padding:12px 10px;display:flex;flex-direction:column;gap:2px;background:var(--bg-list)}
.lh{display:flex;align-items:center;padding:4px 6px 10px 8px}.lh h2{margin:0;font-size:19px;font-weight:700;letter-spacing:-.01em}
.item{display:flex;flex-direction:column;gap:4px;width:100%;padding:11px 12px;border-radius:10px}.item:hover{background:var(--hover-list)}
.item.on{background:var(--selected);box-shadow:0 0 0 1px var(--selected-ring)}.t{font-weight:600;font-size:15px;line-height:1.3}
.snip{color:var(--text-muted);font-size:13px;line-height:1.45}.meta{display:flex;align-items:center;flex-wrap:wrap;gap:8px;font-size:12px;color:var(--text-muted)}
.cbx{width:14px;height:14px;border:1.5px solid var(--text-muted);border-radius:4px;flex-shrink:0;display:inline-block}
.main{flex:999 1 560px;min-width:0;display:flex;flex-direction:column;background:var(--bg-editor)}
.tb{height:48px;flex-shrink:0;display:flex;align-items:center;gap:6px;padding:0 12px 0 28px;border-bottom:1px solid var(--border);font-size:13px}
.art{flex:1;width:100%;max-width:720px;margin:0 auto;padding:36px 32px 28px}
.h1n{margin:0;font-family:'Literata',Georgia,serif;font-size:34px;font-weight:600;line-height:1.2;letter-spacing:-.01em}
.body{font-family:'Literata',Georgia,serif;font-size:18px;line-height:1.7;margin-top:22px}.body p{margin:0 0 14px}
.body h2,.body .h2{margin:20px 0 6px;font-family:'Hanken Grotesk',sans-serif;font-size:21px;font-weight:700;line-height:1.3}
.body h3{margin:18px 0 4px;font-family:'Hanken Grotesk',sans-serif;font-size:18px;font-weight:700}
.mk{color:var(--text-subtle);font-weight:400}.caret{display:inline-block;width:2px;height:1.15em;background:var(--accent);vertical-align:text-bottom;margin-left:1px}
.code{font-family:'JetBrains Mono',ui-monospace,monospace;font-size:.82em;background:var(--code-bg);padding:1px 6px;border-radius:5px}
.tk{display:flex;align-items:center;gap:10px}.tk input{width:17px;height:17px;margin:0;accent-color:var(--accent)}.tk.done{color:var(--text-muted);text-decoration:line-through}
.status{height:32px;flex-shrink:0;display:flex;align-items:center;gap:20px;padding:0 16px 0 28px;border-top:1px solid var(--border);font-size:12.5px;color:var(--text-muted);background:var(--bg-editor)}
.status span{display:inline-flex;align-items:center;gap:6px}
.lbl{display:block;font-size:13px;font-weight:600;margin-bottom:6px}.help{font-size:12.5px;color:var(--text-muted);line-height:1.45}
.field{display:flex;align-items:center;gap:8px;height:38px;padding:0 6px 0 12px;border-radius:8px;border:1px solid var(--field-border);background:var(--bg-raised);font-size:14px;color:var(--text);width:100%}
.field input{flex:1;min-width:0;border:0;background:transparent;font:inherit;color:inherit;outline:none}.field.foc{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)}.field.err{border-color:var(--danger);box-shadow:0 0 0 3px var(--danger-soft)}
.sel{justify-content:space-between;padding:0 10px 0 12px}
.sw{width:36px;height:20px;border-radius:999px;background:var(--field-border);position:relative;flex-shrink:0}.sw::after{content:"";position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:var(--bg-raised)}
.sw.on{background:var(--accent)}.sw.on::after{left:18px;background:var(--bg-editor)}
.seg{display:inline-flex;padding:2px;border-radius:9px;background:var(--bg-sunken);box-shadow:inset 0 0 0 1px var(--border)}.seg button{height:30px;padding:0 14px;border-radius:7px;font-size:13px;font-weight:500;color:var(--text-muted)}.seg .on{background:var(--bg-raised);color:var(--text);font-weight:600;box-shadow:0 1px 2px rgba(0,0,0,.12)}
.banner{display:flex;align-items:flex-start;gap:10px;padding:11px 14px;border-radius:10px;border:1px solid var(--border);font-size:13.5px;line-height:1.5;background:var(--bg-raised)}
.banner.w{background:var(--warning-soft);border-color:var(--warning-border)}.banner.w>.ic{color:var(--warning)}.banner.e{background:var(--danger-soft);border-color:var(--danger-border)}.banner.e>.ic{color:var(--danger)}
.banner.i>.ic{color:var(--accent-text)}
.pop{background:var(--bg-raised);border-radius:12px;box-shadow:var(--shadow),0 0 0 1px var(--border)}
.menu{padding:6px;min-width:240px}.mi{display:flex;align-items:center;gap:10px;width:100%;height:32px;padding:0 10px;border-radius:7px;font-size:14px}.mi .ic{color:var(--text-muted)}.mi .kbd{margin-left:auto}
.mi.hl{background:var(--accent-soft);color:var(--accent-text)}.mi.hl .ic{color:var(--accent-text)}.mi.d{color:var(--danger)}.mi.d .ic{color:var(--danger)}.msep{height:1px;background:var(--border);margin:6px 4px}
.dlg{background:var(--bg-raised);border-radius:14px;box-shadow:var(--shadow),0 0 0 1px var(--border);padding:24px;width:440px}.dlg h2{margin:0 0 8px;font-size:18px;font-weight:700}.dlg p{margin:0 0 16px;color:var(--text-muted);line-height:1.5}
.acts{display:flex;justify-content:flex-end;gap:8px;margin-top:20px}
.cap{font-size:13px;font-weight:600;color:var(--text-muted);margin:0 0 10px}
.ob{min-height:100vh;display:flex;flex-direction:column;align-items:center;padding:20px 24px 40px;font-family:'Hanken Grotesk',system-ui,sans-serif;font-size:14px;line-height:1.45;color:var(--text);background:var(--bg-list)}
.obc{width:560px;max-width:100%;background:var(--bg-raised);border:1px solid var(--border);border-radius:16px;padding:36px 40px 28px;margin-top:28px}
.obc h1{margin:0 0 10px;font-size:26px;font-weight:700;letter-spacing:-.015em;line-height:1.2}.obc>p{margin:0 0 22px;color:var(--text-muted);font-size:15px;line-height:1.55}
.steps{display:flex;gap:6px;width:560px;max-width:100%;margin-top:40px}.steps i{flex:1;height:4px;border-radius:2px;background:var(--border-strong);display:block}.steps i.on{background:var(--accent)}
.opt{display:flex;gap:12px;width:100%;padding:14px 16px;border-radius:12px;box-shadow:inset 0 0 0 1px var(--border-strong);background:var(--bg-raised)}.opt.on{box-shadow:inset 0 0 0 2px var(--accent);background:var(--accent-soft)}
.radio{width:18px;height:18px;border-radius:50%;box-shadow:inset 0 0 0 1.5px var(--field-border);flex-shrink:0;margin-top:2px;background:var(--bg-raised)}.radio.on{box-shadow:inset 0 0 0 5px var(--accent)}
.set{display:flex;align-items:center;gap:16px;padding:14px 0;border-bottom:1px solid var(--border)}.set:last-child{border-bottom:0}.set .grow .b{font-size:14px}
.grp{background:var(--bg-raised);border:1px solid var(--border);border-radius:12px;padding:2px 18px;margin-bottom:22px}.gt{font-size:13px;font-weight:700;margin:0 0 8px 2px}
.toast{display:flex;align-items:center;gap:12px;padding:10px 10px 10px 14px;border-radius:10px;background:var(--text);color:var(--bg-editor);font-size:13.5px;box-shadow:var(--shadow)}
.toast .btn{height:28px;padding:0 10px;font-size:13px;color:var(--bg-editor)}
.spin{width:14px;height:14px;border-radius:50%;border:2px solid var(--border-strong);border-top-color:var(--accent);display:inline-block;flex-shrink:0}
.bar{height:6px;border-radius:3px;background:var(--border);overflow:hidden}.bar i{display:block;height:100%;background:var(--accent);border-radius:3px}
mark{background:var(--mark);color:inherit;border-radius:3px;padding:0 1px}
.sheet{min-height:100vh;padding:48px 56px;font-family:'Hanken Grotesk',system-ui,sans-serif;font-size:14px;line-height:1.45;color:var(--text);background:var(--bg-list)}
.sheet h1{margin:0 0 6px;font-size:28px;font-weight:700;letter-spacing:-.015em}.sheet>p{margin:0 0 32px;color:var(--text-muted);max-width:760px}
"""

ICONS = {
 "plus": '<path d="M8 3v10M3 8h10"/>',
 "search": '<circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5 14 14"/>',
 "file": '<path d="M4 2.5h5l3 3v8H4z"/><path d="M9 2.5v3h3M6 8.5h4M6 11h3"/>',
 "check-square": '<path d="M3 3h10v10H3z"/><path d="M5.5 8l2 2 3.5-4"/>',
 "trash": '<path d="M3 4.5h10M6 4.5V3h4v1.5M4.5 4.5l.7 9h5.6l.7-9"/>',
 "folder": '<path d="M2 4.5h4l1.5 1.5H14v7H2z"/>',
 "folder-plus": '<path d="M2 4.5h4l1.5 1.5H14v7H2z"/><path d="M8 7.5v4M6 9.5h4"/>',
 "chev-d": '<path d="M4 6l4 4 4-4"/>', "chev-r": '<path d="M6 4l4 4-4 4"/>', "chev-l": '<path d="M10 4L6 8l4 4"/>',
 "tag": '<path d="M2.5 2.5h5l6 6-5 5-6-6z"/><circle cx="5.5" cy="5.5" r="1"/>',
 "bell": '<path d="M4 11V7a4 4 0 0 1 8 0v4l1 1.5H3z"/><path d="M6.5 14h3"/>',
 "clip": '<path d="M11.5 6 6.7 10.8a1.5 1.5 0 0 0 2.1 2.1l4.6-4.6a3 3 0 0 0-4.2-4.2L4.6 8.7a4.5 4.5 0 0 0 6.4 6.4"/>',
 "history": '<path d="M2.6 8a5.4 5.4 0 1 0 1.6-3.8"/><path d="M2.5 2.8v2.7h2.7M8 5.3V8l1.9 1.3"/>',
 "dots": '<circle cx="3.5" cy="8" r=".9"/><circle cx="8" cy="8" r=".9"/><circle cx="12.5" cy="8" r=".9"/>',
 "lock": '<path d="M4 7h8v6.5H4z"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/>',
 "cloud-check": '<path d="M4.5 12.5h7a3 3 0 0 0 .3-6A4 4 0 0 0 4.2 7.5a2.5 2.5 0 0 0 .3 5z"/><path d="M6.3 9.5l1.3 1.3 2.3-2.5"/>',
 "cloud": '<path d="M4.5 12.5h7a3 3 0 0 0 .3-6A4 4 0 0 0 4.2 7.5a2.5 2.5 0 0 0 .3 5z"/>',
 "cloud-off": '<path d="M4.5 12.5h7a3 3 0 0 0 .3-6A4 4 0 0 0 4.2 7.5a2.5 2.5 0 0 0 .3 5z"/><path d="M2.5 2.5l11 11"/>',
 "cloud-up": '<path d="M4.5 12.5h7a3 3 0 0 0 .3-6A4 4 0 0 0 4.2 7.5a2.5 2.5 0 0 0 .3 5z"/><path d="M8 11V7.5M6.5 9 8 7.5 9.5 9"/>',
 "alert": '<path d="M8 2.5l6 10.5H2z"/><path d="M8 6.5v3M8 11.3v.2"/>',
 "shield": '<path d="M8 2l5 2v4c0 3-2.2 5-5 6-2.8-1-5-3-5-6V4z"/><path d="M8 5.5v3.2M8 10.6v.2"/>',
 "key": '<circle cx="5.5" cy="10.5" r="2.5"/><path d="M7.3 8.7 13 3M11 5l1.5 1.5"/>',
 "server": '<path d="M2.5 3h11v4h-11zM2.5 9h11v4h-11z"/><path d="M5 5h.1M5 11h.1"/>',
 "x": '<path d="M4 4l8 8M12 4l-8 8"/>',
 "copy": '<path d="M5.5 5.5h7v8h-7z"/><path d="M3.5 10.5v-8h7"/>',
 "check": '<path d="M3.5 8.5l3 3 6-7"/>',
 "download": '<path d="M8 2.5v8M5 7.5l3 3 3-3M3 13.5h10"/>',
 "upload": '<path d="M8 10.5v-8M5 5.5l3-3 3 3M3 13.5h10"/>',
 "restore": '<path d="M3 8a5 5 0 1 0 1.5-3.6"/><path d="M3 2.5v3h3"/>',
 "gear": '<circle cx="8" cy="8" r="2.2"/><path d="M8 1.8v1.8M8 12.4v1.8M1.8 8h1.8M12.4 8h1.8M3.6 3.6l1.3 1.3M11.1 11.1l1.3 1.3M3.6 12.4l1.3-1.3M11.1 4.9l1.3-1.3"/>',
 "calendar": '<path d="M2.5 4h11v9.5h-11zM2.5 7h11"/><path d="M5.5 2.5v3M10.5 2.5v3"/>',
 "sort": '<path d="M4 3v10M2 11l2 2 2-2M9 4h5M9 8h4M9 12h3"/>',
 "monitor": '<path d="M2 3h12v8H2zM6 14h4M8 11v3"/>',
 "sun": '<circle cx="8" cy="8" r="3"/><path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1"/>',
 "moon": '<path d="M13 9.5A5.5 5.5 0 1 1 6.5 3a4.5 4.5 0 0 0 6.5 6.5z"/>',
 "info": '<circle cx="8" cy="8" r="6"/><path d="M8 7.3v3.7M8 5v.2"/>',
 "arrow-l": '<path d="M13 8H3M7 4L3 8l4 4"/>',
 "link": '<path d="M6.5 9.5l3-3"/><path d="M7 4.5l1-1a3 3 0 0 1 4.2 4.2l-1 1M9 11.5l-1 1a3 3 0 0 1-4.2-4.2l1-1"/>',
 "image": '<path d="M2.5 3h11v10h-11z"/><circle cx="6" cy="6.5" r="1.2"/><path d="M13.5 10.5 10 7l-6 6"/>',
 "user": '<circle cx="8" cy="5.5" r="2.5"/><path d="M3 13.5a5 5 0 0 1 10 0"/>',
 "logout": '<path d="M6 13.5H3v-11h3M10 11l3-3-3-3M13 8H6.5"/>',
 "type": '<path d="M3 4.5V3h10v1.5M8 3v10M6 13h4"/>',
 "pen": '<path d="M10.5 2.5l3 3-8 8H2.5v-3z"/>',
 "sliders": '<path d="M3 4h10M3 8h10M3 12h10"/><circle cx="6" cy="4" r="1.3"/><circle cx="10.5" cy="8" r="1.3"/><circle cx="5" cy="12" r="1.3"/>',
 "refresh": '<path d="M13 8a5 5 0 1 1-1.5-3.6"/><path d="M13 2.5v3h-3"/>',
 "minus": '<path d="M3.5 8h9"/>',
 "columns": '<path d="M2.5 3h11v10h-11zM8 3v10"/>',
 "eye": '<path d="M1.5 8s2.5-4.5 6.5-4.5S14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z"/><circle cx="8" cy="8" r="2"/>',
 "book": '<path d="M2.5 3.5h4a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 0-1.5-1.5h-4zM13.5 3.5h-4A1.5 1.5 0 0 0 8 5v8a1.5 1.5 0 0 1 1.5-1.5h4z"/>',
 "move": '<path d="M2 4.5h4l1.5 1.5H14v7H2z"/><path d="M6.5 9.5h4M9 8l1.5 1.5L9 11"/>',
 "dup": '<path d="M5.5 5.5h7v8h-7z"/><path d="M3.5 10.5v-8h7"/><path d="M9 8v3M7.5 9.5h3"/>',
 "pdf": '<path d="M4 2.5h5l3 3v8H4z"/><path d="M9 2.5v3h3"/><path d="M5.8 11.5h4.4"/>',
 "zip": '<path d="M4 2.5h5l3 3v8H4z"/><path d="M7 4v1M7 6v1M7 8v1.5"/>',
 "focus": '<path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10"/>',
 "merge": '<path d="M4 2.5v3a3 3 0 0 0 3 3h5M10 6.5l2 2-2 2M4 13.5v-5"/>',
 "pencil-line": '<path d="M10.5 2.5l3 3-8 8H2.5v-3zM9 13.5h4.5"/>',
}

def _fix_svg(s):
    # Garante fechamento explícito dos elementos SVG (o formato exige elementos fechados).
    import re
    s = re.sub(r'<(path|circle)([^>]*?)/>', r'<\1\2></\1>', s)
    return s

def ic(name, size=16, sw=1.5, cls="ic", style=""):
    filled = name == "dots"
    attrs = 'fill="currentColor" stroke="none"' if filled else f'fill="none" stroke="currentColor" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round"'
    st = f' style="{style}"' if style else ""
    return _fix_svg(f'<svg class="{cls}" width="{size}" height="{size}" viewBox="0 0 16 16" {attrs} aria-hidden="true"{st}>{ICONS[name]}</svg>')

def checked():
    return 'defaultChecked="{{ true }}"' if TARGET == "dc" else "checked"

def val(text):
    t = html.escape(text, quote=True)
    return f'defaultValue="{t}"' if TARGET == "dc" else f'value="{t}"'

def logo(size=22, bg="var(--bg-sidebar)"):
    return (f'<svg width="{size}" height="{size}" viewBox="0 0 22 22" aria-hidden="true">'
            f'<path d="M4 2.5h9.5l4.5 4.5v12.5H4z" fill="var(--accent)"></path>'
            f'<path d="M13.5 2.5V7H18" fill="none" stroke="{bg}" stroke-width="1.5"></path></svg>')

def traffic():
    return '<div class="tl" aria-hidden="true"><i style="background:#FF5F57"></i><i style="background:#FEBC2E"></i><i style="background:#28C840"></i></div>'

# ---------- peças do app principal ----------

def sidebar(sel="DoNote"):
    def nav(label, icon_name=None, count="", on=False, indent=0, chev=None, extra=""):
        cls = "nav on" if on else "nav"
        pad = f' style="padding-left:{10 + indent}px"' if indent else ""
        cur = ' aria-current="true"' if on else ""
        ch = ""
        if chev:
            ch = ic("chev-d" if chev == "d" else "chev-r", 12, 2, style="color:var(--text-muted)")
        elif indent:
            ch = ""
        ico = ic(icon_name) if icon_name else ""
        c = f'<span class="cnt">{count}</span>' if count else ""
        return f'<button class="{cls}"{pad}{cur}>{ch}{ico}{label}{extra}{c}</button>'
    t = '<span class="cnt wrn b">1 vencida</span>'
    out = [f'<nav class="side" aria-label="Navegação">', traffic(),
      '<div class="col" style="gap:8px">',
      f'<button class="btn pri full" style="justify-content:flex-start">{ic("plus",16,1.8)}Nova nota<span class="ml" style="font-weight:500;opacity:.85">⌘N</span></button>',
      f'<button class="btn sec full" style="justify-content:flex-start;font-weight:500;color:var(--text-muted);background:var(--bg-list)">{ic("search")}Buscar<span class="kbd ml">⌘K</span></button>',
      '</div>',
      '<div class="col" style="gap:1px">',
      nav("Todas as notas", "file", "128", sel == "Todas"),
      nav("Tarefas", "check-square", "", sel == "Tarefas", extra=t),
      nav("Lixeira", "trash", "3", sel == "Lixeira"),
      '</div>',
      '<div class="col" style="gap:1px">',
      f'<div class="sect">Cadernos<button class="ib ml" style="width:28px;height:28px" aria-label="Novo caderno">{ic("plus",14,1.8)}</button></div>',
      nav("Pessoal", None, "41", chev="d"),
      nav("Casa", None, "12", sel == "Casa", indent=18),
      nav("Viagens", None, "9", indent=18),
      nav("Receitas", None, "20", indent=18),
      nav("Estudos", None, "23", chev="r"),
      nav("Projetos", None, "18", chev="d"),
      nav("DoNote", None, "6", sel == "DoNote", indent=18),
      nav("Leituras", None, "14", chev="r"),
      '</div>',
      '<div class="col" style="gap:6px">',
      '<div class="sect" style="height:22px">Tags</div>',
      '<div class="row" style="flex-wrap:wrap;gap:6px;padding:0 8px">',
      *[f'<button class="chip" style="height:26px;background:var(--bg-list)">{t_}</button>' for t_ in ["ideias", "revisar", "finanças", "casa", "leitura"]],
      '</div></div>',
      '<div class="row" style="margin-top:auto;gap:4px;padding:8px 6px 4px 10px;border-top:1px solid var(--border)">',
      f'<div class="grow"><div class="b" style="font-size:13px">nuvem.exemplo.com.br</div><div class="xs mut">Pasta DoNote</div></div>',
      f'<button class="ib" aria-label="Configurações (⌘,)">{ic("gear")}</button>',
      f'<button class="ib" aria-label="Trancar o cofre (⌘L)">{ic("lock")}</button>',
      '</div></nav>']
    return "".join(out)

NOTES = [
 dict(t="Ideias para o DoNote", s="Um app de notas que não deixa rastro legível no computador do trabalho. Tudo fica no meu Nextcloud…", m=["17:20", ("chip", "ideias")]),
 dict(t="Formato do cofre", s="Cada nota vira um arquivo criptografado com nome aleatório. O caderno fica dentro da nota.", m=["16:02"]),
 dict(t="Testar Login Flow v2", s="Abrir o navegador, aprovar o acesso e receber a senha de aplicativo.", m=[("due", "Amanhã, 09:00")], task=True),
 dict(t="Atalhos de teclado", s="⌘K abre a paleta, ⌘N cria nota, ⌘P vai direto para uma nota pelo título.", m=["Ontem"]),
 dict(t="Referências de interface", s="O que funciona no Bear, no Things e no Obsidian, e o que evitar.", m=["12 dez.", ("chip", "revisar")]),
 dict(t="Revisar plano de backup", s="Conferir a retenção de versões no Nextcloud e guardar a chave de recuperação.", m=[("late", "Venceu ontem")], task=True),
]

def note_item(n, on=False):
    cls = "item on" if on else "item"
    cur = ' aria-current="true"' if on else ""
    title = n["t"]
    if n.get("task"):
        title = f'<span class="row" style="gap:8px"><span class="cbx"></span>{title}</span>'
    meta = []
    for m in n.get("m", []):
        if isinstance(m, tuple):
            k, v = m
            if k == "chip":
                meta.append(f'<span class="chip" style="height:20px;padding:0 8px;font-size:12px">{v}</span>')
            elif k == "due":
                meta.append(f'<span class="row wrn b" style="gap:4px">{ic("bell",13,1.6)}{v}</span>')
            elif k == "late":
                meta.append(f'<span class="row dgr b" style="gap:4px">{ic("bell",13,1.6)}{v}</span>')
            elif k == "txt":
                meta.append(f'<span>{v}</span>')
        else:
            meta.append(f'<span>{m}</span>')
    return (f'<button class="{cls}"{cur}><span class="t">{title}</span><span class="snip">{n["s"]}</span>'
            f'<span class="meta">{"".join(meta)}</span></button>')

def notelist(title="DoNote", sub="Em Projetos, 6 notas", sel=0, notes=None, head_extra=""):
    notes = notes if notes is not None else NOTES
    items = "".join(note_item(n, i == sel) for i, n in enumerate(notes))
    return (f'<section class="list" aria-label="Notas">'
            f'<div class="lh"><div class="grow"><h2>{title}</h2><div class="sm mut">{sub}</div></div>'
            f'<button class="ib" aria-label="Ordenar notas">{ic("sort")}</button></div>{head_extra}{items}</section>')

def toolbar(crumb=("Projetos", "DoNote"), on=None, extra_left=""):
    btns = [("check-square", "Transformar em tarefa (⌘⇧T)"), ("bell", "Definir lembrete (⌘⇧L)"),
            ("clip", "Anexar arquivo (⌘⇧A)"), ("history", "Histórico de versões (⌘⇧H)"), ("dots", "Mais ações")]
    parts = []
    for n, l in btns:
        if on == n:
            parts.append(f'<button class="ib on" aria-label="{l}" aria-pressed="true">{ic(n,17)}</button>')
        else:
            parts.append(f'<button class="ib" aria-label="{l}">{ic(n,17)}</button>')
    b = "".join(parts)
    cr = f'<span class="mut">{crumb[0]}</span><span aria-hidden="true" class="sub">/</span><span class="b">{crumb[1]}</span>' if crumb else ""
    return f'<div class="tb">{cr}{extra_left}<div class="row ml" style="gap:2px">{b}</div></div>'

def statusbar(kind="saved", right=True):
    lock = f'<span>{ic("lock",14)}Cofre aberto</span>'
    states = {
     "saved": f'<span class="acc b">{ic("cloud-check",15)}Salvo no Nextcloud há 3 s</span>',
     "saving": f'<span><i class="spin" style="width:12px;height:12px"></i>Salvando…</span>',
     "pending": f'<span class="wrn b">{ic("cloud-off",15)}2 alterações aguardando envio</span>',
     "unsafe": f'<span class="wrn b">{ic("shield",15)}Rede insegura para o DoNote</span>',
     "login": f'<span class="dgr b">{ic("user",15)}Entre de novo para salvar</span>',
     "full": f'<span class="dgr b">{ic("alert",15)}Nextcloud sem espaço</span>',
     "index": f'<span>{ic("search",14)}Indexando 340 de 1.000 notas</span>',
     "sending": f'<span>{ic("cloud-up",15)}Enviando 2 alterações guardadas…</span>',
    }
    r = '<span class="ml">Tranca em 14 min</span><span>128 notas</span>' if right else ""
    return f'<footer class="status" role="status">{lock}{states[kind]}{r}</footer>'

def tasks_html(items):
    out = []
    for label, done in items:
        c = checked() if done else ""
        cls = "tk done" if done else "tk"
        out.append(f'<label class="{cls}"><input type="checkbox" {c}>{label}</label>')
    return '<div class="col" style="gap:2px;margin-bottom:14px">' + "".join(out) + '</div>'

def note_header(title, tags=("ideias", "projeto"), edited="Editado há 2 min", extra=""):
    chips = "".join(f'<span class="chip">{t}</span>' for t in tags)
    return (f'<h1 class="h1n">{title}</h1>{extra}<div class="row" style="flex-wrap:wrap;gap:6px;margin-top:12px">{chips}'
            f'<button class="chip add">Adicionar tag</button><span class="ml sm mut">{edited}</span></div>')

def ideias_body(active_line=True, figure=True):
    act = ('<div class="h2" style="display:flex;align-items:center"><span class="mk" style="margin-right:6px">##</span>Atalhos<span class="caret"></span></div>'
           if active_line else '<h2>Atalhos</h2>')
    fig = ""
    if figure:
        fig = (f'<figure style="margin:16px 0 0"><div role="img" aria-label="Esboço da tela anexado à nota" style="height:124px;padding:14px;display:flex;gap:10px;border:1px solid var(--border);border-radius:10px;background:var(--bg-list)">'
               '<div style="flex:0 0 18%;border-radius:6px;background:var(--bg-sidebar)"></div>'
               '<div style="flex:0 0 26%;display:flex;flex-direction:column;gap:8px"><div style="height:24px;border-radius:6px;background:var(--bg-editor)"></div><div style="height:24px;border-radius:6px;background:var(--bg-sidebar)"></div><div style="height:24px;border-radius:6px;background:var(--bg-sidebar)"></div></div>'
               '<div style="flex:1;border-radius:6px;background:var(--bg-editor);padding:12px;display:flex;flex-direction:column;gap:8px"><div style="width:55%;height:10px;border-radius:3px;background:var(--border-strong)"></div><div style="width:90%;height:6px;border-radius:3px;background:var(--border)"></div><div style="width:80%;height:6px;border-radius:3px;background:var(--border)"></div></div></div>'
               f'<figcaption class="row sm mut" style="gap:6px;margin-top:8px;font-family:\'Hanken Grotesk\',sans-serif">{ic("image",13)}esboço-da-tela.png, 240 KB</figcaption></figure>')
    return ('<div class="body"><p>Um app de notas que <strong>não deixa rastro legível</strong> no computador do trabalho. Tudo fica no meu Nextcloud, criptografado, e some da memória quando eu fecho o app.</p>'
            '<h2>O que não pode faltar</h2>'
            + tasks_html([("Cadernos, tags e busca", True), ("Markdown com prévia ao vivo", True), ("Tarefas com prazo e lembrete", False), ("Histórico de versões", False)])
            + act + '<p>Use <span class="code">⌘K</span> para qualquer comando e <span class="code">⌘P</span> para ir direto a uma nota.</p>' + fig + '</div>')

def app_frame(*parts, overlay=""):
    return f'<div class="app">{"".join(parts)}{overlay}</div>'

def main_area(toolbar_html, inner, status_html, extra_top=""):
    return f'<main class="main">{toolbar_html}{extra_top}{inner}{status_html}</main>'

# ---------- escrita ----------

def root_vars(theme):
    T = LIGHT if theme == "light" else DARK
    return ":root{" + ";".join(f"--{k}:{v}" for k, v in T.items()) + "}"

def write(name, title, w, h, theme, body_fn, outdir_dc, outdir_html):
    global TARGET
    for target in ("dc", "html"):
        TARGET = target
        body = _fix_svg(body_fn())
        css = root_vars(theme) + CSS.replace("\n", "")
        if target == "dc":
            doc = f"""<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>{html.escape(title)}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
{FONT_LINK}
<style>{css}</style>
</helmet>
{body}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{w},"height":{h}}}}}'>
class Component extends DCLogic {{
renderVals() {{
return {{}};
}}
}}
</script>
</body>
</html>
"""
            path = os.path.join(outdir_dc, name + ".dc.html")
        else:
            doc = f"""<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>{html.escape(title)}</title>
<style>{LOCAL_FONTS}{css}</style></head><body style="width:{w}px">{body}</body></html>
"""
            path = os.path.join(outdir_html, name + ".html")
        with open(path, "w") as f:
            f.write(doc)
