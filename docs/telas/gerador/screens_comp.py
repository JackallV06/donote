from base import *
import base
from tokens import LIGHT, DARK

def dark_vars():
    return ";".join(f"--{k}:{v}" for k, v in DARK.items())

def row_spec(label, content, note=""):
    n = f'<div class="xs mut" style="margin-top:4px">{note}</div>' if note else ""
    return (f'<div style="display:grid;grid-template-columns:220px minmax(0,1fr);gap:32px;padding:18px 0;border-top:1px solid var(--border)">'
            f'<div><div class="b" style="font-size:13.5px">{label}</div>{n}</div><div>{content}</div></div>')

def c23():
    e = []
    e.append(row_spec("Título da nota", '<h1 class="h1n">Ideias para o DoNote</h1>', "Campo próprio. Literata 34/41, peso 600."))
    e.append(row_spec("Títulos no texto", '<div class="body" style="margin:0"><div class="h2" style="margin-top:0;font-size:26px">Título 1, 26 px</div><h2 style="margin-top:6px">Título 2, 21 px</h2><h3>Título 3, 18 px</h3></div>',
                      "Hanken Grotesk 700. O # aparece só na linha em edição."))
    e.append(row_spec("Parágrafo e ênfase", '<div class="body" style="margin:0"><p style="margin:0">Texto em <strong>negrito</strong>, <em>itálico</em>, <s>tachado</s>, <span class="code">código</span>, <a href="#">link externo</a> e <a href="#" style="text-decoration:none;border-bottom:1.5px solid var(--accent-soft);font-weight:600">Formato do cofre</a>, um link para outra nota.</p></div>',
                      "Literata 18/30,6. Link para nota: sem sublinhado, borda inferior suave, abre a nota no clique."))
    e.append(row_spec("Linha em edição", '<div class="body" style="margin:0"><p style="margin:0;background:var(--bg-list);border-radius:6px;padding:0 8px">Texto em <span class="mk">**</span><strong>negrito</strong><span class="mk">**</span> e <span class="mk">[</span>link<span class="mk">](https://exemplo.com)</span><span class="caret"></span></p></div>',
                      "Marcadores em text-subtle, mesma fonte e altura de linha: revelar a sintaxe não pode deslocar o texto."))
    e.append(row_spec("Listas", '<div class="body" style="margin:0"><ul style="margin:0 0 8px;padding-left:24px"><li>Item com marcador</li><li>Outro item<ul style="padding-left:24px"><li>Subitem</li></ul></li></ul><ol style="margin:0;padding-left:24px"><li>Primeiro passo</li><li>Segundo passo</li></ol></div>'))
    e.append(row_spec("Lista de tarefas", '<div class="body" style="margin:0">' + tasks_html([("Tarefa concluída", True), ("Tarefa aberta", False)]) + '<div style="padding-left:28px">' + tasks_html([("Subtarefa", False)]) + '</div></div>',
                      "Clicar na caixa marca sem entrar em edição."))
    e.append(row_spec("Citação", '<div class="body" style="margin:0"><blockquote style="margin:0;padding:2px 0 2px 18px;border-left:3px solid var(--border-strong);color:var(--text-muted);font-style:italic">A melhor nota é a que você encontra de novo.</blockquote></div>'))
    e.append(row_spec("Bloco de código", f'<div style="border-radius:10px;background:var(--code-bg);overflow:hidden"><div class="row xs mut" style="height:32px;padding:0 8px 0 14px;border-bottom:1px solid var(--border)">rust<button class="btn gho sm-b ml" style="height:24px">{ic("copy",13)}Copiar</button></div>'
                 '<pre style="margin:0;padding:12px 14px;font-family:\'JetBrains Mono\',monospace;font-size:13.5px;line-height:1.6;color:var(--text)"><span style="color:var(--accent-text)">let</span> nota = cofre.decifrar(&amp;arquivo)?;\n<span style="color:var(--text-muted)">// só na memória</span></pre></div>',
                 "JetBrains Mono 13,5. Destaque de sintaxe só com tokens de texto, sem cores novas."))
    th = "padding:8px 12px;text-align:left;border-bottom:1px solid var(--border-strong);font-family:'Hanken Grotesk',sans-serif;font-size:13px"
    td = "padding:8px 12px;border-bottom:1px solid var(--border)"
    e.append(row_spec("Tabela", f'<table style="border-collapse:collapse;font-family:\'Literata\',serif;font-size:16px"><thead><tr><th style="{th}">Conta</th><th style="{th}">Vencimento</th><th style="{th};text-align:right">Valor</th></tr></thead>'
                 f'<tbody><tr><td style="{td}">Condomínio</td><td style="{td}">dia 10</td><td style="{td};text-align:right">R$ 820,00</td></tr><tr><td style="{td}">Internet</td><td style="{td}">dia 15</td><td style="{td};text-align:right">R$ 119,90</td></tr></tbody></table>',
                 "Rolagem horizontal própria se passar da coluna."))
    e.append(row_spec("Divisor", '<hr style="border:0;border-top:1px solid var(--border-strong);margin:8px 0">'))
    img = (f'<figure style="margin:0;position:relative;width:420px"><div role="img" aria-label="Imagem anexada" style="height:200px;border-radius:10px;background:linear-gradient(135deg,var(--bg-sidebar),var(--bg-sunken));border:1px solid var(--border)"></div>'
           f'<div class="row" style="position:absolute;top:8px;right:8px;gap:4px"><button class="ib" style="background:var(--bg-raised);box-shadow:var(--shadow)" aria-label="Abrir em tela cheia">{ic("focus",15)}</button><button class="ib" style="background:var(--bg-raised);box-shadow:var(--shadow)" aria-label="Mais ações do anexo">{ic("dots",15)}</button></div>'
           f'<figcaption class="row sm mut" style="gap:6px;margin-top:8px">{ic("image",13)}foto-da-sala.jpg, 2,4 MB</figcaption></figure>')
    e.append(row_spec("Imagem anexada", img, "Botões aparecem ao passar o mouse ou com foco no anexo."))
    card = lambda n, nm, sz, extra: (f'<div class="row" style="width:420px;gap:12px;padding:12px 14px;border:1px solid var(--border);border-radius:10px;background:var(--bg-raised)">{ic(n,22,1.4,style="color:var(--text-muted)")}'
                                    f'<div class="col grow"><span class="b">{nm}</span><span class="xs mut">{sz}</span></div>{extra}</div>')
    e.append(row_spec("Anexo PDF", card("pdf", "manual-cafeteira.pdf", "PDF, 1,8 MB, 12 páginas", '<button class="btn sec sm-b">Abrir</button>'), "Abre o visualizador dentro do app."))
    e.append(row_spec("Outro anexo", card("zip", "fotos-viagem.zip", "Arquivo ZIP, 18 MB", f'<button class="btn sec sm-b">{ic("download",14)}Salvar uma cópia…</button>'), "Não abre: só salvar cópia, com aviso."))
    e.append(row_spec("Imagem enviando", f'<div style="width:420px"><div class="col" style="height:120px;border-radius:10px;border:1px dashed var(--border-strong);align-items:center;justify-content:center;gap:10px;background:var(--bg-list)"><span class="row sm mut" style="gap:8px"><i class="spin"></i>Enviando imagem… 64%</span><div class="bar" style="width:200px"><i style="width:64%"></i></div></div></div>',
                      "Se falhar, a imagem fica na fila criptografada e mostra “Aguardando envio”."))
    e.append(row_spec("Link para nota que não existe", '<div class="body" style="margin:0"><p style="margin:0">Ver <a href="#" style="color:var(--danger);text-decoration:underline dashed">Plano antigo</a> para comparar.</p></div>', "Clicar oferece “Criar nota Plano antigo”."))
    e.append(row_spec("Termo encontrado na busca", '<div class="body" style="margin:0"><p style="margin:0">O <mark>backup</mark> do servidor roda às 3h.</p></div>', "Token mark. Some ao fechar a barra de busca."))
    return ('<div class="sheet" style="background:var(--bg-editor)"><h1>Elementos do editor</h1><p>Como cada elemento Markdown aparece na prévia ao vivo. Fora da linha em edição a sintaxe fica oculta; na linha em edição ela aparece em text-subtle, sem mudar a altura da linha.</p>'
            + "".join(e) + '</div>')

