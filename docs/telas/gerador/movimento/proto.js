{
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const ICONS = __ICONS__;
ICONS['panel-left'] = '<path d="M2.5 3h11v10h-11zM6.5 3v10"/>';
function ic(n, size = 16, sw = 1.5, cls = 'ic') {
  const b = ICONS[n] || '';
  if (n === 'dots') return `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">${b}</svg>`;
  return `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${b}</svg>`;
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LOGO = (sz = 22) => `<svg width="${sz}" height="${sz}" viewBox="0 0 22 22" aria-hidden="true"><path d="M4 2.5h9.5l4.5 4.5v12.5H4z" fill="var(--accent)"></path><path d="M13.5 2.5V7H18" fill="none" stroke="var(--bg-raised)" stroke-width="1.5"></path></svg>`;
const SPIN = '<i class="spin" style="width:12px;height:12px"></i>';
const CHECK_SVG = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg>';
const SKETCH = `<svg viewBox="0 0 640 200" aria-hidden="true"><rect width="640" height="200" style="fill:var(--bg-list)"/><rect x="16" y="16" width="110" height="168" rx="8" style="fill:var(--bg-sidebar)"/><rect x="138" y="16" width="160" height="40" rx="8" style="fill:var(--bg-editor)"/><rect x="138" y="64" width="160" height="40" rx="8" style="fill:var(--bg-sidebar)"/><rect x="138" y="112" width="160" height="40" rx="8" style="fill:var(--bg-sidebar)"/><rect x="310" y="16" width="314" height="168" rx="8" style="fill:var(--bg-editor)"/><rect x="330" y="38" width="170" height="14" rx="4" style="fill:var(--border-strong)"/><rect x="330" y="66" width="270" height="8" rx="4" style="fill:var(--border)"/><rect x="330" y="84" width="240" height="8" rx="4" style="fill:var(--border)"/><rect x="330" y="102" width="256" height="8" rx="4" style="fill:var(--border)"/><rect x="330" y="128" width="120" height="36" rx="6" style="fill:var(--accent-soft)"/></svg>`;

/* ---------- tempo ---------- */
let K = 1;
const DUR = { micro: 100, fast: 150, base: 200, slow: 260, decay: 900 };
const D = n => DUR[n] * K;
const EASE = { enter: 'cubic-bezier(.16,1,.3,1)', exit: 'cubic-bezier(.4,0,1,1)', move: 'cubic-bezier(.65,0,.35,1)' };
const reduced = () => root.dataset.motion === 'reduced';
const wait = ms => new Promise(r => setTimeout(r, ms));
function after(el, baseMs, fn) {
  let done = false;
  const f = e => {
    if (e && e.target !== el) return;
    if (done) return;
    done = true;
    el.removeEventListener('animationend', f);
    fn();
  };
  el.addEventListener('animationend', f);
  setTimeout(() => f(), baseMs * K + 80);
}
function replay(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
function highlight(el) { if (!el) return; el.removeAttribute('data-anim'); void el.offsetWidth; el.dataset.anim = 'new'; after(el, DUR.decay, () => { if (el.dataset.anim === 'new') el.removeAttribute('data-anim'); }); }
let vtNow = null;
function vt(update, cls) {
  if (!document.startViewTransition) { update(); return null; }
  if (cls) root.classList.add(cls);
  let t;
  try { t = document.startViewTransition(update); } catch (e) { update(); if (cls) root.classList.remove(cls); return null; }
  vtNow = t;
  t.finished.catch(() => {}).finally(() => { if (cls) root.classList.remove(cls); if (vtNow === t) vtNow = null; });
  return t;
}
function flip(container, mutate) {
  const before = new Map($$('[data-flip]', container).map(k => [k, k.offsetTop]));
  mutate();
  if (reduced()) return;
  for (const k of $$('[data-flip]', container)) {
    const b = before.get(k);
    if (b == null) continue;
    const dy = b - k.offsetTop;
    if (!dy) continue;
    k.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: D('base'), easing: EASE.move });
  }
}

/* ---------- dados de exemplo ---------- */
const NOTES = [
  { id: 'n1', nb: 'DoNote', t: 'Ideias para o DoNote', s: 'Um app de notas que não deixa rastro legível no computador do trabalho. Tudo fica no meu Nextcloud…', m: ['17:20', ['chip', 'ideias']], body: 'ideias' },
  { id: 'n2', nb: 'DoNote', t: 'Formato do cofre', s: 'Cada nota vira um arquivo criptografado com nome aleatório. O caderno fica dentro da nota.', m: ['16:02'] },
  { id: 'n3', nb: 'DoNote', t: 'Testar Login Flow v2', s: 'Abrir o navegador, aprovar o acesso e receber a senha de aplicativo.', m: [['due', 'Amanhã, 09:00']], task: true },
  { id: 'n4', nb: 'DoNote', t: 'Atalhos de teclado', s: '⌘K abre a paleta, ⌘N cria nota, ⌘P vai direto para uma nota pelo título.', m: ['Ontem'] },
  { id: 'n5', nb: 'DoNote', t: 'Referências de interface', s: 'O que funciona no Bear, no Things e no Obsidian, e o que evitar.', m: ['12 dez.', ['chip', 'revisar']] },
  { id: 'n6', nb: 'DoNote', t: 'Revisar plano de backup', s: 'Conferir a retenção de versões no Nextcloud e guardar a chave de recuperação.', m: [['late', 'Venceu ontem']], task: true },
  { id: 'c1', nb: 'Casa', t: 'Lista do mercado', s: 'Café, filtro de papel, azeite, limões.', m: ['Seg.'] },
  { id: 'c2', nb: 'Casa', t: 'Conserto do chuveiro', s: 'Trocar a resistência; anotar a potência antes de comprar.', m: ['3 dez.'] },
];
const TRASH0 = [
  { id: 'x1', nb: 'DoNote', t: 'Rascunho antigo do cofre', s: 'Primeira ideia: um arquivo só com todas as notas.', m: ['Removida há 4 dias'] },
  { id: 'x2', nb: 'Casa', t: 'Orçamento da pintura', s: 'Três orçamentos; o do meio parece o mais honesto.', m: ['Removida há 9 dias'] },
  { id: 'x3', nb: 'Viagens', t: 'Ideias de roteiro', s: 'Serra no inverno, praia em março.', m: ['Removida há 21 dias'] },
];
let TRASH = TRASH0.map(x => ({ ...x }));
let TASKS = [
  { id: 't1', t: 'Revisar plano de backup', note: 'Revisar plano de backup', due: ['late', 'Venceu ontem'] },
  { id: 't2', t: 'Testar Login Flow v2', note: 'Testar Login Flow v2', due: ['due', 'Amanhã, 09:00'] },
  { id: 't3', t: 'Tarefas com prazo e lembrete', note: 'Ideias para o DoNote' },
  { id: 't4', t: 'Histórico de versões', note: 'Ideias para o DoNote' },
  { id: 't5', t: 'Comprar filtro da cafeteira', note: 'Lista do mercado' },
];
let DONE = 12;
const IDEIA_TASKS = [['Cadernos, tags e busca', true], ['Markdown com prévia ao vivo', true], ['Tarefas com prazo e lembrete', false], ['Histórico de versões', false]];
const NB = [
  { n: 'Pessoal', c: 41, kids: [['Casa', 12], ['Viagens', 9], ['Receitas', 20]] },
  { n: 'Estudos', c: 23, kids: [['Cursos', 11], ['Artigos', 12]] },
  { n: 'Projetos', c: 18, kids: [['DoNote', 6]] },
  { n: 'Leituras', c: 14, kids: [['Romances', 8], ['Ensaios', 6]] },
];
const S = { view: 'nb', nb: 'DoNote', sel: 'n1', side: true, focus: false, panel: false, open: { Pessoal: true, Estudos: false, Projetos: true, Leituras: false }, locked: false, ob: false, banner: false, pending: 0 };
let seq = 0;
const parentOf = nb => (NB.find(p => p.kids.some(k => k[0] === nb)) || { n: '' }).n;
const findNote = id => NOTES.find(n => n.id === id) || TRASH.find(n => n.id === id);
function countOf(name, base) {
  if (name === 'DoNote') return NOTES.filter(n => n.nb === 'DoNote').length;
  if (name === 'Casa') return 10 + NOTES.filter(n => n.nb === 'Casa').length;
  return base;
}
const visibleNotes = () => S.view === 'all' ? NOTES : NOTES.filter(n => n.nb === S.nb);

/* ---------- barra lateral ---------- */
function navBtn(attrs, inner, on) { return `<button class="nav${on ? ' on' : ''}" ${attrs}${on ? ' aria-current="true"' : ''}>${inner}</button>`; }
function renderSide() {
  if (S.locked) return;
  const late = TASKS.some(t => t.due && t.due[0] === 'late');
  let h = `<div class="tl" aria-hidden="true"><i style="background:#FF5F57"></i><i style="background:#FEBC2E"></i><i style="background:#28C840"></i></div>
  <div class="col" style="gap:8px"><button class="btn pri full" data-act="new" style="justify-content:flex-start">${ic('plus', 16, 1.8)}Nova nota<span class="ml" style="font-weight:500;opacity:.85">⌘N</span></button>
  <button class="btn sec full" data-act="search" style="justify-content:flex-start;font-weight:500;color:var(--text-muted);background:var(--bg-list)">${ic('search')}Buscar<span class="kbd ml">⌘K</span></button></div>
  <div class="col" style="gap:1px">
  ${navBtn('data-view="all"', `${ic('file')}Todas as notas<span class="cnt">128</span>`, S.view === 'all')}
  ${navBtn('data-view="tasks"', `${ic('check-square')}Tarefas<span class="cnt wrn b" id="lateBadge">${late ? '1 vencida' : ''}</span>`, S.view === 'tasks')}
  ${navBtn('data-view="trash"', `${ic('trash')}Lixeira<span class="cnt" id="cntTrash">${TRASH.length || ''}</span>`, S.view === 'trash')}
  </div><div class="col" style="gap:1px"><div class="sect">Cadernos<button class="ib ml" style="width:28px;height:28px" aria-label="Novo caderno" data-tip="Novo caderno">${ic('plus', 14, 1.8)}</button></div>`;
  for (const nb of NB) {
    h += `<button class="nav" data-nb="${nb.n}" aria-expanded="${S.open[nb.n]}">${ic('chev-r', 12, 2, 'ic chev')}${nb.n}<span class="cnt">${nb.c}</span></button><div class="kids"${S.open[nb.n] ? '' : ' hidden'}>`;
    for (const [k, c] of nb.kids) h += navBtn(`data-nb="${k}" data-leaf style="padding-left:30px"`, `${k}<span class="cnt" data-cnt="${k}">${countOf(k, c)}</span>`, S.view === 'nb' && S.nb === k);
    h += '</div>';
  }
  h += `</div><div class="col" style="gap:6px"><div class="sect" style="height:22px">Tags</div><div class="row" style="flex-wrap:wrap;gap:6px;padding:0 8px">${['ideias', 'revisar', 'finanças', 'casa', 'leitura'].map(t => `<button class="chip" style="height:26px;background:var(--bg-list)">${t}</button>`).join('')}</div></div>
  <div class="row" style="margin-top:auto;gap:4px;padding:8px 6px 4px 10px;border-top:1px solid var(--border)"><div class="grow"><div class="b" style="font-size:13px">nuvem.exemplo.com.br</div><div class="xs mut">Pasta DoNote</div></div><button class="ib" data-tip="Configurações ⌘," aria-label="Configurações">${ic('gear')}</button><button class="ib" data-act="lock" data-tip="Trancar o cofre ⌘L" aria-label="Trancar o cofre">${ic('lock')}</button></div>`;
  $('#side').innerHTML = h;
}
function toggleNb(name) {
  const row = $(`#side [data-nb="${name}"]:not([data-leaf])`);
  if (!row) return;
  S.open[name] = !S.open[name];
  row.setAttribute('aria-expanded', S.open[name]);
  row.nextElementSibling.hidden = !S.open[name];
}
function updateCounts() {
  const ct = $('#cntTrash'); if (ct) ct.textContent = TRASH.length || '';
  for (const n of ['DoNote', 'Casa']) { const c = $(`#side [data-cnt="${n}"]`); if (c) c.textContent = countOf(n); }
  const lb = $('#lateBadge'); if (lb) lb.textContent = TASKS.some(t => t.due && t.due[0] === 'late') ? '1 vencida' : '';
  const sub = $('#listSub'); if (sub) sub.textContent = subText();
}

/* ---------- lista ---------- */
function metaHTML(m) {
  return (m || []).map(x => {
    if (!Array.isArray(x)) return `<span>${esc(x)}</span>`;
    if (x[0] === 'chip') return `<span class="chip" style="height:20px;padding:0 8px;font-size:12px">${esc(x[1])}</span>`;
    return `<span class="row ${x[0] === 'late' ? 'dgr' : 'wrn'} b" style="gap:4px">${ic('bell', 13, 1.6)}${esc(x[1])}</span>`;
  }).join('');
}
function noteItem(n, on) {
  const t = n.task ? `<span class="row" style="gap:8px"><span class="cbx"></span>${esc(n.t)}</span>` : esc(n.t || 'Sem título');
  return `<button class="item${on ? ' on' : ''}" data-id="${n.id}" data-flip${on ? ' aria-current="true"' : ''}><span class="t">${t}</span>${n.s ? `<span class="snip">${esc(n.s)}</span>` : ''}<span class="meta">${metaHTML(n.m)}</span></button>`;
}
function taskItem(t) {
  return `<div class="item titem" data-tid="${t.id}" data-flip><div class="row" style="gap:10px;align-items:flex-start"><button class="check-box" role="checkbox" aria-checked="false" aria-label="Concluir: ${esc(t.t)}" data-check="${t.id}">${CHECK_SVG}</button><div class="grow"><div class="t strike" style="width:fit-content">${esc(t.t)}</div><div class="meta" style="margin-top:4px">${t.due ? metaHTML([t.due]) : ''}<span>${esc(t.note)}</span></div></div></div></div>`;
}
function emptyState(icon, a, b) { return `<div class="empty">${ic(icon, 26)}<div class="b">${a}</div><div class="sm mut">${b}</div></div>`; }
function subText() {
  if (S.view === 'tasks') return `${TASKS.length} abertas`;
  if (S.view === 'trash') return 'Notas excluídas ficam aqui por 30 dias.';
  if (S.view === 'all') return 'Mais recentes primeiro';
  const n = visibleNotes().length;
  return `Em ${parentOf(S.nb)}, ${n} ${n === 1 ? 'nota' : 'notas'}`;
}
function listHTML() {
  if (S.view === 'tasks') {
    return `<div class="lh"><div class="grow"><h2>Tarefas</h2><div class="sm mut" id="listSub">${subText()}</div></div></div>` + TASKS.map(taskItem).join('') + `<div class="donec" data-flip>${ic('check', 14, 2)}Concluídas <b id="doneCount">${DONE}</b></div>`;
  }
  if (S.view === 'trash') {
    return `<div class="lh"><div class="grow"><h2>Lixeira</h2><div class="sm mut" id="listSub">${subText()}</div></div>${TRASH.length ? '<button class="btn sec sm-b" data-act="empty">Esvaziar lixeira</button>' : ''}</div>`
      + (TRASH.length ? TRASH.map(n => noteItem(n, n.id === S.sel)).join('') : emptyState('trash', 'A lixeira está vazia.', 'Notas excluídas ficam aqui por 30 dias.'));
  }
  const list = visibleNotes();
  const title = S.view === 'all' ? 'Todas as notas' : S.nb;
  return `<div class="lh"><div class="grow"><h2>${esc(title)}</h2><div class="sm mut" id="listSub">${subText()}</div></div><button class="ib" aria-label="Ordenar notas" data-tip="Ordenar">${ic('sort')}</button></div>`
    + (list.length ? list.map(n => noteItem(n, n.id === S.sel)).join('') : emptyState('file', 'Este caderno está vazio.', 'Crie uma nota com ⌘N.'));
}
function renderList() { if (S.locked) return; $('#list').innerHTML = listHTML(); if (drawer) drawer.d.innerHTML = listHTML(); }
const listEls = () => [$('#list'), drawer && drawer.d].filter(Boolean);
function markSelection() {
  for (const c of listEls()) for (const x of $$('.item[data-id]', c)) {
    const on = x.dataset.id === S.sel;
    x.classList.toggle('on', on);
    on ? x.setAttribute('aria-current', 'true') : x.removeAttribute('aria-current');
  }
}
function selectNote(id) { S.sel = id; markSelection(); renderEditor(); }
function setView(v) { S.view = v; renderSide(); renderList(); if (v !== 'tasks' && !visibleIds().includes(S.sel)) { const f = (v === 'trash' ? TRASH : visibleNotes())[0]; S.sel = f ? f.id : null; markSelection(); renderEditor(); } }
function openNb(name) { S.view = 'nb'; S.nb = name; renderSide(); renderList(); if (!visibleIds().includes(S.sel)) { const f = visibleNotes()[0]; S.sel = f ? f.id : null; markSelection(); renderEditor(); } }
const visibleIds = () => (S.view === 'trash' ? TRASH : visibleNotes()).map(n => n.id);

/* ---------- editor ---------- */
function ideiasHTML() {
  const tasks = IDEIA_TASKS.map(([l, d], i) => `<div class="tk"><button class="check-box" role="checkbox" aria-checked="${d}" data-checked="${d}" data-ti="${i}" aria-label="${esc(l)}">${CHECK_SVG}</button><span class="strike" data-done="${d}">${esc(l)}</span></div>`).join('');
  return `<h1 class="h1n">Ideias para o DoNote</h1>
  <div class="row" id="tags" style="flex-wrap:wrap;gap:6px;margin-top:12px"><span class="chip">ideias</span><span class="chip">projeto</span><button class="chip add" data-act="tag">Adicionar tag</button><span class="ml sm mut">Editado há 2 min</span></div>
  <div class="body"><p class="ed" contenteditable="true" spellcheck="false">Um app de notas que <strong>não deixa rastro legível</strong> no computador do trabalho. Tudo fica no meu Nextcloud, criptografado, e some da memória quando eu fecho o app. Os <a href="#h-atalhos" data-jump="h-atalhos">atalhos</a> estão mais abaixo.</p>
  <h2 id="h-oque">O que não pode faltar</h2><div class="col" style="gap:4px;margin-bottom:14px">${tasks}</div>
  <h2 id="h-atalhos">Atalhos</h2><p>Use <span class="code">⌘K</span> para qualquer comando e <span class="code">⌘P</span> para ir direto a uma nota.</p>
  <div class="cb"><pre>⌘K    paleta de comandos
⌘P    ir para uma nota
⌘⇧\\   modo foco</pre><button class="ib" data-act="copy" aria-label="Copiar" data-tip="Copiar">${ic('copy', 16)}</button></div>
  <h2 id="h-esboco">Esboço</h2><figure style="margin:8px 0 0"><button class="shot" data-act="img" aria-label="Ampliar esboço-da-tela.png">${SKETCH}</button><figcaption class="row sm mut" style="gap:6px;margin-top:8px;font-family:'Hanken Grotesk',sans-serif">${ic('image', 13)}esboço-da-tela.png, 240 KB</figcaption></figure>
  <p style="margin-top:18px">Próximo passo: testar o cofre com duzentas notas reais e medir quanto tempo a busca leva para ficar pronta depois do desbloqueio.</p></div>`;
}
function genericHTML(n) {
  const inTrash = TRASH.includes(n);
  const extra = inTrash ? '<p class="sm mut" style="font-family:\'Hanken Grotesk\',sans-serif">Esta nota está na lixeira e abre só para leitura.</p>' : '';
  const title = n.fresh ? `<h1 class="h1n" contenteditable="true" spellcheck="false" id="newTitle"></h1>` : `<h1 class="h1n">${esc(n.t)}</h1>`;
  const when = n.fresh ? 'Criada agora' : inTrash ? (n.m && n.m[0]) || 'Na lixeira' : 'Editado ' + (Array.isArray(n.m && n.m[0]) ? 'ontem' : (n.m && n.m[0]) || '');
  return `${title}<div class="row" style="margin-top:12px"><span class="ml sm mut">${esc(when)}</span></div><div class="body">${extra}<p class="ed" contenteditable="${!inTrash}" spellcheck="false">${esc(n.s || '')}</p></div>`;
}
function renderEditor() {
  if (S.locked) return;
  const n = S.sel && findNote(S.sel);
  const art = $('#art');
  if (!n) { art.innerHTML = emptyState('file', 'Nenhuma nota aberta.', 'Escolha uma nota na lista ou crie uma com ⌘N.'); return; }
  $('#crumb1').textContent = parentOf(n.nb) || 'Lixeira';
  $('#crumb2').textContent = n.nb;
  art.innerHTML = n.body === 'ideias' ? ideiasHTML() : genericHTML(n);
  $('#scroller').scrollTop = 0;
}

/* ---------- barra de status ---------- */
let saveSeq = 0, ago = 3;
const savedHTML = draw => `<span class="acc b">${ic('cloud-check', 15, 1.5, draw ? 'ic draw' : 'ic')}<span>Salvo no Nextcloud há <span id="ago">${ago}</span> s</span></span>`;
function setSave(html, swap = true) { const el = $('#save'); el.innerHTML = html; if (swap) replay(el, 'status-swap'); }
function showSaved(draw = true) { ago = 0; setSave(savedHTML(draw)); }
setInterval(() => { const a = $('#ago'); if (!a) return; ago++; a.textContent = ago; }, 1000);
function setPending() { setSave(`<span class="wrn b">${ic('cloud-off', 15)}${S.pending} ${S.pending === 1 ? 'alteração aguardando' : 'alterações aguardando'} envio</span>`); }
async function save(ms) {
  const id = ++saveSeq;
  if (S.banner) { S.pending++; setPending(); return; }
  let shownAt = 0;
  const showT = setTimeout(() => { if (id !== saveSeq) return; setSave(`<span>${SPIN}Salvando…</span>`); shownAt = performance.now(); }, 1000);
  await wait(ms);
  clearTimeout(showT);
  if (id !== saveSeq) return;
  if (shownAt) { const left = 500 - (performance.now() - shownAt); if (left > 0) await wait(left); }
  if (id !== saveSeq || S.banner) return;
  showSaved(true);
}
let editT;
document.addEventListener('input', e => {
  if (!e.target.closest || !e.target.closest('#art')) return;
  const n = findNote(S.sel);
  if (n && n.fresh && e.target.id === 'newTitle') { n.t = e.target.textContent.trim(); const it = $(`#list .item[data-id="${n.id}"] .t`); if (it) it.textContent = n.t || 'Sem título'; }
  clearTimeout(editT); editT = setTimeout(() => save(350), 700);
});
async function demoProgress() {
  const id = ++saveSeq;
  setSave(`<span>${ic('search', 14)}Indexando <b id="ix">0</b> de 1.000 notas<span class="bar" style="width:72px"><i id="ixb" style="width:100%;transform:scaleX(0)"></i></span></span>`);
  for (const v of [0.18, 0.42, 0.66, 0.88, 1]) {
    await wait(520);
    if (id !== saveSeq) return;
    const b = $('#ixb'), x = $('#ix');
    if (!b) return;
    b.style.transform = `scaleX(${v})`;
    x.textContent = Math.round(v * 1000).toLocaleString('pt-BR');
  }
  await wait(700);
  if (id !== saveSeq) return;
  ago = 0; setSave(savedHTML(false));
}

/* ---------- camadas ---------- */
const layers = () => $('#layers');
let SC = 1;
function local(x, y) { const r = $('#frame').getBoundingClientRect(); return [(x - r.left) / SC, (y - r.top) / SC]; }
function rectLocal(el) { const r = el.getBoundingClientRect(), f = $('#frame').getBoundingClientRect(); return { l: (r.left - f.left) / SC, t: (r.top - f.top) / SC, r: (r.right - f.left) / SC, b: (r.bottom - f.top) / SC, w: r.width / SC, h: r.height / SC }; }
function setInert(on) { $('#shell').inert = on; }

let menu = null;
function openMenu(items, x, y, origin, trigger) {
  closeMenu(true);
  hideTip(true);
  const m = document.createElement('div');
  m.className = 'pop menu';
  m.setAttribute('role', 'menu');
  m.dataset.state = 'open';
  m.innerHTML = items.map((it, i) => it === '-' ? '<div class="msep"></div>' : `<button class="mi${it.d ? ' d' : ''}" role="menuitem" data-i="${i}">${ic(it.ic, 16)}${esc(it.l)}${it.k ? `<span class="kbd">${it.k}</span>` : ''}</button>`).join('');
  layers().appendChild(m);
  const w = m.offsetWidth, h = m.offsetHeight;
  let [ox, oy] = origin.split(' ');
  if (ox === 'right') x -= w;
  if (x + w > 1232) { x = Math.max(8, x - w); ox = ox === 'left' ? 'right' : 'left'; }
  if (y + h > 732) { y = Math.max(8, y - h); oy = 'bottom'; }
  m.style.left = Math.max(8, x) + 'px';
  m.style.top = y + 'px';
  m.style.setProperty('--origin', `${oy === 'bottom' ? 'bottom' : 'top'} ${ox}`);
  m.addEventListener('click', e => { const b = e.target.closest('.mi'); if (!b) return; const it = items[+b.dataset.i]; closeMenu(); if (it.f) it.f(); });
  m.addEventListener('keydown', e => {
    const its = $$('.mi', m), i = its.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); its[(i + (e.key === 'ArrowDown' ? 1 : its.length - 1)) % its.length].focus(); }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(); }
  });
  if (trigger) trigger.setAttribute('aria-expanded', 'true');
  menu = { m, trigger };
  $('.mi', m).focus({ preventScroll: true });
}
function closeMenu(instant) {
  if (!menu) return;
  const { m, trigger } = menu;
  menu = null;
  if (trigger) { trigger.setAttribute('aria-expanded', 'false'); if (!instant) trigger.focus({ preventScroll: true }); }
  if (instant) { m.remove(); return; }
  m.dataset.state = 'closed';
  after(m, DUR.micro, () => m.remove());
}
document.addEventListener('pointerdown', e => { if (menu && !menu.m.contains(e.target) && !(menu.trigger && menu.trigger.contains(e.target))) closeMenu(); }, true);

