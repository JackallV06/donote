from base import *
import base

def ob(step, inner, width=560, total=8):
    bars = "".join(f'<i class="{"on" if i < step else ""}"></i>' for i in range(total))
    return (f'<div class="ob"><div style="align-self:flex-start">{traffic()}</div>'
            f'<div class="steps" style="width:{width}px" role="progressbar" aria-label="Passo {step} de {total}" aria-valuemin="1" aria-valuemax="{total}" aria-valuenow="{step}">{bars}</div>'
            f'<div class="sm mut" style="width:{width}px;max-width:100%;margin-top:8px">Passo {step} de {total}</div>'
            f'<div class="obc" style="width:{width}px">{inner}</div></div>')

def acts(back=True, primary="Continuar", extra="", disabled=False):
    b = '<button class="btn gho">Voltar</button>' if back else ""
    d = ' dis' if disabled else ''
    return f'<div class="row" style="margin-top:28px">{b}{extra}<button class="btn pri ml{d}">{primary}</button></div>'

def s01():
    facts = [("lock", "Criptografia de ponta a ponta, num padrão aberto (age)"),
             ("cloud", "Um lugar só para tudo: a pasta que você escolher no seu Nextcloud"),
             ("key", "A chave é sua: dá para recuperar as notas mesmo sem o DoNote")]
    li = "".join(f'<div class="row" style="gap:12px;align-items:flex-start">{ic(n,18,1.5,style="color:var(--accent-text);margin-top:1px")}<span>{t}</span></div>' for n, t in facts)
    inner = (f'<div style="margin-bottom:18px">{logo(40,"var(--bg-raised)")}</div>'
             '<h1>Suas notas, só no seu Nextcloud</h1>'
             '<p>O DoNote guarda cada nota criptografada no seu Nextcloud. Neste computador, nada fica legível: as notas só aparecem na memória enquanto o app está aberto.</p>'
             f'<div class="col" style="gap:12px;font-size:14.5px">{li}</div>'
             + acts(back=False, primary="Começar"))
    return ob(1, inner)

def s02():
    o1 = (f'<button class="opt" role="radio" aria-checked="false"><span class="radio"></span><span class="col" style="gap:4px"><span class="b" style="font-size:15px">Meu computador</span>'
          '<span class="sm mut">Lembra o login do Nextcloud. Tranca o cofre após 15 minutos sem uso.</span></span></button>')
    o2 = (f'<button class="opt on" role="radio" aria-checked="true"><span class="radio on"></span><span class="col" style="gap:4px"><span class="b" style="font-size:15px">Computador do trabalho ou compartilhado</span>'
          '<span class="sm mut">Pede o login do Nextcloud a cada abertura e revoga o acesso ao fechar. Tranca o cofre após 5 minutos sem uso.</span></span></button>')
    inner = ('<h1>Este computador é seu ou do trabalho?</h1>'
             '<p>A resposta ajusta alguns padrões de segurança deste computador. Você pode mudar tudo depois em Configurações.</p>'
             f'<div class="col" role="radiogroup" aria-label="Tipo de computador" style="gap:10px">{o1}{o2}</div>' + acts())
    return ob(2, inner)

def s03():
    inner = ('<h1>Qual é o endereço do seu Nextcloud?</h1>'
             '<p>É o mesmo endereço que você usa para abrir o Nextcloud no navegador.</p>'
             '<label class="lbl" for="srv">Endereço do servidor</label>'
             f'<div class="field foc"><input id="srv" {val("nuvem.exemplo.com.br")} autocomplete="url"></div>'
             f'<div class="row sm acc b" style="gap:6px;margin-top:8px">{ic("check",14,2)}Nextcloud encontrado em https://nuvem.exemplo.com.br</div>'
             + acts())
    return ob(3, inner)

