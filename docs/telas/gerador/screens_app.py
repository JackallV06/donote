from base import *
import base

def editor_ideias():
    return f'<article class="art">{note_header("Ideias para o DoNote")}{ideias_body()}</article>'

def a13():
    return app_frame(sidebar("DoNote"), notelist(), main_area(toolbar(), editor_ideias(), statusbar("saved")))

def a15():
    task_bar = (f'<div class="row" style="flex-wrap:wrap;gap:8px;margin-top:14px;padding:10px 12px;border-radius:10px;background:var(--bg-list);border:1px solid var(--border)">'
                f'<label class="tk b" style="font-size:14px"><input type="checkbox">Concluída</label>'
                f'<span style="width:1px;height:20px;background:var(--border-strong);margin:0 4px"></span>'
                f'<button class="chip" aria-expanded="true" style="height:28px;background:var(--accent-soft);color:var(--accent-text);font-weight:600">{ic("calendar",14)}Prazo: amanhã, 09:00</button>'
                f'<button class="chip" style="height:28px;background:var(--bg-raised);box-shadow:inset 0 0 0 1px var(--border-strong)">{ic("bell",14)}Lembrete: 15 min antes</button></div>')
    body = ('<div class="body"><p>Testar o login pelo Nextcloud de teste em Docker e depois pelo servidor real.</p>'
            + tasks_html([("Abrir a janela de login dentro do app", True), ("Aprovar o acesso no Nextcloud", False), ("Conferir a senha de aplicativo no keyring", False), ("Revogar ao sair da conta", False)]) + '</div>')
    art = f'<article class="art">{note_header("Testar Login Flow v2", ("projeto",), "Editado ontem", task_bar)}{body}</article>'
    # popover do seletor de prazo
    days_hdr = "".join(f'<span class="xs mut b" style="text-align:center">{d}</span>' for d in ["D", "S", "T", "Q", "Q", "S", "S"])
    cells = ""
    for i in range(35):
        day = i - 1  # dez/2026 começa numa terça (índice 2)
        d = i - 1
        num = i - 1
        n = i - 1
    start = 2
    cells = ""
    for i in range(35):
        dnum = i - start + 1
        if dnum < 1 or dnum > 31:
            cells += '<span></span>'
            continue
        st = "height:32px;border-radius:8px;font-size:13px;text-align:center;width:100%"
        if dnum == 16:
            st += ";background:var(--accent);color:var(--on-accent);font-weight:700"
            cells += f'<button style="{st}" aria-pressed="true" aria-label="16 de dezembro, selecionado">{dnum}</button>'
        elif dnum == 15:
            st += ";box-shadow:inset 0 0 0 1px var(--accent);font-weight:700"
            cells += f'<button style="{st}" aria-label="15 de dezembro, hoje">{dnum}</button>'
        else:
            cells += f'<button style="{st}">{dnum}</button>'
    quick = "".join(f'<button class="mi{" hl" if q == "Amanhã às 9h" else ""}">{q}</button>' for q in ["Hoje às 18h", "Amanhã às 9h", "Próxima segunda às 9h", "Em uma semana"])
    pop = (f'<div class="pop" role="dialog" aria-label="Prazo e lembrete" style="position:absolute;left:790px;top:198px;width:540px;display:flex">'
           f'<div class="col" style="width:200px;padding:8px;border-right:1px solid var(--border)"><div class="xs mut b" style="padding:6px 10px">Atalhos</div>{quick}'
           f'<div class="msep"></div><button class="mi">{ic("x",14)}Sem prazo</button></div>'
           f'<div class="col grow" style="padding:14px 16px;gap:10px">'
           f'<div class="row"><button class="ib" aria-label="Mês anterior">{ic("chev-l")}</button><span class="b grow" style="text-align:center">Dezembro de 2026</span><button class="ib" aria-label="Próximo mês">{ic("chev-r")}</button></div>'
           f'<div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:2px">{days_hdr}{cells}</div>'
           f'<div class="row" style="gap:10px"><div class="col grow"><label class="lbl" for="hr">Hora</label><div class="field" style="height:34px"><input id="hr" {val("09:00")}></div></div>'
           f'<div class="col grow"><label class="lbl">Lembrete</label><button class="field sel" style="height:34px">15 min antes{ic("chev-d",14)}</button></div></div>'
           f'<div class="row" style="justify-content:flex-end;gap:8px;margin-top:2px"><button class="btn gho sm-b">Cancelar</button><button class="btn pri sm-b">Aplicar</button></div></div></div>')
    return app_frame(sidebar("DoNote"), notelist(sel=2), main_area(toolbar(on="check-square"), art, statusbar("saved")), overlay=pop)

