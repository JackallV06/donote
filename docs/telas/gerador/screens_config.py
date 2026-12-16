from base import *
import base

SECTIONS = [("Conta", "user"), ("Segurança", "shield"), ("Aparência", "sun"), ("Editor", "pen"), ("Geral", "sliders")]

def win(active, content):
    nav = "".join(f'<button class="nav{" on" if n == active else ""}"{" aria-current=\"page\"" if n == active else ""}>{ic(i)}{n}</button>' for n, i in SECTIONS)
    return (f'<div style="min-height:100vh;display:flex;flex-direction:column;font-family:\'Hanken Grotesk\',system-ui,sans-serif;font-size:14px;line-height:1.45;color:var(--text);background:var(--bg-list)">'
            f'<div class="row" style="height:40px;padding:0 12px;border-bottom:1px solid var(--border);background:var(--bg-sidebar)">{traffic()}<span class="b grow" style="text-align:center;margin-right:64px">{active}</span></div>'
            f'<div class="row" style="flex:1;align-items:stretch;gap:0">'
            f'<nav aria-label="Seções das configurações" class="col" style="width:200px;padding:12px;gap:2px;background:var(--bg-sidebar);border-right:1px solid var(--border)">{nav}</nav>'
            f'<main class="grow" style="padding:24px 28px">{content}</main></div></div>')

def setrow(title, help_, control):
    h = f'<div class="help" style="margin-top:2px">{help_}</div>' if help_ else ""
    return f'<div class="set"><div class="grow"><div class="b">{title}</div>{h}</div>{control}</div>'

def sw(on, label):
    return f'<button class="sw{" on" if on else ""}" role="switch" aria-checked="{"true" if on else "false"}" aria-label="{label}"></button>'

def select(text, w=180):
    return f'<button class="field sel" style="width:{w}px;height:34px">{text}{ic("chev-d",14)}</button>'

def grp(title, rows):
    return f'<div class="gt">{title}</div><div class="grp">{"".join(rows)}</div>'

def k27():
    c = (grp("Nextcloud", [
            setrow("Servidor", "nuvem.exemplo.com.br", f'<span class="row acc sm b" style="gap:6px">{ic("check",14,2)}Conectado</span>'),
            setrow("Usuário", "usuario", ""),
            setrow("Pasta do cofre", "/DoNote", '<button class="btn sec sm-b">Trocar pasta…</button>')])
         + grp("Este computador", [
            setrow("Tipo de computador", "Define os padrões de login e travamento. Mudar aqui não altera o que você já ajustou.", '<div class="seg" role="radiogroup" aria-label="Tipo de computador"><button role="radio" aria-checked="false">Meu</button><button class="on" role="radio" aria-checked="true">Trabalho</button></div>'),
            setrow("Lembrar o login neste computador", "Desligado: o DoNote pede o login do Nextcloud a cada abertura e revoga o acesso ao fechar.", sw(False, "Lembrar o login neste computador"))])
         + grp("Sair", [setrow("Sair da conta", "Apaga o acesso deste computador e revoga a senha de aplicativo no Nextcloud. Suas notas continuam no servidor.", f'<button class="btn dgo sm-b">{ic("logout",14)}Sair da conta…</button>')]))
    return win("Conta", c)

def k28():
    c = (grp("Travamento", [
            setrow("Trancar o cofre após", "Tempo sem usar o teclado ou o mouse no DoNote.", select("5 minutos sem uso", 190)),
            setrow("Trancar ao bloquear a tela do computador", "Também tranca quando o computador suspende.", sw(True, "Trancar ao bloquear a tela do computador")),
            setrow("Trancar agora", "", '<button class="btn sec sm-b">Trancar <span class="kbd" style="margin-left:4px">⌘L</span></button>')])
         + grp("Senha e chave", [
            setrow("Senha do cofre", "Trocar a senha regrava só a chave protegida; as notas não mudam.", '<button class="btn sec sm-b">Trocar senha…</button>'),
            setrow("Chave de recuperação", "Pede a senha do cofre antes de mostrar.", '<button class="btn sec sm-b">Ver chave…</button>')])
         + grp("Proteção", [
            setrow("Esconder o DoNote em capturas e compartilhamentos de tela", "Vale também para as suas próprias capturas e para o Teams ou o Zoom.", sw(True, "Esconder o DoNote em capturas e compartilhamentos de tela")),
            setrow("Limpar a área de transferência ao trancar", "Só se o conteúdo copiado veio do DoNote.", sw(True, "Limpar a área de transferência ao trancar")),
            setrow("Mostrar o título da nota nos lembretes", "O sistema guarda o histórico de notificações em disco, sem criptografia.", sw(False, "Mostrar o título da nota nos lembretes"))])
         + grp("Rede", [setrow("Redes que inspecionam HTTPS", "O DoNote não se conecta por elas, para proteger seu acesso ao Nextcloud. Alterações feitas nessas redes ficam guardadas criptografadas até uma rede segura.", f'<span class="row acc sm b" style="gap:6px;white-space:nowrap">{ic("check",14,2)}Rede atual segura</span>')]))
    return win("Segurança", c)