def s04():
    frame = (f'<div style="border:1px solid var(--border-strong);border-radius:12px;overflow:hidden">'
             f'<div class="row sm mut" style="height:34px;padding:0 12px;background:var(--bg-sunken);border-bottom:1px solid var(--border);gap:6px">{ic("lock",13)}https://nuvem.exemplo.com.br/login/v2/flow</div>'
             '<div class="col" style="height:250px;align-items:center;justify-content:center;gap:10px;background:var(--bg-list)">'
             f'{ic("server",28,1.3,style="color:var(--text-subtle)")}<div class="mut" style="max-width:320px;text-align:center">Aqui aparece a página de login do seu Nextcloud, carregada direto do servidor.</div></div></div>')
    inner = ('<h1>Entre no Nextcloud</h1>'
             '<p>Entre com sua conta e aprove o acesso do DoNote. Sua senha do Nextcloud fica entre você e o servidor; o DoNote recebe só uma senha de aplicativo própria, que você pode revogar quando quiser.</p>'
             + frame +
             f'<div class="row" style="margin-top:20px"><i class="spin"></i><span class="mut">Aguardando sua aprovação…</span>'
             '<button class="btn gho ml">Cancelar</button><button class="btn sec">Abrir no navegador</button></div>')
    return ob(4, inner, width=680)

def s05():
    rows = [("Documentos", False, ""), ("Fotos", False, ""), ("Notas antigas", False, ""), ("DoNote", True, "Será criada")]
    r = ""
    for name, on, tag in rows:
        st = "background:var(--accent-soft);box-shadow:inset 0 0 0 2px var(--accent)" if on else ""
        badge = f'<span class="chip ml" style="background:var(--bg-raised);color:var(--accent-text)">{tag}</span>' if tag else ""
        r += (f'<button class="row" role="option" aria-selected="{"true" if on else "false"}" style="height:42px;padding:0 12px;border-radius:8px;gap:10px;width:100%;{st}">'
              f'{ic("folder",17,1.5,style="color:var(--text-muted)")}<span class="{"b" if on else ""}">{name}</span>{badge}</button>')
    inner = ('<h1>Onde guardar o cofre?</h1>'
             '<p>Escolha uma pasta do seu Nextcloud. O DoNote cria lá dentro os arquivos criptografados das notas.</p>'
             f'<div class="row" style="margin-bottom:8px"><span class="sm mut">Arquivos</span><button class="btn sec sm-b ml">{ic("folder-plus",15)}Nova pasta</button></div>'
             f'<div class="col" role="listbox" aria-label="Pastas" style="gap:2px;padding:6px;border:1px solid var(--border);border-radius:12px">{r}</div>'
             f'<div class="row help" style="gap:6px;margin-top:10px">{ic("info",14)}Evite pastas compartilhadas com outras pessoas: o DoNote avisa se escolher uma.</div>'
             + acts())
    return ob(5, inner)

def pwfield(id_, label, value="••••••••••••••••••••", extra_cls="", show=True):
    btn = '<button class="btn gho sm-b" style="height:28px">Mostrar</button>' if show else ""
    return (f'<label class="lbl" for="{id_}">{label}</label><div class="field {extra_cls}"><input id="{id_}" type="password" {val(value)} autocomplete="new-password">{btn}</div>')

def s06():
    meter = '<div class="row" style="gap:4px;margin-top:10px">' + "".join(f'<i style="flex:1;height:4px;border-radius:2px;background:{"var(--accent)" if i<3 else "var(--border-strong)"};display:block"></i>' for i in range(4)) + '<span class="sm b acc" style="margin-left:10px">Boa</span></div>'
    inner = ('<h1>Crie a senha do cofre</h1>'
             '<p>Você vai digitar esta senha sempre que abrir o DoNote. Ela não é a senha do Nextcloud e nunca fica gravada em nenhum computador.</p>'
             + pwfield("pw1", "Senha do cofre", "••••••••••••••••••••••", "foc") + meter +
             '<div class="help" style="margin-top:8px">Use pelo menos 15 caracteres. Uma frase com quatro ou cinco palavras funciona bem: fácil de lembrar e difícil de adivinhar. Pode colar de um gerenciador de senhas.</div>'
             '<div style="height:18px"></div>' + pwfield("pw2", "Repita a senha", "••••••••••••••••••••••") +
             f'<div class="row sm acc b" style="gap:6px;margin-top:8px">{ic("check",14,2)}As senhas são iguais</div>'
             + acts(primary="Criar cofre"))
    return ob(6, inner)