def a16():
    def grp(title, n, items, open_=True, tone=""):
        ch = ic("chev-d" if open_ else "chev-r", 12, 2)
        h = f'<button class="row xs b {tone}" aria-expanded="{"true" if open_ else "false"}" style="padding:10px 8px 4px;gap:6px;width:100%">{ch}{title}<span class="mut" style="font-weight:400">{n}</span></button>'
        return h + ("".join(items) if open_ else "")
    def t(title, crumb, due, tone="", on=False, done=False):
        cls = "item on" if on else "item"
        box = (f'<span class="cbx" style="background:var(--accent);border-color:var(--accent)"></span>' if done else '<span class="cbx"></span>')
        d = f'<span class="{tone} b row" style="gap:4px">{ic("bell",13,1.6)}{due}</span>' if due else ""
        return (f'<button class="{cls}" style="flex-direction:row;align-items:flex-start;gap:10px;padding:10px 12px">{box}<span class="col grow" style="gap:3px">'
                f'<span class="t" style="font-size:14.5px">{title}</span><span class="meta"><span>{crumb}</span>{d}</span></span></button>')
    lst = ('<section class="list" aria-label="Tarefas"><div class="lh"><div class="grow"><h2>Tarefas</h2><div class="sm mut">6 abertas, 1 vencida</div></div>'
           f'<button class="ib" aria-label="Nova tarefa (⌘⇧N)">{ic("plus")}</button></div>'
           + grp("Vencidas", "1", [t("Revisar plano de backup", "Projetos / DoNote", "Venceu ontem", "dgr", on=True)], tone="dgr")
           + grp("Hoje", "1", [t("Pagar condomínio", "Pessoal / Casa", "Hoje, 18:00", "wrn")])
           + grp("Próximos 7 dias", "2", [t("Testar Login Flow v2", "Projetos / DoNote", "Amanhã, 09:00", "wrn"), t("Levar o carro à revisão", "Pessoal", "Sex., 08:30", "mut")])
           + grp("Sem prazo", "2", [t("Ler sobre CodeMirror 6", "Leituras", ""), t("Separar receitas de Natal", "Pessoal / Receitas", "")])
           + grp("Concluídas", "14", [], open_=False) + '</section>')
    task_bar = (f'<div class="row" style="flex-wrap:wrap;gap:8px;margin-top:14px;padding:10px 12px;border-radius:10px;background:var(--danger-soft);border:1px solid var(--danger-border)">'
                f'<label class="tk b" style="font-size:14px"><input type="checkbox">Concluída</label><span style="width:1px;height:20px;background:var(--border-strong);margin:0 4px"></span>'
                f'<button class="chip" style="height:28px;background:var(--bg-raised);color:var(--danger);font-weight:600">{ic("calendar",14)}Venceu ontem, 18:00</button>'
                f'<button class="chip" style="height:28px;background:var(--bg-raised)">{ic("bell",14)}Lembrete: no prazo</button></div>')
    body = ('<div class="body"><p>Conferir quantas versões o Nextcloud guarda e por quanto tempo.</p>'
            + tasks_html([("Ver a configuração do app Versions no servidor", False), ("Guardar a chave de recuperação no gerenciador de senhas", True)]) + '</div>')
    art = f'<article class="art">{note_header("Revisar plano de backup", ("revisar",), "Editado em 10 dez.", task_bar)}{body}</article>'
    return app_frame(sidebar("Tarefas"), lst, main_area(toolbar(on="check-square"), art, statusbar("saved")))