const noteMenu = id => {
  const n = findNote(id) || {};
  const dest = n.nb === 'Casa' ? 'DoNote' : 'Casa';
  return [
    { l: 'Duplicar', ic: 'dup', f: () => duplicate(id) },
    { l: `Mover para ${dest}`, ic: 'move', f: () => moveNote(id, dest) },
    { l: 'Histórico de versões', ic: 'history', k: '⌘⇧H', f: () => togglePanel(true) },
    { l: 'Modo foco', ic: 'focus', k: '⌘⇧\\', f: () => toggleFocus() },
    '-',
    { l: 'Mover para a lixeira', ic: 'trash', k: '⌘⌫', d: true, f: () => trashNote(id) },
  ];
};
function openDotsMenu() {
  const b = $('#btnMore');
  if (menu && menu.trigger === b) { closeMenu(); return; }
  const r = rectLocal(b);
  openMenu(noteMenu(S.sel), r.r, r.b + 4, 'right top', b);
}
function openBellMenu() {
  const b = $('#btnBell');
  if (menu && menu.trigger === b) { closeMenu(); return; }
  const r = rectLocal(b);
  const pick = () => () => {};
  openMenu([
    { l: 'Hoje às 18h', ic: 'bell', f: pick() },
    { l: 'Amanhã às 9h', ic: 'bell', f: pick() },
    { l: 'Próxima segunda às 9h', ic: 'bell', f: pick() },
    { l: 'Em uma semana', ic: 'bell', f: pick() },
    '-',
    { l: 'Outro horário…', ic: 'calendar', f: () => {} },
  ], r.r, r.b + 4, 'right top', b);
}