def s07():
    groups = "AGE-SECRET-KEY-1QF7Z 9K2D4 M8TXW 3R6JH N2PLA 5VEC8 RYU3G KS7DB M4NQT 9WZE2 HXF6C JA0LP".split(" ")
    key = "".join(f'<span style="padding:2px 0">{g}</span>' for g in groups)
    inner = ('<h1>Guarde sua chave de recuperação</h1>'
             '<p>Se você esquecer a senha do cofre, esta chave é a única forma de recuperar suas notas. Guarde-a fora deste computador: num gerenciador de senhas ou no papel.</p>'
             f'<div style="border:1px solid var(--border-strong);border-radius:12px;padding:16px;background:var(--bg-sunken)">'
             f'<div class="mono" role="textbox" aria-readonly="true" aria-label="Chave de recuperação" style="display:flex;flex-wrap:wrap;gap:6px 14px;font-family:\'JetBrains Mono\',monospace;font-size:15px;letter-spacing:.02em">{key}</div>'
             f'<div class="row" style="margin-top:14px"><button class="btn sec sm-b">{ic("copy",15)}Copiar chave</button><span class="sm mut">A cópia não entra no histórico da área de transferência.</span></div></div>'
             f'<div class="banner w" style="margin-top:16px">{ic("alert",17)}<span>Quem tiver esta chave consegue ler todas as suas notas. Não a envie por e-mail e não a guarde neste computador.</span></div>'
             f'<label class="tk" style="margin-top:18px;font-weight:600"><input type="checkbox" {checked()}>Guardei a chave de recuperação em um lugar seguro</label>'
             + acts(primary="Continuar"))
    return ob(7, inner)

def s08():
    o1 = (f'<button class="opt on" role="radio" aria-checked="true"><span class="radio on"></span><span class="col" style="gap:4px"><span class="b" style="font-size:15px">Importar de uma pasta</span>'
          '<span class="sm mut">Funciona com cofres do Obsidian e com a exportação “Markdown + Front Matter” do Joplin. O DoNote só lê os arquivos; os originais não mudam.</span></span></button>')
    o2 = ('<button class="opt" role="radio" aria-checked="false"><span class="radio"></span><span class="col" style="gap:4px"><span class="b" style="font-size:15px">Começar do zero</span>'
          '<span class="sm mut">Dá para importar depois, em Configurações, Geral.</span></span></button>')
    inner = ('<h1>Trazer as notas que você já tem?</h1>'
             '<p>O DoNote transforma subpastas em cadernos, mantém tags e datas e traz as imagens como anexos.</p>'
             f'<div class="col" role="radiogroup" aria-label="Importação" style="gap:10px">{o1}{o2}</div>' + acts(primary="Escolher pasta…"))
    return ob(8, inner)