def a17():
    head = (f'<div style="padding:0 4px 8px"><div class="field foc" style="height:38px">{ic("search",15,1.6,style="color:var(--text-muted)")}<input aria-label="Buscar em todas as notas" {val("backup")}>'
            f'<button class="ib" style="width:26px;height:26px" aria-label="Limpar busca">{ic("x",13)}</button></div>'
            f'<div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap"><span class="chip" style="background:var(--accent-soft);color:var(--accent-text);font-weight:600">tag: revisar<button aria-label="Remover filtro tag: revisar" style="display:inline-flex">{ic("x",12,2)}</button></span>'
            f'<span class="xs mut">3 resultados em 128 notas</span></div></div>')
    res = [dict(t="Revisar plano de backup", s="Conferir a retenção de versões no Nextcloud e guardar a chave de recuperação. O <mark>backup</mark> do servidor roda às 3h.", m=[("txt", "Projetos / DoNote"), ("late", "Venceu ontem")], task=True),
           dict(t="Referências de interface", s="…o Things mostra o <mark>backup</mark> como item de menu, não como tela…", m=[("txt", "Projetos / DoNote"), ("chip", "revisar")]),
           dict(t="Checklist do computador novo", s="Antes de formatar: <mark>backup</mark> das fotos, exportar senhas, conferir o Nextcloud.", m=[("txt", "Pessoal"), ("chip", "revisar")])]
    lst = (f'<section class="list" aria-label="Resultados da busca"><div class="lh"><h2 class="grow">Buscar</h2><button class="ib" aria-label="Fechar busca (Esc)">{ic("x")}</button></div>'
           + head + "".join(note_item(n, i == 0) for i, n in enumerate(res)) + '</section>')
    body = ('<div class="body"><p>Conferir quantas versões o Nextcloud guarda e por quanto tempo. O <mark>backup</mark> do servidor roda às 3h.</p>'
            + tasks_html([("Ver a configuração do app Versions no servidor", False), ("Guardar a chave de recuperação no gerenciador de senhas", True)]) + '</div>')
    bar = (f'<div class="row" style="height:40px;padding:0 12px 0 28px;border-bottom:1px solid var(--border);background:var(--bg-list);font-size:13px;gap:8px">'
           f'{ic("search",14)}<span>1 de 1 ocorrência de “backup” nesta nota</span><button class="ib ml" aria-label="Ocorrência anterior">{ic("chev-l",14)}</button><button class="ib" aria-label="Próxima ocorrência">{ic("chev-r",14)}</button></div>')
    art = f'<article class="art">{note_header("Revisar plano de backup", ("revisar",), "Editado em 10 dez.")}{body}</article>'
    return app_frame(sidebar("Todas"), lst, main_area(toolbar(), art, statusbar("saved"), extra_top=bar))