/* paleta */
let pal = null;
const CMDS = [
  { l: 'Nova nota', ic: 'plus', k: '⌘N', f: () => newNote() },
  { l: 'Mostrar ou ocultar a barra lateral', ic: 'panel-left', k: '⌘\\', f: () => toggleSide() },
  { l: 'Modo foco', ic: 'focus', k: '⌘⇧\\', f: () => toggleFocus() },
  { l: 'Histórico de versões', ic: 'history', k: '⌘⇧H', f: () => togglePanel() },
  { l: 'Trocar tema', ic: 'moon', f: () => setThemeVT(S.theme === 'dark' ? 'light' : 'dark') },
  { l: 'Trancar o cofre', ic: 'lock', k: '⌘L', f: () => lock() },
  { l: 'Esvaziar a lixeira…', ic: 'trash', f: () => askEmptyTrash() },
];
function openPalette(viaKey, mode) {
  if (pal) { closePalette(true); return; }
  closeMenu(true); hideTip(true);
  const back = document.activeElement;
  const ov = document.createElement('div');
  ov.className = 'overlay';
  ov.dataset.state = 'open';
  const inst = viaKey ? ' data-instant' : '';
  if (viaKey) ov.dataset.instant = '';
  ov.innerHTML = `<div class="palette" role="dialog" aria-label="${mode === 'notes' ? 'Ir para nota' : 'Paleta de comandos'}" data-state="open"${inst}><div class="pf">${ic('search', 18)}<input id="palIn" placeholder="${mode === 'notes' ? 'Ir para nota…' : 'Buscar comando ou nota…'}" aria-label="Buscar" autocomplete="off"><span class="kbd">Esc</span></div><div class="pl" id="palList" role="listbox"></div><div class="pfoot"><span><span class="kbd">↑</span> <span class="kbd">↓</span> mover</span><span><span class="kbd">Enter</span> abrir</span><span><span class="kbd">Esc</span> fechar</span></div></div>`;
  layers().appendChild(ov);
  pal = { ov, mode, hl: 0, items: [], back };
  setInert(true);
  const inp = $('#palIn', ov);
  ov.addEventListener('pointerdown', e => { if (e.target === ov) closePalette(false); });
  ov.addEventListener('click', e => { const r = e.target.closest('.pr'); if (r) runPal(+r.dataset.i); });
  ov.addEventListener('pointermove', e => { const r = e.target.closest('.pr'); if (r && pal && pal.hl !== +r.dataset.i) { pal.hl = +r.dataset.i; drawPal(); } });
  inp.addEventListener('input', () => { pal.hl = 0; drawPal(); });
  inp.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = pal.items.length; if (n) { pal.hl = (pal.hl + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; drawPal(); } }
    else if (e.key === 'Enter') { e.preventDefault(); runPal(pal.hl); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePalette(true); }
  });
  drawPal();
  inp.focus();
}
function drawPal() {
  const q = $('#palIn').value.trim().toLowerCase();
  const cmds = pal.mode === 'notes' ? [] : CMDS.filter(c => c.l.toLowerCase().includes(q));
  const notes = NOTES.filter(n => (n.t || 'Sem título').toLowerCase().includes(q)).slice(0, pal.mode === 'notes' ? 8 : 4);
  pal.items = [...cmds.map(c => ({ c })), ...notes.map(n => ({ n }))];
  if (!pal.items.length) { $('#palList').innerHTML = `<div class="pempty">Nada encontrado para “${esc(q)}”.</div>`; return; }
  let h = '', i = 0;
  if (cmds.length) h += '<div class="pg">Comandos</div>' + cmds.map(c => `<button class="pr${i === pal.hl ? ' hl' : ''}" role="option" data-i="${i++}">${ic(c.ic, 16)}${esc(c.l)}${c.k ? `<span class="kbd">${c.k}</span>` : ''}</button>`).join('');
  if (notes.length) h += '<div class="pg">Notas</div>' + notes.map(n => `<button class="pr note${i === pal.hl ? ' hl' : ''}" role="option" data-i="${i++}">${ic('file', 16)}<span><span>${esc(n.t || 'Sem título')}</span><span class="sm">${esc(n.nb)}</span></span></button>`).join('');
  $('#palList').innerHTML = h;
  const cur = $('.pr.hl', $('#palList')); if (cur) cur.scrollIntoView({ block: 'nearest' });
}
function runPal(i) {
  const it = pal && pal.items[i];
  if (!it) return;
  closePalette(true);
  if (it.c) it.c.f();
  else { const n = it.n; if (!visibleIds().includes(n.id)) { S.view = 'nb'; S.nb = n.nb; renderSide(); renderList(); } selectNote(n.id); }
}
function closePalette(instant) {
  if (!pal) return;
  const { ov, back } = pal;
  pal = null;
  setInert(false);
  if (instant) ov.remove();
  else {
    ov.removeAttribute('data-instant');
    const p = $('.palette', ov); p.removeAttribute('data-instant'); p.dataset.state = 'closed';
    ov.dataset.state = 'closed';
    after(ov, DUR.fast, () => ov.remove());
  }
  if (back && back.isConnected && !instant) back.focus({ preventScroll: true });
}