def s09():
    stats = [("312", "notas"), ("48", "anexos"), ("14", "cadernos"), ("27", "tags")]
    st = "".join(f'<div class="col" style="flex:1;padding:12px 14px;border-radius:10px;background:var(--bg-sunken)"><span style="font-size:22px;font-weight:700">{n}</span><span class="sm mut">{l}</span></div>' for n, l in stats)
    probs = [("2 arquivos .canvas não são notas e ficam de fora", "Painel.canvas, Mapa.canvas"),
             ("1 imagem citada não foi encontrada", "Viagens/Lisboa.md cita mapa.png; o link continua na nota"),
             ("3 notas têm o mesmo título no mesmo caderno", "O DoNote acrescenta “(2)” e “(3)” ao título")]
    pr = "".join(f'<div class="row" style="align-items:flex-start;gap:10px;padding:10px 0;border-top:1px solid var(--border)">{ic("alert",16,1.5,style="color:var(--warning);margin-top:2px")}<div class="col" style="gap:2px"><span class="b">{a}</span><span class="sm mut">{b_}</span></div></div>' for a, b_ in probs)
    inner = ('<h1>Pronto para importar</h1>'
             f'<p style="margin-bottom:16px">Pasta escolhida: <span class="b" style="color:var(--text)">~/Documentos/Obsidian/Pessoal</span></p>'
             f'<div class="row" style="gap:8px;margin-bottom:20px">{st}</div>'
             '<div class="gt" style="margin-left:0">Precisa da sua atenção (3)</div>' + pr +
             '<div class="help" style="margin-top:12px">Os arquivos originais não são alterados. Você pode desfazer a importação apagando o caderno “Importado do Obsidian”.</div>'
             '<div class="row" style="margin-top:24px"><button class="btn gho">Cancelar</button><button class="btn pri ml">Importar 312 notas</button></div>')
    return (f'<div class="ob"><div style="align-self:flex-start">{traffic()}</div><div class="obc" style="width:620px;margin-top:60px">{inner}</div></div>')

def unlock_card(field_extra="", msg="", value="••••••••••••••••", title="Desbloquear o cofre"):
    return (f'<div style="margin-bottom:18px">{logo(40,"var(--bg-raised)")}</div>'
            f'<h1 style="font-size:24px">{title}</h1>'
            f'<p style="margin-bottom:20px">nuvem.exemplo.com.br, pasta DoNote</p>'
            f'<label class="lbl" for="vp">Senha do cofre</label><div class="field {field_extra}"><input id="vp" type="password" {val(value)} autocomplete="current-password"><button class="btn gho sm-b" style="height:28px">Mostrar</button></div>'
            f'{msg}<button class="btn pri full" style="margin-top:16px;height:40px">Desbloquear</button>'
            '<div class="row" style="margin-top:14px"><a href="#recuperar" class="sm b">Esqueci a senha</a><span class="sm mut ml">Trancado às 17:42</span></div>')

def s10():
    return (f'<div class="ob"><div style="align-self:flex-start">{traffic()}</div><div class="obc" style="width:420px;margin-top:120px">{unlock_card("foc")}</div>'
            '<div class="sm mut" style="margin-top:16px">As notas só são decifradas na memória deste computador.</div></div>')

def s11():
    inner = ('<h1>Recuperar com a chave</h1>'
             '<p>Cole a chave de recuperação que você guardou ao criar o cofre. Depois, crie uma senha nova. Suas notas continuam como estão.</p>'
             '<label class="lbl" for="rk">Chave de recuperação</label>'
             f'<textarea id="rk" placeholder="AGE-SECRET-KEY-1…" style="width:100%;height:76px;resize:none;border:1px solid var(--accent);box-shadow:0 0 0 3px var(--accent-soft);border-radius:8px;padding:10px 12px;font-family:\'JetBrains Mono\',monospace;font-size:13.5px;background:var(--bg-raised);color:var(--text)"></textarea>'
             '<div class="help" style="margin:6px 0 18px">Espaços e quebras de linha são ignorados.</div>'
             + pwfield("np1", "Nova senha do cofre", "") + '<div style="height:16px"></div>' + pwfield("np2", "Repita a nova senha", "") +
             '<div class="row" style="margin-top:28px"><button class="btn gho">Voltar</button><button class="btn pri ml dis" aria-disabled="true">Definir nova senha</button></div>')
    return (f'<div class="ob"><div style="align-self:flex-start">{traffic()}</div><div class="obc" style="width:520px;margin-top:70px">{inner}</div></div>')