def palette(kind="k"):
    if kind == "k":
        inp = val("lemb")
        rows = (f'<div class="xs mut b" style="padding:10px 16px 4px">Comandos</div><div class="col" style="padding:0 8px">'
                f'<button class="mi hl" style="height:40px">{ic("bell")}Definir lembrete nesta nota<span class="kbd ml">⌘⇧L</span></button>'
                f'<button class="mi" style="height:40px">{ic("check-square")}Ver tarefas com lembrete</button></div>'
                f'<div class="xs mut b" style="padding:10px 16px 4px">Notas</div><div class="col" style="padding:0 8px 8px">'
                f'<button class="mi" style="height:48px">{ic("file")}<span class="col"><span>Revisar plano de backup</span><span class="xs mut">Projetos / DoNote</span></span><span class="ml xs dgr b">Venceu ontem</span></button>'
                f'<button class="mi" style="height:48px">{ic("file")}<span class="col"><span>Pagar condomínio</span><span class="xs mut">Pessoal / Casa</span></span><span class="ml xs wrn b">Hoje, 18:00</span></button></div>')
        ph = "Comando ou nota"
    else:
        inp = val("ref")
        rows = (f'<div class="xs mut b" style="padding:10px 16px 4px">Notas</div><div class="col" style="padding:0 8px 8px">'
                f'<button class="mi hl" style="height:48px">{ic("file")}<span class="col"><span><b>Ref</b>erências de interface</span><span class="xs mut">Projetos / DoNote</span></span><span class="ml xs mut">12 dez.</span></button>'
                f'<button class="mi" style="height:48px">{ic("file")}<span class="col"><span>Receitas de <b>ref</b>eição rápida</span><span class="xs mut">Pessoal / Receitas</span></span><span class="ml xs mut">3 dez.</span></button>'
                f'<button class="mi" style="height:48px">{ic("file")}<span class="col"><span><b>Ref</b>orma da cozinha</span><span class="xs mut">Pessoal / Casa</span></span><span class="ml xs mut">20 nov.</span></button>'
                f'<button class="mi" style="height:40px">{ic("plus")}Criar nota “ref”<span class="kbd ml">⌘Enter</span></button></div>')
        ph = "Ir para uma nota pelo título"
    foot = (f'<div class="row xs mut" style="gap:16px;padding:10px 16px;border-top:1px solid var(--border)">'
            f'<span class="row" style="gap:4px"><span class="kbd">↑</span><span class="kbd">↓</span>navegar</span><span class="row" style="gap:4px"><span class="kbd">Enter</span>abrir</span><span class="row" style="gap:4px"><span class="kbd">Esc</span>fechar</span></div>')
    return (f'<div class="pop" role="dialog" aria-label="{ph}" style="width:600px;overflow:hidden">'
            f'<label class="row" style="height:54px;padding:0 16px;gap:10px;border-bottom:1px solid var(--border);color:var(--text-muted)">{ic("search",18)}'
            f'<input aria-label="{ph}" placeholder="{ph}" {inp} style="flex:1;border:0;background:transparent;font:inherit;font-size:17px;color:var(--text);outline:none"><span class="kbd">Esc</span></label>{rows}{foot}</div>')

def a18():
    return ('<div class="sheet"><h1>Paleta de comandos e Ir para nota</h1><p>Abrem centralizadas a 110 px do topo da janela, com o fundo escurecido (token overlay). Mesmo componente, conteúdos diferentes.</p>'
            '<div class="row" style="gap:48px;align-items:flex-start;flex-wrap:wrap">'
            f'<div class="col"><div class="cap">Paleta de comandos, ⌘K</div>{palette("k")}</div>'
            f'<div class="col"><div class="cap">Ir para nota, ⌘P</div>{palette("p")}</div></div></div>')