def c24():
    s = []
    names = [("saved", "Salvo"), ("saving", "Salvando (só aparece se o envio passar de 1 s)"), ("sending", "Enviando a fila guardada"), ("pending", "Sem conexão, com alterações na fila"),
             ("unsafe", "Rede que inspeciona HTTPS"), ("login", "Senha de aplicativo revogada"), ("full", "Nextcloud sem espaço"), ("index", "Índice de busca sendo montado")]
    for k, label in names:
        s.append(f'<div class="col" style="gap:6px"><div class="cap" style="margin:0">{label}</div><div style="border:1px solid var(--border);border-radius:8px;overflow:hidden;width:900px">{statusbar(k)}</div></div>')
    bars = "".join(s)
    banners = [
        ("w", "cloud-off", "Sem conexão com o Nextcloud. 2 alterações estão guardadas criptografadas neste computador e serão enviadas quando a conexão voltar.", '<button class="btn sec sm-b">Tentar agora</button>'),
        ("w", "shield", "Esta rede passa a conexão por um intermediário antes de chegar ao seu Nextcloud. O DoNote não envia nada por ela; suas alterações ficam guardadas criptografadas neste computador.", '<button class="btn sec sm-b">Tentar de novo</button>'),
        ("e", "user", "O Nextcloud não aceita mais o acesso deste computador. Entre de novo; suas alterações não enviadas continuam guardadas.", '<button class="btn pri sm-b">Entrar de novo</button>'),
        ("e", "alert", "Seu Nextcloud está sem espaço. 1 alteração não foi enviada. Libere espaço no servidor e tente de novo.", '<button class="btn sec sm-b">Tentar agora</button>'),
        ("w", "alert", "Esta nota foi alterada em outro computador enquanto você editava. Sua versão foi guardada como “Ideias para o DoNote (conflito de 15/12, 17:22)”.", '<button class="btn sec sm-b">Comparar as duas versões</button>'),
        ("i", "info", "2 lembretes passaram enquanto o DoNote estava fechado.", '<button class="btn sec sm-b">Ver lembretes</button>'),
    ]
    bn = "".join(f'<div class="banner {k}" style="width:900px;align-items:center">{ic(i,17)}<span class="grow">{t}</span>{b}</div>' for k, i, t, b in banners)
    toast = (f'<div class="row" style="gap:16px;flex-wrap:wrap"><div class="toast" role="status">{ic("check",15,2)}3 notas movidas para Casa.<button class="btn" style="text-decoration:underline">Desfazer</button></div>'
             f'<div class="toast" role="status">{ic("check",15,2)}Tarefa concluída.<button class="btn" style="text-decoration:underline">Desfazer</button></div>'
             f'<div class="toast" role="status">{ic("copy",15)}Link da nota copiado.</div></div>')
    def empty(icon_, title, text, btn):
        b = f'<button class="btn pri sm-b" style="margin-top:6px">{btn}</button>' if btn else ""
        return (f'<div class="col" style="width:280px;height:220px;align-items:center;justify-content:center;text-align:center;gap:8px;border:1px solid var(--border);border-radius:12px;background:var(--bg-list);padding:20px">'
                f'{ic(icon_,26,1.4,style="color:var(--text-subtle)")}<div class="b">{title}</div><div class="sm mut">{text}</div>{b}</div>')
    emp = ('<div class="row" style="gap:16px;flex-wrap:wrap;align-items:flex-start">'
           + empty("file", "Este caderno ainda não tem notas.", "Crie a primeira nota ou arraste notas de outro caderno para cá.", "Nova nota")
           + empty("search", "Nada encontrado para “orçamento”.", "Tente sem filtros ou com outra palavra.", "")
           + empty("check-square", "Nenhuma tarefa aberta.", "Qualquer nota vira tarefa com ⌘⇧T.", "")
           + empty("trash", "A lixeira está vazia.", "Notas excluídas ficam aqui por 30 dias.", "") + '</div>')
    side = (f'<div style="width:248px;background:var(--bg-sidebar);padding:12px;border-radius:12px"><div role="status" class="col" style="gap:8px;padding:12px;border:1px solid var(--warning-border);border-radius:10px;background:var(--warning-soft)">'
            f'<div class="row b wrn" style="gap:8px">{ic("cloud-off",16)}Sem conexão</div><div class="sm" style="line-height:1.5">2 alterações guardadas criptografadas neste computador. O DoNote tenta enviar a cada 15 segundos.</div>'
            f'<button class="btn sec sm-b" style="align-self:flex-start">Tentar agora</button></div></div>')
    return ('<div class="sheet"><h1>Estados de salvamento, conexão e avisos</h1><p>A barra de status sempre mostra o estado do cofre e do salvamento. Avisos que pedem ação aparecem como faixa no topo do editor e não somem sozinhos. Confirmações de ações reversíveis usam aviso temporário com Desfazer.</p>'
            f'<div class="gt">Barra de status</div><div class="col" style="gap:14px;margin-bottom:36px">{bars}</div>'
            f'<div class="gt">Faixas no topo do editor</div><div class="col" style="gap:10px;margin-bottom:36px">{bn}</div>'
            f'<div class="row" style="gap:48px;align-items:flex-start;margin-bottom:36px"><div><div class="gt">Bloco na barra lateral (com fila)</div>{side}</div>'
            f'<div><div class="gt">Avisos temporários (6 s, canto inferior direito)</div>{toast}</div></div>'
            f'<div class="gt">Estados vazios</div>{emp}</div>')