/* diálogo */
let dlg = null;
function openDialog({ title, text, confirm, onConfirm }) {
  closeMenu(true); hideTip(true);
  const back = document.activeElement;
  const ov = document.createElement('div');
  ov.className = 'overlay center';
  ov.dataset.state = 'open';
  ov.innerHTML = `<div class="dlg" role="alertdialog" aria-modal="true" aria-labelledby="dlgT" aria-describedby="dlgD" data-state="open"><h2 id="dlgT">${title}</h2><p id="dlgD">${text}</p><div class="acts"><button class="btn sec" data-r="0">Cancelar</button><button class="btn dng" data-r="1">${confirm}</button></div></div>`;
  layers().appendChild(ov);
  setInert(true);
  const close = ok => {
    if (!dlg) return;
    dlg = null; setInert(false);
    ov.dataset.state = 'closed'; $('.dlg', ov).dataset.state = 'closed';
    after(ov, DUR.fast, () => ov.remove());
    if (back && back.isConnected) back.focus({ preventScroll: true });
    if (ok) onConfirm();
  };
  ov.addEventListener('pointerdown', e => { if (e.target === ov) close(false); });
  ov.addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (b) close(b.dataset.r === '1'); });
  ov.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(false); }
    if (e.key === 'Enter' && e.target.dataset.r === '1') e.preventDefault();
    if (e.key === 'Tab') { const bs = $$('button', ov); const i = bs.indexOf(document.activeElement); e.preventDefault(); bs[(i + (e.shiftKey ? bs.length - 1 : 1)) % bs.length].focus(); }
  });
  dlg = { close };
  $('[data-r="0"]', ov).focus();
}
function askEmptyTrash() {
  if (!TRASH.length) { TRASH = TRASH0.map(x => ({ ...x })); updateCounts(); if (S.view === 'trash') renderList(); }
  const n = TRASH.length;
  openDialog({
    title: 'Esvaziar a lixeira?',
    text: `As ${n} notas da lixeira serão apagadas do Nextcloud. O DoNote não consegue desfazer isso; o próprio Nextcloud pode manter cópias na lixeira dele, conforme a configuração do servidor.`,
    confirm: `Apagar ${n} notas`,
    onConfirm: () => {
      const items = S.view === 'trash' ? $$('#list .item[data-id]') : [];
      const finish = () => { TRASH = []; if (S.view === 'trash') { S.sel = null; renderList(); renderEditor(); } updateCounts(); };
      if (!items.length || reduced()) { finish(); return; }
      items.forEach(el => { el.dataset.anim = 'leave'; });
      after(items[0], DUR.micro, finish);
    },
  });
}

/* aviso temporário */
let toastEl = null, toastT = null;
function toast(text, icon = 'check', undo) {
  if (toastEl) { toastEl.remove(); toastEl = null; clearTimeout(toastT); }
  const t = document.createElement('div');
  t.className = 'toast';
  t.setAttribute('role', 'status');
  t.dataset.state = 'open';
  t.innerHTML = `${ic(icon, 15, 2)}<span>${esc(text)}</span>${undo ? '<button class="btn" style="text-decoration:underline">Desfazer</button>' : ''}`;
  layers().appendChild(t);
  toastEl = t;
  if (undo) $('button', t).addEventListener('click', () => { hideToast(); undo(); });
  const arm = () => { clearTimeout(toastT); toastT = setTimeout(() => { if (toastEl === t) hideToast(); }, 6000); };
  t.addEventListener('pointerenter', () => clearTimeout(toastT));
  t.addEventListener('pointerleave', arm);
  t.addEventListener('focusin', () => clearTimeout(toastT));
  t.addEventListener('focusout', arm);
  arm();
}
function hideToast(instant) {
  const t = toastEl;
  if (!t) return;
  toastEl = null; clearTimeout(toastT);
  if (instant) { t.remove(); return; }
  t.dataset.state = 'closed';
  after(t, DUR.fast, () => t.remove());
}

/* dica */
let tipEl = null, tipFor = null, tipT = null, lastTipClose = 0;
function scheduleTip(b) {
  clearTimeout(tipT);
  if (performance.now() - lastTipClose < 300) showTip(b, true);
  else tipT = setTimeout(() => showTip(b, false), 600);
}
function showTip(b, instant) {
  hideTip(true);
  if (!b.isConnected || !$('#frame').contains(b) || menu) return;
  const t = document.createElement('div');
  t.className = 'tip';
  t.setAttribute('role', 'tooltip');
  t.dataset.state = 'open';
  if (instant) t.dataset.instant = '';
  t.textContent = b.dataset.tip;
  layers().appendChild(t);
  const r = rectLocal(b), w = t.offsetWidth, h = t.offsetHeight;
  let x = r.l + r.w / 2 - w / 2, y = r.b + 6;
  if (y + h > 732) y = r.t - h - 6;
  t.style.left = Math.min(1240 - w - 6, Math.max(6, x)) + 'px';
  t.style.top = y + 'px';
  tipEl = t; tipFor = b;
}
function hideTip(silent) {
  clearTimeout(tipT);
  if (tipEl) { tipEl.remove(); tipEl = null; tipFor = null; if (!silent) lastTipClose = performance.now(); }
}
document.addEventListener('pointerover', e => { const b = e.target.closest && e.target.closest('[data-tip]'); if (b && b !== tipFor) scheduleTip(b); });
document.addEventListener('pointerout', e => { const b = e.target.closest && e.target.closest('[data-tip]'); if (b && !b.contains(e.relatedTarget)) hideTip(); });
document.addEventListener('focusin', e => { const b = e.target.closest && e.target.closest('[data-tip]'); if (b && b.matches(':focus-visible')) showTip(b, true); });
document.addEventListener('focusout', e => { if (e.target.closest && e.target.closest('[data-tip]')) hideTip(); });
document.addEventListener('pointerdown', () => hideTip(true), true);

/* ---------- layout ---------- */
const sideVis = () => S.side && !S.focus;
const panelVis = () => S.panel && !S.focus;
const listOverlay = () => 1240 - (sideVis() ? 248 : 0) - 300 - (panelVis() ? 360 : 0) < 560;
function applyLayout() {
  if (S.locked) return;
  $('#side').hidden = !sideVis();
  $('#list').hidden = S.focus || listOverlay();
  $('#panel').hidden = !panelVis();
  $('#btnList').hidden = S.focus || !listOverlay();
  const hb = $('#btnHist');
  hb.classList.toggle('on', panelVis());
  hb.setAttribute('aria-pressed', panelVis());
}
function toggleSide() { closeDrawer(true); vt(() => { if (S.focus) S.focus = false; S.side = !S.side || !sideVis() && !S.side; applyLayout(); }); }
function toggleFocus(force) {
  const v = force === undefined ? !S.focus : force;
  if (v === S.focus) return;
  closeDrawer(true); closeMenu(true);
  vt(() => { S.focus = v; applyLayout(); }, 'vt-focus');
}
function togglePanel(force) {
  const v = force === undefined ? !panelVis() : force;
  if (v === panelVis()) return;
  closeDrawer(true);
  vt(() => { S.panel = v; if (v) { S.focus = false; renderPanel(); } applyLayout(); });
}
function renderPanel() {
  const vers = [['Hoje, 17:20', 'Atual'], ['Hoje, 16:58', '2 linhas novas, 1 removida'], ['Ontem, 22:10', '14 linhas novas'], ['12 dez., 09:41', 'Primeira versão']];
  $('#panel').innerHTML = `<div class="row" style="margin-bottom:8px"><h3 class="grow" style="margin:0;font-size:17px;font-weight:700">Histórico de versões</h3><button class="ib" data-act="closePanel" aria-label="Fechar" data-tip="Fechar">${ic('x')}</button></div>
  <p class="help" style="margin:0 0 14px">O Nextcloud guarda versões anteriores conforme a configuração do servidor. Escolha uma para ler.</p>
  <div class="col" style="gap:2px">${vers.map(([d, x], i) => `<button class="item${i === 0 ? ' on' : ''}" data-ver="${i}"><span class="row"><span class="b grow">${d}</span>${i === 0 ? '<span class="chip" style="height:20px;font-size:12px">Atual</span>' : ''}</span><span class="ver-d">${x}</span></button>`).join('')}</div>
  <div class="row" style="gap:8px;margin-top:16px;flex-wrap:wrap"><button class="btn pri sm-b">${ic('restore', 15)}Restaurar esta versão</button><button class="btn sec sm-b">${ic('copy', 15)}Copiar o texto</button></div>`;
}
let drawer = null;
function openDrawer() {
  if (drawer || !listOverlay() || S.focus) return;
  const left = sideVis() ? 248 : 0;
  const ov = document.createElement('div');
  ov.className = 'overlay'; ov.dataset.state = 'open'; ov.style.left = left + 'px';
  const d = document.createElement('section');
  d.className = 'list-drawer'; d.dataset.state = 'open'; d.style.left = left + 'px'; d.setAttribute('aria-label', 'Notas');
  layers().append(ov, d);
  drawer = { ov, d };
  d.innerHTML = listHTML();
  ov.addEventListener('pointerdown', () => closeDrawer());
  const cur = $('.item.on', d) || $('.item', d); if (cur) cur.focus({ preventScroll: true });
}
function closeDrawer(instant) {
  if (!drawer) return;
  const { ov, d } = drawer;
  drawer = null;
  if (instant) { ov.remove(); d.remove(); return; }
  ov.dataset.state = 'closed'; d.dataset.state = 'closed';
  after(d, DUR.fast, () => { ov.remove(); d.remove(); });
}