def a19():
    vers = [("Hoje, 17:20", "Atual", False), ("Hoje, 16:58", "2 linhas a mais e 1 a menos na versão atual", True), ("Ontem, 22:10", "", False), ("12 de dez., 09:31", "", False), ("10 de dez., 18:04", "", False)]
    v = ""
    for t, s, on in vers:
        if s == "Atual":
            v += f'<button class="row" style="padding:10px 12px;border-radius:10px;width:100%">{t}<span class="chip ml" style="background:var(--accent-soft);color:var(--accent-text);font-weight:700;height:22px">Atual</span></button>'
        elif on:
            v += f'<button aria-current="true" class="col" style="gap:2px;padding:10px 12px;border-radius:10px;width:100%;background:var(--bg-raised);box-shadow:0 0 0 1.5px var(--accent)"><span class="b">{t}</span><span class="sm mut">{s}</span></button>'
        else:
            v += f'<button style="padding:10px 12px;border-radius:10px;width:100%">{t}</button>'
    diff = (f'<div class="col" style="gap:4px;padding:12px;border:1px solid var(--border);border-radius:10px;background:var(--bg-raised);font-size:13.5px">'
            f'<div class="xs mut" style="margin-bottom:4px">O que mudou de 16:58 até agora</div>'
            f'<div class="row" style="gap:8px;padding:4px 8px;border-radius:6px;background:var(--diff-del)"><span class="b" style="color:var(--warning)" aria-label="removida">−</span>[ ] Cadernos, tags e busca</div>'
            f'<div class="row" style="gap:8px;padding:4px 8px;border-radius:6px;background:var(--diff-add)"><span class="b acc" aria-label="adicionada">+</span>[x] Cadernos, tags e busca</div>'
            f'<div class="row" style="gap:8px;padding:4px 8px;border-radius:6px;background:var(--diff-add)"><span class="b acc" aria-label="adicionada">+</span>[ ] Histórico de versões</div></div>')
    panel = (f'<aside aria-label="Histórico de versões" style="flex:0 0 360px;background:var(--bg-list);border-left:1px solid var(--border);padding:16px 18px;display:flex;flex-direction:column;gap:12px">'
             f'<div class="row"><h2 style="margin:0;font-size:17px;font-weight:700">Histórico de versões</h2><button class="ib ml" aria-label="Fechar histórico (Esc)">{ic("x")}</button></div>'
             '<p class="sm mut" style="margin:0;line-height:1.5">Versões guardadas pelo seu Nextcloud, conforme as regras de retenção dele. Restaurar cria uma versão nova; nada é apagado.</p>'
             f'<div class="col" style="gap:2px">{v}</div>{diff}'
             f'<div class="col" style="gap:8px;margin-top:4px"><button class="btn pri full">{ic("restore",15)}Restaurar esta versão</button><button class="btn sec full">Copiar o texto desta versão</button></div></aside>')
    old = ('<div class="body"><p>Um app de notas que <strong>não deixa rastro legível</strong> no computador do trabalho. Tudo fica no meu Nextcloud, criptografado, e some da memória quando eu fecho o app.</p>'
           '<h2>O que não pode faltar</h2>' + tasks_html([("Cadernos, tags e busca", False), ("Markdown com prévia ao vivo", True), ("Tarefas com prazo e lembrete", False)]) + '<h2>Atalhos</h2><p>Use <span class="code">⌘K</span> para qualquer comando.</p></div>')
    ban = f'<div class="banner i" style="margin:16px 28px 0">{ic("history",16)}<span>Você está vendo a versão de <b>hoje, 16:58</b>, só para leitura. Para editar, volte para a versão atual.</span><button class="btn sec sm-b ml">Voltar para a atual</button></div>'
    art = f'<article class="art" style="padding-top:24px">{note_header("Ideias para o DoNote", ("ideias", "projeto"), "Versão de hoje, 16:58")}{old}</article>'
    return app_frame(sidebar("DoNote"), main_area(toolbar(on="history"), art, statusbar("saved"), extra_top=ban), panel)