def k29():
    def theme_card(name, on, bg, side, lines):
        st = "box-shadow:inset 0 0 0 2px var(--accent)" if on else "box-shadow:inset 0 0 0 1px var(--border-strong)"
        prev = (f'<div style="height:74px;border-radius:8px;overflow:hidden;display:flex;background:{bg}">'
                f'<div style="width:30%;background:{side}"></div><div style="flex:1;padding:10px;display:flex;flex-direction:column;gap:6px">'
                f'<div style="height:7px;width:60%;border-radius:3px;background:{lines}"></div><div style="height:5px;width:90%;border-radius:3px;background:{lines};opacity:.5"></div><div style="height:5px;width:75%;border-radius:3px;background:{lines};opacity:.5"></div></div></div>')
        return (f'<button role="radio" aria-checked="{"true" if on else "false"}" class="col" style="width:150px;gap:8px;padding:8px;border-radius:12px;background:var(--bg-raised);{st}">{prev}'
                f'<span class="row" style="gap:8px"><span class="radio{" on" if on else ""}" style="margin-top:0"></span><span class="{"b" if on else ""}">{name}</span></span></button>')
    themes = ('<div class="row" role="radiogroup" aria-label="Tema" style="gap:12px;padding:14px 0">'
              + theme_card("Sistema", True, "linear-gradient(90deg,#FFFFFF 50%,#171A21 50%)", "linear-gradient(90deg,#E6EBE5 50%,#1D2129 50%)", "#7D8982")
              + theme_card("Claro", False, "#FFFFFF", "#E6EBE5", "#C9D3CB") + theme_card("Escuro", False, "#171A21", "#1D2129", "#3A4150") + '</div>')
    seg = lambda opts, on: '<div class="seg" role="radiogroup">' + "".join(f'<button role="radio" aria-checked="{"true" if o == on else "false"}"{" class=\"on\"" if o == on else ""}>{o}</button>' for o in opts) + '</div>'
    sample = ('<div style="margin-top:6px;padding:16px 18px;border-radius:12px;background:var(--bg-editor);border:1px solid var(--border)">'
              '<div style="font-family:\'Literata\',serif;font-size:18px;line-height:1.7">Um app de notas que não deixa rastro legível no computador do trabalho.</div></div>')
    c = (f'<div class="gt">Tema</div><div class="grp">{themes}</div>'
         + grp("Leitura e escrita", [
            setrow("Tamanho do texto das notas", "16, 18 ou 20 pixels. A interface não muda.", seg(["Pequeno", "Médio", "Grande"], "Médio")),
            setrow("Largura da coluna do editor", "600, 720 ou 880 pixels.", seg(["Estreita", "Média", "Larga"], "Média"))])
         + grp("Movimento", [
            setrow("Animações", "Reduzidas troca deslizes e ampliações por um esmaecimento curto. \u201cSeguir o sistema\u201d obedece à opção de reduzir movimento do macOS ou do Windows.", seg(["Seguir o sistema", "Reduzidas"], "Seguir o sistema"))])
         + '<div class="gt">Prévia</div>' + sample)
    return win("Aparência", c)

def k30():
    c = (grp("Escrita", [
            setrow("Mostrar sempre o Markdown", "Desliga a prévia ao vivo: a sintaxe aparece em todas as linhas, não só na linha em edição.", sw(False, "Mostrar sempre o Markdown")),
            setrow("Verificação ortográfica", "Usa o dicionário do sistema. O DoNote não oferece “Adicionar ao dicionário”, porque isso grava palavras em disco.", sw(True, "Verificação ortográfica")),
            setrow("Idioma da verificação", "", select("Português (Brasil)", 200))])
         + grp("Atalhos de teclado", [setrow("Lista de atalhos", "Todos os atalhos do DoNote, com a versão para macOS e para Windows.", '<button class="btn sec sm-b">Ver atalhos</button>')]))
    return win("Editor", c)

def k31():
    c = (grp("Ao fechar e ao ligar", [
            setrow("Abrir o DoNote ao ligar o computador", "Necessário para receber lembretes sem abrir o app.", sw(False, "Abrir o DoNote ao ligar o computador")),
            setrow("Continuar na barra de menus ao fechar a janela", "No Windows, na bandeja do sistema. Os lembretes continuam funcionando.", sw(True, "Continuar na barra de menus ao fechar a janela"))])
         + grp("Lixeira", [setrow("Apagar itens da lixeira após", "", select("30 dias", 160))])
         + grp("Importar e exportar", [
            setrow("Importar notas", "De uma pasta do Obsidian ou da exportação Markdown do Joplin.", f'<button class="btn sec sm-b">{ic("upload",14)}Importar…</button>'),
            setrow("Exportar todas as notas", "Grava as notas sem criptografia na pasta escolhida.", f'<button class="btn sec sm-b">{ic("download",14)}Exportar…</button>')])
         + grp("Sobre", [
            setrow("DoNote 1.0.0", "Para pedir ajuda, copie o diagnóstico: ele traz versões e erros recentes, sem conteúdo de notas.", '<button class="btn sec sm-b">Copiar diagnóstico</button>'),
            setrow("Licenças de código aberto", "", '<button class="btn gho sm-b">Ver licenças</button>')]))
    return win("Geral", c)

SCREENS = [
 ("Config-27-Conta", "Configurações: Conta", 880, 710, k27),
 ("Config-28-Seguranca", "Configurações: Segurança", 880, 960, k28),
 ("Config-29-Aparencia", "Configurações: Aparência", 880, 770, k29),
 ("Config-30-Editor", "Configurações: Editor", 880, 680, k30),
 ("Config-31-Geral", "Configurações: Geral", 880, 800, k31),
]