def s12():
    def box(cap, inner):
        return f'<div class="col"><div class="cap">{cap}</div><div class="obc" style="width:100%;margin-top:0;padding:28px 30px">{inner}</div></div>'
    a = unlock_card("err", f'<div class="row sm dgr b" role="alert" style="gap:6px;margin-top:8px">{ic("alert",14,1.8)}Senha incorreta. Confira se o Caps Lock está ligado.</div>', "")
    b = (f'<div class="row" style="gap:10px;margin-bottom:10px">{ic("cloud-off",22,1.5,style="color:var(--warning)")}<h1 style="font-size:20px;margin:0">Sem conexão com nuvem.exemplo.com.br</h1></div>'
         '<p style="font-size:14px">Sem conexão, o DoNote não abre notas, porque elas só existem no Nextcloud. Ele tenta de novo a cada 15 segundos.</p>'
         '<div class="row"><span class="sm mut row" style="gap:6px"><i class="spin"></i>Próxima tentativa em 12 s</span><button class="btn pri ml">Tentar agora</button></div>')
    c = (f'<div class="row" style="gap:10px;margin-bottom:10px">{ic("shield",22,1.5,style="color:var(--warning)")}<h1 style="font-size:20px;margin:0">Esta rede não é segura para o DoNote</h1></div>'
         '<p style="font-size:14px">A conexão passa por um intermediário antes de chegar ao seu Nextcloud, o que é comum em redes de empresas. Para proteger seu acesso, o DoNote não envia nada por ela. Conecte-se a outra rede para abrir suas notas.</p>'
         f'<div class="banner w" style="margin-bottom:16px">{ic("cloud-off",16)}<span>2 alterações guardadas criptografadas neste computador aguardam uma rede segura.</span></div>'
         '<div class="row"><button class="btn pri ml">Tentar de novo</button></div>')
    d = (f'<div class="row" style="gap:10px;margin-bottom:10px">{ic("alert",22,1.5,style="color:var(--danger)")}<h1 style="font-size:20px;margin:0">O cofre foi alterado no servidor</h1></div>'
         '<p style="font-size:14px">A chave do cofre no servidor não corresponde à sua senha. Alguém pode ter alterado os arquivos do cofre. O DoNote não vai salvar nada até isso ser verificado.</p>'
         '<div class="row"><button class="btn gho">Sair do DoNote</button><button class="btn sec ml">Ver detalhes</button></div>')
    grid = f'<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:32px 40px">{box("Senha incorreta",a)}{box("Sem conexão ao abrir",b)}{box("Rede que inspeciona HTTPS ao abrir",c)}{box("Cofre alterado no servidor",d)}</div>'
    return ('<div class="sheet"><h1>Erros na abertura</h1><p>Estados da tela de desbloqueio. O texto diz o que aconteceu e o que fazer; nenhum mostra código de erro.</p>' + grid + '</div>')

SCREENS = [
 ("Acesso-01-BoasVindas", "Boas-vindas", 1200, 760, s01),
 ("Acesso-02-Computador", "Este computador", 1200, 760, s02),
 ("Acesso-03-Servidor", "Servidor", 1200, 760, s03),
 ("Acesso-04-Entrar", "Entrar no Nextcloud", 1200, 860, s04),
 ("Acesso-05-Pasta", "Pasta do cofre", 1200, 800, s05),
 ("Acesso-06-Senha", "Senha do cofre", 1200, 820, s06),
 ("Acesso-07-Chave", "Chave de recuperação", 1200, 860, s07),
 ("Acesso-08-Importar", "Importar notas", 1200, 760, s08),
 ("Acesso-09-ResumoImportacao", "Resumo da importação", 1200, 820, s09),
 ("Acesso-10-Desbloqueio", "Desbloqueio", 1200, 760, s10),
 ("Acesso-11-Recuperar", "Recuperar com a chave", 1200, 820, s11),
 ("Acesso-12-ErrosAbertura", "Erros na abertura", 1440, 1180, s12),
]