def a20():
    def colv(head, sub, lines, btn_pri):
        ls = ""
        for kind, text in lines:
            bg = {"=": "transparent", "+": "var(--diff-add)", "-": "var(--diff-del)"}[kind]
            mark = {"=": "", "+": '<span class="b acc" aria-label="só nesta versão">+</span>', "-": '<span class="b" style="color:var(--warning)" aria-label="não está nesta versão">−</span>'}[kind]
            ls += f'<div class="row" style="gap:8px;padding:3px 8px;border-radius:6px;background:{bg};align-items:flex-start;min-height:30px"><span style="width:10px">{mark}</span><span>{text}</span></div>'
        b = '<button class="btn pri sm-b">Ficar com esta</button>' if btn_pri else '<button class="btn sec sm-b">Ficar com esta</button>'
        return (f'<div class="col grow" style="border:1px solid var(--border);border-radius:12px;overflow:hidden;background:var(--bg-editor)">'
                f'<div class="row" style="padding:12px 14px;border-bottom:1px solid var(--border);background:var(--bg-list)"><div class="col"><span class="b">{head}</span><span class="xs mut">{sub}</span></div><span class="ml">{b}</span></div>'
                f'<div class="col" style="padding:12px 10px;font-family:\'Literata\',serif;font-size:16px;line-height:1.6;gap:2px">{ls}</div></div>')
    server = [("=", "Um app de notas que não deixa rastro legível no computador do trabalho."), ("=", "## O que não pode faltar"), ("+", "- [x] Cadernos, tags e busca"), ("=", "- [x] Markdown com prévia ao vivo"), ("+", "- [ ] Exportar em PDF")]
    local = [("=", "Um app de notas que não deixa rastro legível no computador do trabalho."), ("=", "## O que não pode faltar"), ("-", "- [ ] Cadernos, tags e busca"), ("=", "- [x] Markdown com prévia ao vivo"), ("+", "- [ ] Tarefas com prazo e lembrete")]
    ban = (f'<div class="banner w" style="margin:16px 24px 0">{ic("alert",16)}<span class="grow">Esta nota foi alterada em outro computador enquanto você editava. Sua versão foi guardada como “Ideias para o DoNote (conflito de 15/12, 17:22)”. Compare e escolha qual fica.</span></div>')
    cmp_ = (f'<div style="flex:1;padding:16px 24px 24px;display:flex;flex-direction:column;gap:12px">'
            f'<div class="row"><h1 class="h1n" style="font-size:26px">Comparar as duas versões</h1><button class="btn gho sm-b ml">Decidir depois</button></div>'
            f'<div class="row" style="gap:16px;align-items:stretch">{colv("Versão do servidor", "Salva pelo outro computador às 17:21", server, False)}{colv("Sua versão", "Feita neste computador às 17:22", local, True)}</div>'
            '<p class="sm mut" style="margin:0">A versão que você não escolher vai para a lixeira e pode ser restaurada por 30 dias.</p></div>')
    return app_frame(sidebar("DoNote"), main_area(toolbar(), cmp_, statusbar("saved"), extra_top=ban))

def a21():
    trash = [dict(t="Rascunho da apresentação", s="Primeira versão, antes de reorganizar por tópicos.", m=[("txt", "Excluída há 3 dias"), ("txt", "Estudos")]),
             dict(t="Senhas do Wi‑Fi antigo", s="Roteador trocado em novembro.", m=[("txt", "Excluída há 12 dias"), ("txt", "Pessoal / Casa")]),
             dict(t="Ideias para o DoNote (conflito de 15/12, 17:22)", s="Versão não escolhida na comparação.", m=[("txt", "Excluída hoje"), ("txt", "Projetos / DoNote")])]
    head = (f'<div class="banner" style="margin:0 4px 8px;padding:10px 12px;font-size:12.5px;background:var(--bg-sunken)">{ic("info",15,1.5,style="color:var(--text-muted);margin-top:1px")}'
            '<span class="mut">Itens com mais de 30 dias na lixeira são apagados do Nextcloud automaticamente.</span></div>')
    lst = (f'<section class="list" aria-label="Lixeira"><div class="lh"><div class="grow"><h2>Lixeira</h2><div class="sm mut">3 notas</div></div>'
           f'<button class="btn dgo sm-b">Esvaziar lixeira</button></div>' + head + "".join(note_item(n, i == 0) for i, n in enumerate(trash)) + '</section>')
    ban = (f'<div class="banner" style="margin:16px 28px 0">{ic("trash",16,1.5,style="color:var(--text-muted)")}<span class="grow">Esta nota está na lixeira desde 12/12. Ela não aparece em buscas nem nas listas.</span>'
           f'<button class="btn pri sm-b">{ic("restore",14)}Restaurar</button><button class="btn dgo sm-b">Apagar para sempre</button></div>')
    body = '<div class="body" style="color:var(--text-muted)"><p>Primeira versão, antes de reorganizar por tópicos.</p><h2>Roteiro</h2><p>Abrir com o problema, depois a proposta, depois os números.</p></div>'
    art = f'<article class="art">{note_header("Rascunho da apresentação", ("estudos",), "Excluída há 3 dias")}{body}</article>'
    return app_frame(sidebar("Lixeira"), lst, main_area(toolbar(crumb=("Lixeira", "Estudos")), art, statusbar("saved"), extra_top=ban))