/* imagem */
let viewer = null;
function openImage(btn) {
  btn = btn || $('#scroller .shot');
  if (!btn || viewer) return;
  hideTip(true);
  const show = () => {
    btn.style.viewTransitionName = 'none';
    const v = document.createElement('div');
    v.className = 'viewer';
    v.setAttribute('role', 'dialog');
    v.setAttribute('aria-label', 'esboço-da-tela.png');
    v.tabIndex = -1;
    v.innerHTML = `<div class="vbox"><div class="big" style="view-transition-name:dn-img">${SKETCH}</div><div class="vcap">esboço-da-tela.png, 240 KB<span class="ml">Clique ou Esc para fechar</span></div></div>`;
    layers().appendChild(v);
    v.addEventListener('click', () => closeImage());
    viewer = { v, btn };
    setInert(true);
    v.focus({ preventScroll: true });
  };
  btn.style.viewTransitionName = 'dn-img';
  const t = vt(show);
  if (!t) btn.style.viewTransitionName = '';
}
function closeImage() {
  if (!viewer) return;
  const { v, btn } = viewer;
  viewer = null;
  setInert(false);
  const t = vt(() => { v.remove(); btn.style.viewTransitionName = 'dn-img'; }, 'vt-close');
  const clear = () => { btn.style.viewTransitionName = ''; btn.focus({ preventScroll: true }); };
  if (t) t.finished.catch(() => {}).finally(clear); else clear();
}

/* ---------- ações de lista ---------- */
function leave(el, container, done) {
  if (!el || reduced()) { if (el) el.remove(); if (done) done(); return; }
  el.dataset.anim = 'leave';
  after(el, DUR.micro, () => { flip(container, () => el.remove()); if (done) done(); });
}
function leaveEverywhere(id) {
  for (const c of listEls()) leave($(`.item[data-id="${id}"]`, c), c);
}
function nextAfter(id) {
  const vis = visibleNotes();
  const i = vis.findIndex(n => n.id === id);
  const rest = vis.filter(n => n.id !== id);
  const nx = rest[Math.min(Math.max(i, 0), rest.length - 1)];
  return nx ? nx.id : null;
}
function trashNote(id) {
  const idx = NOTES.findIndex(n => n.id === id);
  if (idx < 0) return;
  const n = NOTES[idx];
  const wasSel = S.sel === id;
  const nx = nextAfter(id);
  NOTES.splice(idx, 1);
  TRASH.unshift(Object.assign(n, { m0: n.m, m: ['Removida agora'] }));
  if (wasSel) { S.sel = nx; markSelection(); renderEditor(); }
  updateCounts();
  if (S.view === 'nb' || S.view === 'all') leaveEverywhere(id);
  toast('Nota movida para a lixeira.', 'check', () => restoreNote(id, idx));
}
function restoreNote(id, idx) {
  const ti = TRASH.findIndex(x => x.id === id);
  if (ti < 0) return;
  const n = TRASH.splice(ti, 1)[0];
  n.m = n.m0 || n.m;
  NOTES.splice(Math.min(idx, NOTES.length), 0, n);
  updateCounts();
  renderList();
  for (const c of listEls()) highlight($(`.item[data-id="${id}"]`, c));
}
function moveNote(id, dest) {
  const n = NOTES.find(x => x.id === id);
  if (!n || n.nb === dest) return;
  const from = n.nb;
  const leaves = S.view === 'nb' && S.nb === from;
  const nx = leaves ? nextAfter(id) : S.sel;
  n.nb = dest;
  if (leaves && S.sel === id) { S.sel = nx; markSelection(); renderEditor(); }
  updateCounts();
  if (leaves) leaveEverywhere(id);
  const destRow = $(`#side [data-nb="${dest}"]`);
  if (destRow && !destRow.closest('.kids[hidden]')) highlight(destRow);
  toast(`Nota movida para ${dest}.`, 'check', () => {
    n.nb = from; updateCounts(); renderList();
    for (const c of listEls()) highlight($(`.item[data-id="${id}"]`, c));
  });
}
function newNote() {
  if (S.locked || S.ob) return;
  if (S.view !== 'nb' && S.view !== 'all') { S.view = 'nb'; S.nb = 'DoNote'; renderSide(); }
  const nb = S.view === 'nb' ? S.nb : 'DoNote';
  const n = { id: 'new' + (++seq), nb, t: '', s: '', m: ['agora'], fresh: true };
  NOTES.unshift(n);
  S.sel = n.id;
  renderList();
  for (const c of listEls()) highlight($(`.item[data-id="${n.id}"]`, c));
  renderEditor();
  updateCounts();
  const t = $('#newTitle'); if (t) t.focus();
}
function duplicate(id) {
  const i = NOTES.findIndex(n => n.id === id);
  if (i < 0) return;
  const src = NOTES[i];
  const n = { ...src, id: 'dup' + (++seq), t: src.t + ' (cópia)', m: ['agora'], body: src.body === 'ideias' ? undefined : src.body, s: src.s };
  NOTES.splice(i + 1, 0, n);
  S.sel = n.id;
  renderList();
  for (const c of listEls()) highlight($(`.item[data-id="${n.id}"]`, c));
  renderEditor();
  updateCounts();
}

/* tarefas */
let lastDone = null;
function toggleTask(cb) {
  const on = cb.dataset.checked !== 'true';
  cb.dataset.checked = on;
  cb.setAttribute('aria-checked', on);
  if (on && !reduced()) { cb.dataset.anim = 'check'; after(cb, DUR.base, () => cb.removeAttribute('data-anim')); } else cb.removeAttribute('data-anim');
  const row = cb.closest('.tk, .titem');
  const st = row && $('.strike', row);
  if (st) st.dataset.done = on;
  if (cb.dataset.ti !== undefined) { IDEIA_TASKS[+cb.dataset.ti][1] = on; clearTimeout(editT); editT = setTimeout(() => save(350), 700); return; }
  const id = cb.dataset.check;
  if (!id) return;
  if (on) {
    toast('Tarefa concluída.', 'check', () => undoTask(id, row));
    row._t = setTimeout(() => completeTask(id, row), 1200);
  } else {
    clearTimeout(row._t);
    hideToast(true);
  }
}
function completeTask(id, row) {
  const idx = TASKS.findIndex(t => t.id === id);
  if (idx < 0) return;
  lastDone = { t: TASKS.splice(idx, 1)[0], idx };
  DONE++;
  const dc = $('#doneCount'); if (dc) dc.textContent = DONE;
  updateCounts();
  if (row && row.isConnected) leave(row, row.parentElement);
}
function undoTask(id, row) {
  if (row && row.isConnected && TASKS.some(t => t.id === id)) {
    clearTimeout(row._t);
    const cb = $('.check-box', row); cb.dataset.checked = 'false'; cb.setAttribute('aria-checked', 'false'); cb.removeAttribute('data-anim');
    $('.strike', row).dataset.done = 'false';
    return;
  }
  if (lastDone && lastDone.t.id === id) {
    TASKS.splice(lastDone.idx, 0, lastDone.t);
    DONE--;
    lastDone = null;
    updateCounts();
    if (S.view === 'tasks') { renderList(); highlight($(`#list [data-tid="${id}"]`)); }
  }
}

/* outros */
const TAGS = ['rascunho', 'backup', 'urgente'];
let tagI = 0;
function addTag(btn) {
  const name = TAGS[tagI++ % TAGS.length];
  const c = document.createElement('span');
  c.className = 'chip';
  c.textContent = name;
  c.dataset.anim = 'pop';
  btn.before(c);
  after(c, DUR.fast, () => { if (c.dataset.anim === 'pop') c.removeAttribute('data-anim'); });
  toast(`Tag “${name}” adicionada.`, 'check', () => {
    c.removeAttribute('data-anim');
    c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: D('micro'), easing: EASE.exit }).finished.then(() => c.remove(), () => c.remove());
  });
}
function copyCode(btn) {
  try { const p = navigator.clipboard && navigator.clipboard.writeText(btn.parentElement.querySelector('pre').textContent); if (p) p.catch(() => {}); } catch (e) {}
  clearTimeout(btn._t);
  btn.innerHTML = ic('check', 16, 2); btn.setAttribute('aria-label', 'Copiado'); btn.dataset.tip = 'Copiado';
  replay(btn, 'status-swap');
  btn._t = setTimeout(() => { btn.innerHTML = ic('copy', 16); btn.setAttribute('aria-label', 'Copiar'); btn.dataset.tip = 'Copiar'; replay(btn, 'status-swap'); }, 1500);
}
function jumpTo(id) {
  const sc = $('#scroller'), h = $('#' + id, sc);
  if (!h) return;
  sc.scrollTo({ top: Math.max(0, h.offsetTop - 24), behavior: reduced() ? 'auto' : 'smooth' });
  highlight(h);
}
function setBanner(on) {
  S.banner = on;
  $('#banner').dataset.state = on ? 'open' : 'closed';
  if (on) { S.pending = Math.max(S.pending, 2); saveSeq++; setPending(); }
}
async function retryNet(btn) {
  const label = btn.innerHTML;
  btn.disabled = true;
  const sp = setTimeout(() => { btn.innerHTML = `${SPIN}Verificando…`; }, 300);
  await wait(900);
  clearTimeout(sp);
  btn.innerHTML = label; btn.disabled = false;
  const n = S.pending;
  setBanner(false);
  setSave(`<span>${ic('cloud-up', 15)}Enviando ${n} ${n === 1 ? 'alteração guardada' : 'alterações guardadas'}…</span>`);
  const id = ++saveSeq;
  await wait(1400);
  if (id !== saveSeq) return;
  S.pending = 0;
  showSaved(true);
}