def c25():
    def menu(items, width=260):
        out = []
        for it in items:
            if it == "-":
                out.append('<div class="msep"></div>')
                continue
            icon_, label, key, kind = (it + ("", ""))[:4] if len(it) < 4 else it
            k = f'<span class="kbd ml">{key}</span>' if key else ""
            cls = "mi" + (" d" if kind == "d" else "") + (" hl" if kind == "hl" else "")
            out.append(f'<button class="{cls}" role="menuitem">{ic(icon_)}{label}{k}</button>')
        return f'<div class="pop menu" role="menu" style="width:{width}px">{"".join(out)}</div>'
    m_note = menu([("book", "Abrir em modo leitura", "⌘E", ""), ("move", "Mover para…", "⌘⇧M", "hl"), ("dup", "Duplicar", "", ""), ("link", "Copiar link da nota", "", ""), "-",
                   ("check-square", "Transformar em tarefa", "⌘⇧T", ""), ("bell", "Definir lembrete…", "⌘⇧L", ""), ("history", "Histórico de versões", "⌘⇧H", ""), ("download", "Exportar nota…", "", ""), "-",
                   ("trash", "Mover para a lixeira", "⌘⌫", "d")], 280)
    m_nb = menu([("plus", "Nova nota neste caderno", "", ""), ("folder-plus", "Novo subcaderno", "", ""), "-", ("pencil-line", "Renomear", "", ""), ("move", "Mover para…", "", ""), ("download", "Exportar caderno…", "", ""), "-", ("trash", "Excluir caderno…", "", "d")])
    m_tag = menu([("pencil-line", "Renomear tag", "", ""), ("merge", "Mesclar com outra tag…", "", ""), "-", ("trash", "Excluir tag…", "", "d")])
    m_more = menu([("book", "Modo leitura", "⌘E", ""), ("focus", "Modo foco", "⌘⇧\\", ""), "-", ("dup", "Duplicar", "", ""), ("link", "Copiar link da nota", "", ""), ("download", "Exportar nota…", "", ""), "-", ("trash", "Mover para a lixeira", "⌘⌫", "d")])
    def dlg(title, text, body, buttons, w=440):
        return f'<div class="dlg" role="dialog" aria-label="{title}" style="width:{w}px"><h2>{title}</h2><p>{text}</p>{body}<div class="acts">{buttons}</div></div>'
    tree = ""
    for name, ind, on in [("Pessoal", 0, False), ("Casa", 1, True), ("Viagens", 1, False), ("Receitas", 1, False), ("Estudos", 0, False), ("Projetos", 0, False), ("DoNote", 1, False), ("Leituras", 0, False)]:
        st = "background:var(--accent-soft);color:var(--accent-text);font-weight:600" if on else ""
        tree += f'<button class="nav" style="padding-left:{10 + ind * 18}px;{st}">{ic("folder",15)}{name}</button>'
    d_move = dlg("Mover 3 notas para…", "Escolha o caderno de destino.", f'<div class="field" style="margin-bottom:10px">{ic("search",15,1.5,style="color:var(--text-muted)")}<input aria-label="Buscar caderno" placeholder="Buscar caderno"></div><div class="col" role="tree" aria-label="Cadernos" style="gap:1px;border:1px solid var(--border);border-radius:10px;padding:6px;max-height:280px">{tree}</div>',
                 '<button class="btn gho">Cancelar</button><button class="btn pri">Mover para Casa</button>')
    d_nb = dlg("Excluir o caderno “Viagens”?", "As 9 notas e o subcaderno “Lisboa” vão para a lixeira. Dá para restaurar por 30 dias.", "", '<button class="btn gho">Cancelar</button><button class="btn dng">Excluir caderno</button>')
    d_trash = dlg("Esvaziar a lixeira?", "As 3 notas da lixeira serão apagadas do Nextcloud. O DoNote não consegue desfazer isso; o próprio Nextcloud pode manter cópias na lixeira dele, conforme a configuração do servidor.", "", '<button class="btn gho">Cancelar</button><button class="btn dng">Apagar 3 notas</button>')
    d_out = dlg("Sair da conta neste computador?", "O DoNote apaga o acesso deste computador e revoga a senha de aplicativo no Nextcloud. Suas notas continuam no servidor.",
                f'<div class="banner w">{ic("alert",16)}<span>2 alterações ainda não foram enviadas e serão perdidas se você sair agora.</span></div>',
                '<button class="btn gho">Cancelar</button><button class="btn dng">Sair e perder 2 alterações</button>')
    d_tag = dlg("Mesclar a tag “revisar”", "As 7 notas com “revisar” passam a usar a tag escolhida. A tag “revisar” deixa de existir.", f'<label class="lbl">Mesclar com</label><button class="field sel">pendente{ic("chev-d",14)}</button>',
                '<button class="btn gho">Cancelar</button><button class="btn pri">Mesclar tags</button>')
    d_rem = dlg("2 lembretes passaram enquanto o DoNote estava fechado", "Abra a tarefa para ver os detalhes.", f'<div class="col" style="gap:6px">'
                f'<button class="row" style="gap:10px;padding:10px 12px;border:1px solid var(--border);border-radius:10px;width:100%">{ic("bell",15,1.5,style="color:var(--danger)")}<span class="col grow"><span class="b">Revisar plano de backup</span><span class="xs mut">Ontem, 18:00</span></span>{ic("chev-r",14)}</button>'
                f'<button class="row" style="gap:10px;padding:10px 12px;border:1px solid var(--border);border-radius:10px;width:100%">{ic("bell",15,1.5,style="color:var(--warning)")}<span class="col grow"><span class="b">Pagar condomínio</span><span class="xs mut">Hoje, 09:00</span></span>{ic("chev-r",14)}</button></div>',
                '<button class="btn pri">Fechar</button>')
    d_save = dlg("Salvar uma cópia neste computador?", "O arquivo “fotos-viagem.zip” será gravado sem criptografia, fora da proteção do DoNote. Em computador do trabalho, prefira não salvar.", "",
                 '<button class="btn gho">Cancelar</button><button class="btn pri">Escolher onde salvar…</button>')
    d_exp = dlg("Exportar todas as notas?", "O DoNote vai gravar 128 notas e 31 anexos, sem criptografia, na pasta que você escolher. Use só num computador seu.",
                f'<label class="tk" style="font-weight:600"><input type="checkbox" {checked()}>Incluir os anexos</label>', '<button class="btn gho">Cancelar</button><button class="btn pri">Escolher pasta…</button>')
    d_ren = dlg("Renomear caderno", "", f'<label class="lbl" for="rn">Nome</label><div class="field foc"><input id="rn" {val("Viagens")}></div>', '<button class="btn gho">Cancelar</button><button class="btn pri">Renomear</button>', 380)
    menus = (f'<div class="row" style="gap:32px;align-items:flex-start;flex-wrap:wrap;margin-bottom:40px">'
             f'<div><div class="cap">Nota (clique direito na lista)</div>{m_note}</div><div><div class="cap">Caderno</div>{m_nb}</div><div><div class="cap">Tag</div>{m_tag}</div><div><div class="cap">Botão Mais ações</div>{m_more}</div></div>')
    dlgs = (f'<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:32px;align-items:start">'
            f'<div>{d_move}</div><div class="col" style="gap:32px">{d_nb}{d_ren}</div><div class="col" style="gap:32px">{d_trash}{d_tag}</div>'
            f'<div>{d_out}</div><div>{d_rem}</div><div class="col" style="gap:32px">{d_save}{d_exp}</div></div>')
    return ('<div class="sheet"><h1>Menus de contexto e diálogos</h1><p>Menus seguem a ordem: abrir, organizar, ações da nota, destrutivas por último (em tijolo). Diálogos só para o que não se desfaz ou pede escolha; o botão destrutivo diz o que faz e nunca é o padrão do Enter.</p>'
            + f'<div class="gt">Menus</div>{menus}<div class="gt">Diálogos</div>{dlgs}</div>')