def a22():
    tb = (f'<div class="tb" style="padding-left:16px"><button class="btn gho sm-b">{ic("arrow-l",15)}Voltar para a nota</button>'
          f'<span style="width:1px;height:20px;background:var(--border)"></span>{ic("pdf",15,1.5,style="color:var(--text-muted)")}<span class="b">manual-cafeteira.pdf</span><span class="mut">1,8 MB</span>'
          f'<div class="row ml" style="gap:4px"><span class="sm mut">Página</span><div class="field" style="width:52px;height:30px;padding:0 8px"><input aria-label="Página" {val("1")}></div><span class="sm mut">de 12</span>'
          f'<span style="width:1px;height:20px;background:var(--border);margin:0 6px"></span><button class="ib" aria-label="Diminuir zoom">{ic("minus")}</button><span class="sm" style="width:44px;text-align:center">100%</span><button class="ib" aria-label="Aumentar zoom">{ic("plus")}</button>'
          f'<span style="width:1px;height:20px;background:var(--border);margin:0 6px"></span><button class="btn sec sm-b">{ic("download",15)}Salvar uma cópia…</button></div></div>')
    mk = lambda ws: "".join(f'<div style="height:8px;border-radius:3px;background:#E3E6E2;width:{w}%;margin-bottom:12px"></div>' for w in ws)
    lines = mk([92, 88, 95, 70, 90, 85, 60, 93, 89, 75, 91, 40])
    lines2 = mk([90, 86, 94, 52])
    page = (f'<div style="flex:1;background:var(--bg-sunken);display:flex;justify-content:center;padding:28px;overflow:hidden">'
            f'<div style="width:560px;height:700px;background:#FFFFFF;box-shadow:0 2px 10px rgba(0,0,0,.12);padding:56px 60px">'
            f'<div style="height:18px;width:60%;border-radius:4px;background:#C9CFCB;margin-bottom:28px"></div>{lines}'
            f'<div style="height:140px;border-radius:6px;background:#EEF1ED;margin:20px 0"></div>{lines2}</div></div>')
    return app_frame(sidebar("DoNote"), notelist(sel=0), main_area(tb, page, statusbar("saved")))

def a14():
    return a13()

SCREENS = [
 ("App-13-PrincipalClaro", "Tela principal, tema claro", 1440, 900, a13),
 ("App-14-PrincipalEscuro", "Tela principal, tema escuro", 1440, 900, a14, "dark"),
 ("App-15-TarefaPrazo", "Tarefa com seletor de prazo", 1440, 900, a15),
 ("App-16-Tarefas", "Vista Tarefas", 1440, 900, a16),
 ("App-17-Busca", "Busca completa", 1440, 900, a17),
 ("App-18-PaletaEIrPara", "Paleta de comandos e Ir para nota", 1440, 900, a18),
 ("App-19-Historico", "Histórico de versões", 1440, 900, a19),
 ("App-20-Conflito", "Conflito e comparação", 1440, 900, a20),
 ("App-21-Lixeira", "Lixeira", 1440, 900, a21),
 ("App-22-VisualizadorPDF", "Visualizador de PDF", 1440, 900, a22),
]