/* ---------- trancar e desbloquear ---------- */
let busy = false;
function closeAllLayers() {
  closeMenu(true); closePalette(true); hideTip(true); hideToast(true); closeDrawer(true);
  if (dlg) { const d = dlg; d.close(false); }
  if (viewer) { viewer.v.remove(); viewer.btn.style.viewTransitionName = ''; viewer = null; setInert(false); }
  $$('#layers > *').forEach(x => x.remove());
}
function lock() {
  if (S.locked || S.ob) return;
  if (vtNow) { try { vtNow.skipTransition(); } catch (e) {} }
  closeAllLayers();
  S.locked = true;
  $('#shell').hidden = true;
  for (const s of ['#side', '#list', '#art', '#panel']) $(s).innerHTML = '';
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
  const l = $('#lock');
  l.innerHTML = `<div class="obc lockc" id="lockCard">${LOGO(30)}<h1>Desbloquear o cofre</h1><p>nuvem.exemplo.com.br, pasta DoNote</p>
  <form id="pwForm" novalidate><label class="lbl" for="pw">Senha do cofre</label><div class="field" id="pwField"><input id="pw" type="password" autocomplete="off" spellcheck="false"><button type="button" class="btn gho sm-b" id="pwShow">Mostrar</button></div>
  <p class="err" id="pwErr" hidden></p><button class="btn pri full" id="pwGo" type="submit" style="margin-top:18px">Desbloquear</button></form>
  <button class="btn gho full" type="button" style="margin-top:6px">Esqueci a senha</button><p class="xs mut" style="text-align:center;margin:14px 0 0">Trancado às ${hh}</p></div>
  <p class="hint">Protótipo: a senha é <b>donote</b>. Qualquer outra mostra o erro.</p>`;
  l.removeAttribute('data-state');
  l.hidden = false;
  $('#pwForm').addEventListener('submit', tryUnlock);
  $('#pwShow').addEventListener('click', e => { const p = $('#pw'); const show = p.type === 'password'; p.type = show ? 'text' : 'password'; e.currentTarget.textContent = show ? 'Ocultar' : 'Mostrar'; p.focus(); });
  $('#pw').focus({ preventScroll: true });
}
async function tryUnlock(e) {
  if (e) e.preventDefault();
  if (busy) return;
  const pw = $('#pw'), go = $('#pwGo');
  const val = pw.value;
  busy = true; pw.disabled = true;
  const sp = setTimeout(() => { go.innerHTML = '<i class="spin" style="border-color:rgba(127,127,127,.4);border-top-color:var(--on-accent)"></i>Desbloqueando…'; }, 300);
  await wait(800);
  clearTimeout(sp);
  go.textContent = 'Desbloquear';
  pw.disabled = false; busy = false;
  if (val !== 'donote') {
    pw.value = '';
    pw.focus();
    $('#pwField').classList.add('err');
    const er = $('#pwErr');
    er.hidden = false;
    er.textContent = 'Senha incorreta. Confira se o Caps Lock está ligado.';
    replay(er, 'status-swap');
    if (!reduced()) replay($('#lockCard'), 'shake');
    return;
  }
  unlock(false);
}
function unlock(instant) {
  if (!S.locked) return;
  S.locked = false;
  $('#shell').hidden = false;
  renderSide(); renderList(); renderEditor();
  if (S.panel) renderPanel();
  applyLayout();
  ago = 0; setSave(savedHTML(false), false);
  const l = $('#lock');
  const done = () => { l.hidden = true; l.innerHTML = ''; l.removeAttribute('data-state'); };
  if (instant) { done(); return; }
  l.dataset.state = 'closed';
  after(l, DUR.base, done);
}

/* ---------- primeiro uso ---------- */
let obStep = 0, obToken = 0;
const opt = (on, title, desc) => `<button class="opt${on ? ' on' : ''}" role="radio" aria-checked="${on}" data-opt><span class="radio${on ? ' on' : ''}"></span><span class="grow"><span class="b">${title}</span><span class="help">${desc}</span></span></button>`;
const back = (label = 'Voltar') => `<button class="btn gho" data-ob="back">${label}</button>`;
const STEPS = [
  { html: () => `${LOGO(40)}<h1>Suas notas, só no seu Nextcloud</h1><p>O DoNote guarda cada nota criptografada no seu Nextcloud. Neste computador, nada fica legível: as notas só aparecem na memória enquanto o app está aberto.</p>
    <div class="feat">${ic('lock', 18)}<div>Criptografia de ponta a ponta, num padrão aberto (age)</div></div>
    <div class="feat">${ic('cloud', 18)}<div>Um lugar só para tudo: a pasta que você escolher no seu Nextcloud</div></div>
    <div class="feat">${ic('key', 18)}<div>A chave é sua: dá para recuperar as notas mesmo sem o DoNote</div></div>
    <div class="obact"><button class="btn pri ml" data-ob="next">Começar</button></div>` },
  { html: () => `<h1>Este computador é seu ou do trabalho?</h1><p>A resposta ajusta alguns padrões de segurança deste computador. Você pode mudar tudo depois em Configurações.</p><div role="radiogroup" aria-label="Tipo de computador">${opt(false, 'Meu computador', 'Lembra o login do Nextcloud. Tranca o cofre após 15 minutos sem uso.')}${opt(false, 'Computador do trabalho ou compartilhado', 'Pede o login do Nextcloud a cada abertura e revoga o acesso ao fechar. Tranca o cofre após 5 minutos sem uso.')}</div>
    <div class="obact">${back()}<button class="btn pri ml dis" aria-disabled="true" data-ob="next" data-need="opt">Continuar</button></div>` },
  { html: () => `<h1>Qual é o endereço do seu Nextcloud?</h1><p>É o mesmo endereço que você usa para abrir o Nextcloud no navegador.</p><label class="lbl" for="obSrv">Servidor</label><div class="field"><input id="obSrv" value="nuvem.exemplo.com.br" spellcheck="false"></div><p class="help" id="obSrvMsg" style="margin:8px 0 0;min-height:18px"></p>
    <div class="obact">${back()}<button class="btn pri ml" data-ob="verify">Continuar</button></div>` },
  { html: () => `<h1>Entre no Nextcloud</h1><p>Entre com sua conta e aprove o acesso do DoNote. Sua senha do Nextcloud fica entre você e o servidor; o DoNote recebe só uma senha de aplicativo própria, que você pode revogar quando quiser.</p><div class="ph"><div class="col" style="align-items:center;gap:8px">${ic('server', 22)}<span>Página de login do Nextcloud</span></div></div>
    <div class="obact"><span class="row sm" id="obWait">${SPIN}Aguardando sua aprovação…</span><button class="btn gho ml" data-ob="back">Cancelar</button><button class="btn sec">Abrir no navegador</button></div>`, init: () => loginWait() },
  { html: () => `<h1>Onde guardar o cofre?</h1><p>Escolha uma pasta do seu Nextcloud. O DoNote cria lá dentro os arquivos criptografados das notas.</p><div class="row sm mut" style="margin-bottom:8px">${ic('folder', 14)}Arquivos</div>
    <div class="col" role="listbox" aria-label="Pastas" style="gap:2px"><button class="folder" role="option">${ic('folder')}Documentos</button><button class="folder" role="option">${ic('folder')}Fotos</button><button class="folder on" role="option" aria-selected="true">${ic('folder-plus')}DoNote<span class="chip ml" style="height:20px;font-size:12px">Será criada</span></button></div>
    <div class="obact">${back()}<button class="btn pri ml" data-ob="next">Continuar</button></div>` },
  { html: () => `<h1>Crie a senha do cofre</h1><p>Você vai digitar esta senha sempre que abrir o DoNote. Ela não é a senha do Nextcloud e nunca fica gravada em nenhum computador.</p>
    <label class="lbl" for="obPw">Senha do cofre</label><div class="field"><input id="obPw" type="password" value="papel musgo noturno teclado" autocomplete="new-password"></div><div class="meterbar"><i></i><i></i><i></i><i></i></div><div class="help">Forte</div>
    <label class="lbl" for="obPw2" style="margin-top:14px">Repita a senha</label><div class="field"><input id="obPw2" type="password" value="papel musgo noturno teclado" autocomplete="new-password"></div><div class="row help acc" style="gap:6px;margin-top:8px">${ic('check', 14, 2)}As senhas são iguais</div>
    <div class="obact">${back()}<button class="btn pri ml" data-ob="next">Criar cofre</button></div>` },
  { html: () => `<h1>Guarde sua chave de recuperação</h1><p>Se você esquecer a senha do cofre, esta chave é a única forma de recuperar suas notas. Guarde-a fora deste computador: num gerenciador de senhas ou no papel.</p><div class="key">AGE-SECRET-KEY-1 QX7F2 KD9LM 4R8TZ WN3PA 7HC6V JU2EB 5SY0D</div>
    <div class="row" style="margin-top:10px"><button class="btn sec sm-b">${ic('copy', 15)}Copiar chave</button></div>
    <div class="tk" style="margin-top:16px" data-obck><button class="check-box" role="checkbox" aria-checked="false" data-checked="false" aria-label="Guardei a chave de recuperação em um lugar seguro">${CHECK_SVG}</button><span>Guardei a chave de recuperação em um lugar seguro</span></div>
    <div class="obact"><button class="btn pri ml dis" aria-disabled="true" data-ob="next" data-need="key">Continuar</button></div>` },
  { html: () => `<h1>Trazer as notas que você já tem?</h1><p>O DoNote transforma subpastas em cadernos, mantém tags e datas e traz as imagens como anexos.</p><div role="radiogroup" aria-label="Importação">${opt(true, 'Importar de uma pasta', 'Funciona com cofres do Obsidian e com a exportação “Markdown + Front Matter” do Joplin. O DoNote só lê os arquivos; os originais não mudam.')}${opt(false, 'Começar do zero', 'Dá para importar depois, em Configurações, Geral.')}</div>
    <div class="obact">${back()}<button class="btn pri ml" data-ob="finish" id="obFinish">Escolher pasta…</button></div>` },
];
function openOb() {
  if (S.ob) return;
  closeAllLayers();
  if (S.locked) unlock(true);
  S.ob = true;
  obStep = 0;
  const o = $('#ob');
  o.innerHTML = `<div class="obtop"><div class="steps" id="obSteps">${'<i></i>'.repeat(8)}</div><div class="obn" id="obN"></div></div><div class="obstage" id="obStage"></div>`;
  o.removeAttribute('data-state');
  o.hidden = false;
  obRender(0);
}
function obRender(dir) {
  obToken++;
  const stage = $('#obStage');
  const old = $('.step:not([data-leaving])', stage);
  const card = document.createElement('div');
  card.className = 'obc step';
  card.innerHTML = STEPS[obStep].html();
  if (old) {
    if (dir) {
      old.dataset.leaving = '';
      old.inert = true;
      Object.assign(old.style, { position: 'absolute', left: '0', right: '0', top: '0' });
      old.dataset.anim = dir > 0 ? 'out-fwd' : 'out-back';
      after(old, DUR.fast, () => old.remove());
    } else old.remove();
  }
  if (dir) card.dataset.anim = dir > 0 ? 'in-fwd' : 'in-back';
  stage.appendChild(card);
  $$('#obSteps i').forEach((s, i) => {
    const on = i <= obStep, was = s.classList.contains('on');
    s.classList.toggle('on', on);
    if (!on) s.classList.remove('fill');
    else if (!was && dir > 0) replay(s, 'fill');
  });
  $('#obN').textContent = `Passo ${obStep + 1} de 8`;
  if (STEPS[obStep].init) STEPS[obStep].init(card);
  const f = $('input', card) || $('[data-ob="next"]:not(.dis), [data-ob="finish"]', card);
  if (f) f.focus({ preventScroll: true });
}
function obMove(d) { obStep = Math.max(0, Math.min(STEPS.length - 1, obStep + d)); obRender(d); }
async function loginWait() {
  const tk = obToken;
  await wait(1800);
  if (tk !== obToken || !S.ob) return;
  const w = $('#obWait');
  if (!w) return;
  w.innerHTML = `${ic('check-square', 15, 1.8, 'ic draw')}Acesso aprovado.`;
  w.classList.add('acc', 'b');
  replay(w, 'status-swap');
  await wait(600);
  if (tk !== obToken || !S.ob) return;
  obMove(1);
}
function finishOb(instant) {
  if (!S.ob) return;
  S.ob = false;
  obToken++;
  const o = $('#ob');
  const done = () => { o.hidden = true; o.innerHTML = ''; o.removeAttribute('data-state'); };
  if (instant) { done(); return; }
  o.dataset.state = 'closed';
  after(o, DUR.base, done);
}
$('#ob').addEventListener('click', async e => {
  const t = e.target;
  const o = t.closest('[data-opt]');
  if (o) {
    const g = o.parentElement;
    $$('[data-opt]', g).forEach(x => { const on = x === o; x.classList.toggle('on', on); x.setAttribute('aria-checked', on); $('.radio', x).classList.toggle('on', on); });
    const need = $('[data-need="opt"]', t.closest('.step'));
    if (need) { need.classList.remove('dis'); need.removeAttribute('aria-disabled'); }
    const fin = $('#obFinish');
    if (fin) { const first = $$('[data-opt]', g)[0] === o; fin.textContent = first ? 'Escolher pasta…' : 'Começar a usar'; }
    return;
  }
  const ck = t.closest('[data-obck]');
  if (ck) {
    const cb = $('.check-box', ck), on = cb.dataset.checked !== 'true';
    cb.dataset.checked = on; cb.setAttribute('aria-checked', on);
    if (on && !reduced()) { cb.dataset.anim = 'check'; after(cb, DUR.base, () => cb.removeAttribute('data-anim')); }
    const need = $('[data-need="key"]', t.closest('.step'));
    if (need) { need.classList.toggle('dis', !on); on ? need.removeAttribute('aria-disabled') : need.setAttribute('aria-disabled', 'true'); }
    return;
  }
  const f = t.closest('.folder');
  if (f) { $$('.folder', f.parentElement).forEach(x => { x.classList.toggle('on', x === f); x.setAttribute('aria-selected', x === f); }); return; }
  const b = t.closest('[data-ob]');
  if (!b || b.classList.contains('dis')) return;
  const a = b.dataset.ob;
  if (a === 'next') obMove(1);
  else if (a === 'back') obMove(-1);
  else if (a === 'finish') finishOb(false);
  else if (a === 'verify') {
    const tk = obToken;
    b.classList.add('dis');
    const msg = $('#obSrvMsg');
    const sp = setTimeout(() => { if (tk === obToken) { msg.innerHTML = `<span class="row" style="gap:6px">${SPIN}Verificando…</span>`; replay(msg, 'status-swap'); } }, 300);
    await wait(900);
    clearTimeout(sp);
    if (tk !== obToken) return;
    obMove(1);
  }
});