def c26_col():
    def lab(t):
        return f'<div class="xs mut b" style="margin:18px 0 8px">{t}</div>'
    btns = (f'<div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn pri">Primário</button><button class="btn pri" style="background:var(--accent-hover)">Ao passar</button>'
            f'<button class="btn pri" style="outline:2px solid var(--accent);outline-offset:2px">Com foco</button><button class="btn pri dis" aria-disabled="true">Desativado</button></div>'
            f'<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px"><button class="btn sec">Secundário</button><button class="btn gho">Discreto</button><button class="btn dng">Destrutivo</button><button class="btn dgo">Destrutivo leve</button></div>'
            f'<div class="row" style="gap:8px;margin-top:8px"><button class="btn pri sm-b">Pequeno</button><button class="btn sec sm-b">{ic("copy",14)}Com ícone</button>'
            f'<button class="ib" aria-label="Ícone">{ic("bell",17)}</button><button class="ib on" aria-label="Ícone ativo" aria-pressed="true">{ic("history",17)}</button></div>')
    fields = (f'<div class="col" style="gap:10px"><div class="field"><input aria-label="Campo" placeholder="Texto de ajuda dentro do campo"></div>'
              f'<div class="field foc"><input aria-label="Campo com foco" {val("Com foco")}></div>'
              f'<div class="field err"><input aria-label="Campo com erro" {val("Com erro")}></div><div class="row xs dgr b" style="gap:6px;margin-top:-4px">{ic("alert",13,1.8)}Mensagem de erro logo abaixo do campo.</div>'
              f'<div class="field" style="opacity:.5"><input aria-label="Campo desativado" {val("Desativado")}></div>'
              f'<div class="field"><input type="password" aria-label="Senha" {val("••••••••••••••")}><button class="btn gho sm-b" style="height:28px">Mostrar</button></div>'
              f'<button class="field sel">Lista de opções{ic("chev-d",14)}</button></div>')
    ctrls = (f'<div class="row" style="gap:20px;flex-wrap:wrap;align-items:center"><span class="row" style="gap:8px"><button class="sw on" role="switch" aria-checked="true" aria-label="Ligado"></button>Ligado</span>'
             f'<span class="row" style="gap:8px"><button class="sw" role="switch" aria-checked="false" aria-label="Desligado"></button>Desligado</span>'
             f'<label class="tk"><input type="checkbox" {checked()}>Caixa</label><span class="row" style="gap:8px"><span class="radio on"></span>Opção</span><span class="row" style="gap:8px"><span class="radio"></span>Opção</span></div>'
             f'<div class="seg" role="radiogroup" style="margin-top:12px"><button class="on" role="radio" aria-checked="true">Sistema</button><button role="radio" aria-checked="false">Claro</button><button role="radio" aria-checked="false">Escuro</button></div>')
    misc = (f'<div class="row" style="gap:8px;flex-wrap:wrap;align-items:center"><span class="chip">tag</span><span class="chip" style="background:var(--accent-soft);color:var(--accent-text);font-weight:600">filtro ativo{ic("x",12,2)}</span><button class="chip add">Adicionar tag</button>'
            f'<span class="kbd">⌘K</span><span class="kbd">Ctrl+K</span></div>'
            f'<div class="row" style="gap:16px;margin-top:12px;align-items:center"><i class="spin"></i><div class="bar" style="width:160px"><i style="width:45%"></i></div>'
            f'<div style="position:relative;padding:6px 10px;border-radius:6px;background:var(--text);color:var(--bg-editor);font-size:12px">Histórico de versões <span style="opacity:.75">⌘⇧H</span></div></div>')
    item = (f'<div style="width:320px;background:var(--bg-list);padding:8px;border-radius:12px">{note_item(NOTES[0], True)}{note_item(NOTES[2])}</div>')
    tree = (f'<div style="width:248px;background:var(--bg-sidebar);padding:8px;border-radius:12px">'
            f'<button class="nav">{ic("chev-d",12,2,style="color:var(--text-muted)")}Projetos<span class="cnt">18</span></button>'
            f'<button class="nav on" style="padding-left:28px" aria-current="true">DoNote<span class="cnt">6</span></button>'
            f'<button class="nav" style="padding-left:28px;background:var(--hover)">Ao passar<span class="cnt">3</span></button>'
            f'<button class="nav" style="padding-left:28px;outline:2px solid var(--accent);outline-offset:-2px">Com foco<span class="cnt">2</span></button></div>')
    return lab("Botões") + btns + lab("Campos") + fields + lab("Controles") + ctrls + lab("Pequenos elementos") + misc + lab("Itens de lista e árvore") + f'<div class="row" style="gap:16px;align-items:flex-start">{item}{tree}</div>'

def c26():
    light = f'<div class="col grow" style="padding:28px;border-radius:16px;background:var(--bg-editor);border:1px solid var(--border)"><div class="b" style="font-size:16px">Tema claro (Papel e musgo)</div>{c26_col()}</div>'
    dark = (f'<div class="col grow" style="{dark_vars()};padding:28px;border-radius:16px;background:var(--bg-editor);color:var(--text);border:1px solid var(--border)">'
            f'<div class="b" style="font-size:16px">Tema escuro (Noturna)</div>{c26_col()}</div>')
    return ('<div class="sheet"><h1>Componentes base</h1><p>Os mesmos componentes nos dois temas. Só os tokens mudam; nenhuma cor fica fora deles.</p>'
            f'<div class="row" style="gap:32px;align-items:stretch">{light}{dark}</div></div>')

SCREENS = [
 ("Comp-23-ElementosEditor", "Elementos do editor", 1440, 2280, c23),
 ("Comp-24-Estados", "Estados e avisos", 1440, 1840, c24),
 ("Comp-25-MenusDialogos", "Menus e diálogos", 1440, 1660, c25),
 ("Comp-26-ComponentesBase", "Componentes base", 1440, 1310, c26),
]