/* ---------- cliques e teclado no app ---------- */
function act(name, el) {
  const map = {
    new: () => newNote(), search: () => openPalette(false), lock: () => lock(), empty: () => askEmptyTrash(),
    tag: () => addTag(el), copy: () => copyCode(el), img: () => openImage(el), retry: () => retryNet(el),
    closePanel: () => togglePanel(false), hist: () => togglePanel(), more: () => openDotsMenu(), bell: () => openBellMenu(),
    showList: () => openDrawer(),
  };
  if (map[name]) map[name]();
}
$('#frame').addEventListener('click', e => {
  const t = e.target;
  if (t.closest('#ob, #lock, .palette, .menu, .dlg, .toast')) return;
  const ck = t.closest('.check-box');
  if (ck) { toggleTask(ck); return; }
  const tk = t.closest('.tk');
  if (tk) { toggleTask($('.check-box', tk)); return; }
  const j = t.closest('[data-jump]');
  if (j) { e.preventDefault(); jumpTo(j.dataset.jump); return; }
  const a = t.closest('[data-act]');
  if (a) { act(a.dataset.act, a); return; }
  const nv = t.closest('#side [data-view]');
  if (nv) { setView(nv.dataset.view); return; }
  const nb = t.closest('#side [data-nb]');
  if (nb) { if (nb.hasAttribute('data-leaf')) openNb(nb.dataset.nb); else toggleNb(nb.dataset.nb); return; }
  const it = t.closest('.item[data-id]');
  if (it) { const inDrawer = !!it.closest('.list-drawer'); selectNote(it.dataset.id); if (inDrawer) closeDrawer(); return; }
  const ver = t.closest('[data-ver]');
  if (ver) { $$('[data-ver]').forEach(v => v.classList.toggle('on', v === ver)); }
});
$('#frame').addEventListener('contextmenu', e => {
  const it = e.target.closest('.item[data-id]');
  if (!it || S.view === 'trash') return;
  e.preventDefault();
  selectNote(it.dataset.id);
  const [x, y] = local(e.clientX, e.clientY);
  openMenu(noteMenu(it.dataset.id), x, y, 'left top', null);
});
document.addEventListener('keydown', e => {
  const mod = e.metaKey || e.ctrlKey, k = e.key;
  if (S.ob || S.locked) return;
  if (mod && (k === 'k' || k === 'K')) { e.preventDefault(); openPalette(true); return; }
  if (mod && (k === 'p' || k === 'P')) { e.preventDefault(); openPalette(true, 'notes'); return; }
  if (mod && (e.code === 'Backslash' || e.code === 'IntlBackslash' || k === '\\' || k === '|')) { e.preventDefault(); e.shiftKey ? toggleFocus() : toggleSide(); return; }
  if (mod && e.shiftKey && (k === 'h' || k === 'H')) { e.preventDefault(); togglePanel(); return; }
  if (mod && (k === 'l' || k === 'L')) { e.preventDefault(); lock(); return; }
  if (mod && (k === 'n' || k === 'N')) { e.preventDefault(); newNote(); return; }
  if (pal || dlg) return;
  if (k === 'Escape') {
    if (viewer) { closeImage(); return; }
    if (menu) { closeMenu(); return; }
    if (drawer) { closeDrawer(); return; }
    if (S.focus) { toggleFocus(false); return; }
    return;
  }
  const it = document.activeElement && document.activeElement.closest && document.activeElement.closest('.item[data-id]');
  if (it && (k === 'ArrowDown' || k === 'ArrowUp')) {
    e.preventDefault();
    const box = it.closest('#list, .list-drawer');
    const items = $$('.item[data-id]', box);
    const i = Math.max(0, Math.min(items.length - 1, items.indexOf(it) + (k === 'ArrowDown' ? 1 : -1)));
    items[i].focus({ preventScroll: false });
    selectNote(items[i].dataset.id);
    return;
  }
  if (it && (k === 'Delete' || (mod && k === 'Backspace')) && S.view !== 'trash') {
    e.preventDefault();
    const nxt = nextAfter(it.dataset.id);
    trashNote(it.dataset.id);
    const ne = nxt && $(`#list .item[data-id="${nxt}"]`);
    if (ne) ne.focus({ preventScroll: true });
    return;
  }
  const nbRow = document.activeElement && document.activeElement.closest && document.activeElement.closest('#side [data-nb]:not([data-leaf])');
  if (nbRow && (k === 'ArrowRight' || k === 'ArrowLeft')) {
    e.preventDefault();
    const want = k === 'ArrowRight';
    if (S.open[nbRow.dataset.nb] !== want) toggleNb(nbRow.dataset.nb);
  }
});

/* ---------- controles da página ---------- */
function segSet(seg, v, instant) {
  const ind = $('.seg-ind', seg);
  let cur = null;
  for (const b of $$('button', seg)) { const on = b.dataset.v === v; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); if (on) cur = b; }
  if (!cur) return;
  if (instant) ind.style.transition = 'none';
  ind.style.width = cur.offsetWidth + 'px';
  ind.style.transform = `translateX(${cur.offsetLeft}px)`;
  if (instant) { void ind.offsetWidth; ind.style.transition = ''; }
}
function setTheme(t) { S.theme = t; root.dataset.dn = t; segSet($('#segTheme'), t, false); }
function setThemeVT(t) { if (t === S.theme) return; vt(() => setTheme(t), 'vt-theme'); }
function setMotion(v) { if (v === 'reduced') root.dataset.motion = 'reduced'; else root.removeAttribute('data-motion'); segSet($('#segMotion'), v, false); }
$('#segTheme').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setThemeVT(b.dataset.v); });
$('#segMotion').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setMotion(b.dataset.v); });
for (const seg of ['#segTheme', '#segMotion']) $(seg).addEventListener('keydown', e => {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
  const bs = $$('button', e.currentTarget), i = bs.indexOf(document.activeElement);
  const n = bs[(i + (e.key === 'ArrowRight' ? 1 : bs.length - 1)) % bs.length];
  n.focus(); n.click();
});
$('#swSlow').addEventListener('click', e => {
  const on = e.currentTarget.getAttribute('aria-checked') !== 'true';
  e.currentTarget.setAttribute('aria-checked', on);
  e.currentTarget.classList.toggle('on', on);
  K = on ? 5 : 1;
  root.style.setProperty('--k', K);
});

/* catálogo */
async function run(fn, opts = {}) {
  if (S.ob && !opts.ob) finishOb(true);
  if (S.locked && !opts.lock) unlock(true);
  const r = $('#stage').getBoundingClientRect();
  if (r.top < -60 || r.top > innerHeight * 0.4) {
    $('#stage').scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
    await wait(reduced() ? 60 : 520);
  }
  fn();
}
function normalLayout() {
  closeDrawer(true);
  if (S.focus || S.panel || !S.side) { S.focus = false; S.panel = false; S.side = true; applyLayout(); }
}
function showNote(id, view = 'nb', nb = 'DoNote') {
  normalLayout();
  if (S.view !== view || S.nb !== nb) { S.view = view; S.nb = nb; renderSide(); renderList(); }
  if (!NOTES.some(n => n.id === id)) { const f = visibleNotes()[0]; id = f && f.id; }
  if (S.sel !== id) selectNote(id);
}
function demoTip() { const b = $('#btnHist'); hideTip(true); scheduleTip(b); setTimeout(() => { if (tipFor === b) hideTip(); }, 2600); }
function demoContext() {
  if (S.view !== 'nb' && S.view !== 'all') showNote('n1'); else normalLayout();
  const it = $(`#list .item[data-id="${S.sel}"]`) || $('#list .item[data-id]');
  if (!it) return;
  const r = rectLocal(it);
  openMenu(noteMenu(it.dataset.id), r.l + 90, r.t + r.h / 2, 'left top', null);
}
function demoCheckNote() {
  showNote('n1');
  const sc = $('#scroller'), h = $('#h-oque', sc);
  if (h) sc.scrollTop = Math.max(0, h.offsetTop - 60);
  setTimeout(() => {
    const boxes = $$('#art .tk .check-box');
    const cb = boxes.find(b => b.dataset.checked !== 'true') || boxes[2];
    if (cb) toggleTask(cb);
  }, 150);
}
function demoTasks() {
  normalLayout();
  if (!TASKS.length) { TASKS = [{ id: 't9', t: 'Comprar filtro da cafeteira', note: 'Lista do mercado' }]; }
  if (S.view !== 'tasks') { S.view = 'tasks'; renderSide(); renderList(); }
  setTimeout(() => { const cb = $('#list .titem .check-box'); if (cb) toggleTask(cb); }, 350);
}
function demoTrash() {
  if (S.view !== 'nb' || S.nb !== 'DoNote') showNote(S.sel); else normalLayout();
  if (!visibleNotes().length) { NOTES.unshift({ id: 'r' + (++seq), nb: 'DoNote', t: 'Nota de teste', s: 'Criada para o exemplo.', m: ['agora'] }); renderList(); }
  const id = visibleIds().includes(S.sel) ? S.sel : visibleNotes()[0].id;
  trashNote(id);
}
function demoMove() {
  if (S.view !== 'nb' || S.nb !== 'DoNote') showNote(S.sel); else normalLayout();
  if (!S.open.Pessoal) toggleNb('Pessoal');
  const id = visibleIds().includes(S.sel) ? S.sel : (visibleNotes()[0] || {}).id;
  if (id) moveNote(id, 'Casa');
}
function demoImage() {
  showNote('n1');
  const sc = $('#scroller'), f = $('.shot', sc);
  if (!f) return;
  sc.scrollTop = Math.max(0, f.offsetTop - 120);
  setTimeout(() => openImage(f), 120);
}
function demoCopy() {
  showNote('n1');
  const sc = $('#scroller'), b = $('[data-act="copy"]', sc);
  if (!b) return;
  sc.scrollTop = Math.max(0, b.parentElement.offsetTop - 160);
  setTimeout(() => copyCode(b), 150);
}
function demoJump() { showNote('n1'); $('#scroller').scrollTop = 0; setTimeout(() => jumpTo('h-esboco'), 250); }
function demoDrawer() {
  if (S.focus) S.focus = false;
  if (!listOverlay()) { togglePanel(true); setTimeout(openDrawer, D('slow') + 120); } else openDrawer();
}
async function demoWrong() {
  if (!S.locked) lock();
  await wait(300);
  const pw = $('#pw');
  if (!pw) return;
  pw.value = 'senha errada';
  tryUnlock();
}
function demoKeyNav() {
  if (S.view !== 'nb' && S.view !== 'all') showNote('n1'); else normalLayout();
  const items = $$('#list .item[data-id]');
  if (!items.length) return;
  let i = items.findIndex(x => x.dataset.id === S.sel);
  i = (i + 1) % items.length;
  items[i].focus({ preventScroll: true });
  selectNote(items[i].dataset.id);
}
const CAT = [
  ['Resposta ao toque', [
    ['Pressionar', 'Escala 0,97 em 100 ms. Clique e segure qualquer botão do app.', null],
    ['Dica', '600 ms parado sobre um botão de ícone; aparece em 100 ms. Pelo Tab, na hora.', demoTip],
  ]],
  ['Camadas', [
    ['Menu suspenso', 'Cresce de 0,96 a partir do botão ⋯ em 150 ms; sai em 100 ms.', () => { normalLayout(); openDotsMenu(); }],
    ['Menu de contexto', 'Botão direito numa nota: cresce a partir do ponteiro.', demoContext],
    ['Popover de lembrete', 'Igual ao menu, a partir do sino.', () => { normalLayout(); openBellMenu(); }],
    ['Paleta pelo botão Buscar', 'Esmaece, desce 4 px e cresce de 0,98 em 150 ms.', () => openPalette(false)],
    ['Paleta pelo atalho ⌘K', 'Nenhuma animação: aparece no mesmo quadro. Esc fecha igual.', () => openPalette(true)],
    ['Diálogo', 'Fundo em 200 ms; a caixa cresce de 0,96, do centro. Sai em 150 ms.', askEmptyTrash],
    ['Aviso temporário', 'Sobe 8 px em 200 ms; desce 4 px e some em 150 ms. Fica 6 s.', () => toast('Link da nota copiado.', 'copy')],
    ['Faixa de rede insegura', 'Abre espaço em 200 ms e empurra a nota; a barra de status passa a mostrar a fila.', () => setBanner(!S.banner)],
  ]],
  ['Layout', [
    ['Barra lateral ⌘\\', 'Esmaece e anda 24 px; lista e editor ocupam o espaço em 260 ms.', toggleSide],
    ['Histórico ⌘⇧H', 'Painel entra 24 px da direita em 260 ms; a lista sai do layout por falta de espaço.', () => togglePanel()],
    ['Lista em sobreposição', 'Com o painel aberto, a lista abre por cima do editor: 12 px e esmaecimento, 200 ms.', demoDrawer],
    ['Modo foco ⌘⇧\\', 'Barra lateral e lista esmaecem; a coluna da nota vai ao centro.', () => toggleFocus()],
    ['Tema', 'Esmaecimento cruzado da janela, 250 ms.', () => setThemeVT(S.theme === 'dark' ? 'light' : 'dark')],
    ['Imagem em tela cheia', 'A imagem cresce do lugar dela até o centro em 260 ms e volta em 200 ms.', demoImage],
  ]],
  ['Listas e tarefas', [
    ['Nota nova', 'Nada desliza: o item nasce com um destaque que se apaga em 900 ms.', () => { normalLayout(); newNote(); }],
    ['Mover para a lixeira', 'Sai em 100 ms e os de baixo sobem em 200 ms. Desfazer devolve com destaque.', demoTrash],
    ['Mover para outro caderno', 'Igual, e o caderno de destino recebe o destaque.', demoMove],
    ['Expandir caderno', 'Só a seta gira (150 ms); os subcadernos aparecem de uma vez.', () => { normalLayout(); toggleNb('Estudos'); }],
    ['Marcar tarefa na nota', 'Cor, marca desenhada e risco que cresce; a caixa cresce 8% e volta.', demoCheckNote],
    ['Concluir na vista Tarefas', 'Fica 1,2 s no lugar e depois sai; o aviso traz Desfazer.', demoTasks],
    ['Etiqueta nova', 'Esmaece e cresce de 0,96 em 150 ms.', () => { showNote('n1'); const b = $('#art [data-act="tag"]'); if (b) addTag(b); }],
  ]],
  ['Estado e acesso', [
    ['Salvamento lento', 'Envio de 2,4 s: "Salvando…" aparece após 1 s, fica no mínimo 500 ms; a marca do salvo é desenhada.', () => save(2400)],
    ['Barra de progresso', 'Cada avanço preenche em 260 ms.', demoProgress],
    ['Copiar bloco de código', 'O ícone vira a marca por 1,5 s.', demoCopy],
    ['Ir para título', 'Rolagem suave até "Esboço" e destaque que se apaga.', demoJump],
    ['Trancar o cofre', 'Sem animação: o conteúdo some no mesmo quadro.', lock, { lock: true }],
    ['Senha errada', 'O cartão treme 400 ms; o campo é limpo e continua focado.', demoWrong, { lock: true }],
    ['Primeiro uso', 'Cartões entram 16 px na direção do avanço; o indicador preenche da esquerda.', openOb, { ob: true }],
  ]],
];
$('#groups').innerHTML = CAT.map(([g, rows], gi) => `<div class="g"><h3>${g}</h3>${rows.map(([n, d, f], ri) => `<div class="crow"><div><div class="n">${n}</div><div class="d">${d}</div></div>${f ? `<button class="btn sec sm-b" data-cat="${gi}.${ri}">Mostrar</button>` : ''}</div>`).join('')}</div>`).join('');
$('#groups').addEventListener('click', e => {
  const b = e.target.closest('[data-cat]');
  if (!b) return;
  const [gi, ri] = b.dataset.cat.split('.').map(Number);
  const row = CAT[gi][1][ri];
  run(row[2], row[3] || {});
});
$('#neverKeys').addEventListener('click', () => run(demoKeyNav));
$('#neverPal').addEventListener('click', () => run(() => openPalette(true)));
$('#neverLock').addEventListener('click', () => run(lock, { lock: true }));

/* medidor */
let lastN = -1;
function tick() {
  const n = document.getAnimations().filter(a => a.playState === 'running' && !/^-ua-mix-blend/.test(a.animationName || '')).length;
  if (n !== lastN) { lastN = n; $('#anCount').textContent = n; $('#anWord').textContent = n === 1 ? 'animação rodando agora' : 'animações rodando agora'; }
  requestAnimationFrame(tick);
}

/* escala do quadro */
const ro = new ResizeObserver(() => {
  const w = $('.stagewrap').clientWidth - 40;
  SC = Math.min(1, w / 1240);
  $('#stage').style.setProperty('--s', SC);
});
ro.observe($('.stagewrap'));

/* início */
const sysDark = matchMedia('(prefers-color-scheme: dark)');
const sysReduce = matchMedia('(prefers-reduced-motion: reduce)');
S.theme = root.dataset.theme === 'dark' || (!root.dataset.theme && sysDark.matches) ? 'dark' : 'light';
root.dataset.dn = S.theme;
if (sysReduce.matches) root.dataset.motion = 'reduced';
new MutationObserver(() => { const t = root.dataset.theme; if (t === 'dark' || t === 'light') setTheme(t); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
sysReduce.addEventListener('change', e => setMotion(e.matches ? 'reduced' : 'full'));
renderSide(); renderList(); renderEditor(); applyLayout();
setSave(savedHTML(false), false);
segSet($('#segTheme'), S.theme, true);
segSet($('#segMotion'), reduced() ? 'reduced' : 'full', true);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { segSet($('#segTheme'), S.theme, true); segSet($('#segMotion'), reduced() ? 'reduced' : 'full', true); });
requestAnimationFrame(tick);
}
