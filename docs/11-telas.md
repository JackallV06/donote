# Catálogo de telas

Cada tela tem uma imagem (`docs/telas/png/<nome>.png`) e um HTML com as medidas exatas (`docs/telas/html/<nome>.html`, abre no navegador). O HTML é referência visual, não código para copiar: no app, use componentes React com os tokens de `06-ui.md`. Os textos das telas são os textos finais da interface e vão para `src/i18n/pt-BR.json`.

As telas mostram o macOS. No Windows, a barra de título é nativa e a faixa com os três botões da janela não existe (`06-ui.md`, seção 1). Nas telas, os atalhos aparecem com ⌘; no Windows, use a coluna da tabela de atalhos de `07-ux.md`.

Dados de exemplo (cadernos, notas, servidor `nuvem.exemplo.com.br`, usuário `usuario`) são fictícios.

As animações e transições entre estados estão em `13-movimento.md`. O protótipo `docs/telas/movimento/prototipo.html` mostra a tela principal, o desbloqueio e o primeiro uso em movimento, com dados simplificados; em medida, texto ou layout, valem as imagens e a ordem de precedência do `CLAUDE.md`.

Se você precisar de uma tela ou de um estado que não está aqui, pare e pergunte ao dono.

## Primeiro uso e acesso

### Acesso-01 Boas-vindas
- **Quando:** primeira abertura do app neste computador, sem configuração salva.
- **Conteúdo:** marca do DoNote; título "Suas notas, só no seu Nextcloud"; texto; três linhas com ícone (cadeado, nuvem, chave); botão "Começar".
- **Teclado:** Enter aciona "Começar".

### Acesso-02 Este computador
- **Quando:** passo 2.
- **Conteúdo:** dois cartões de opção (`role="radiogroup"`). A tela mostra o estado depois de escolher "Computador do trabalho ou compartilhado"; ao abrir, nenhum vem marcado e "Continuar" fica desativado.
- **Efeito:** grava o tipo de computador nas configurações e aplica os padrões de `07-ux.md`.
- **Teclado:** ↑ ↓ trocam a opção; Enter continua.

### Acesso-03 Servidor
- **Quando:** passo 3.
- **Estados:** vazio (botão desativado); verificando (indicador giratório no campo e "Verificando…" abaixo); encontrado (tela); erros de `07-ux.md`, abaixo do campo, com borda de erro.
- **Detalhe:** o app guarda só o endereço normalizado (`https://host`).

### Acesso-04 Entrar no Nextcloud
- **Quando:** passo 4 e em todo login posterior (sem "Passo N de 8" fora do primeiro uso).
- **Conteúdo:** área de 250 px com a página de login do Nextcloud carregada numa webview anônima (o desenho mostra um marcador no lugar dela); linha inferior com "Aguardando sua aprovação…", "Cancelar" e "Abrir no navegador".
- **Estados:** aguardando (tela); aprovado (avança sozinho); tempo esgotado (20 min) com "O tempo para entrar acabou." e "Tentar de novo"; cancelado (volta ao passo anterior).

### Acesso-05 Pasta do cofre
- **Quando:** passo 5.
- **Conteúdo:** caminho ("Arquivos"), botão "Nova pasta", lista de pastas (`listbox`); a nova pasta aparece com a marca "Será criada"; aviso sobre pastas compartilhadas.
- **Comportamento:** duplo clique entra na pasta e o caminho vira breadcrumb clicável; pasta com cofre existente mostra a marca "Cofre do DoNote" e leva ao desbloqueio; pasta compartilhada abre o diálogo de `07-ux.md`.

### Acesso-06 Senha do cofre
- **Quando:** passo 6, só na criação do cofre.
- **Conteúdo:** campo de senha com "Mostrar"; indicador de 4 segmentos com nome do nível; ajuda; campo "Repita a senha"; confirmação "As senhas são iguais".
- **Regras:** `07-ux.md`, seção "Senha do cofre". Diferença entre as senhas aparece ao sair do segundo campo: "As senhas não são iguais."

### Acesso-07 Chave de recuperação
- **Quando:** passo 7, logo depois de criar o cofre.
- **Conteúdo:** caixa com a chave em blocos de 5 caracteres, fonte JetBrains Mono; "Copiar chave"; faixa de aviso; caixa "Guardei a chave de recuperação em um lugar seguro"; "Continuar".
- **Regras:** a chave da imagem é ilustrativa. Não há "Voltar" depois que o cofre foi criado. A tela não pode ser capturada (Z13).

### Acesso-08 Importar
- **Quando:** passo 8.
- **Conteúdo:** dois cartões de opção. O botão muda de nome: "Escolher pasta…" com a primeira opção, "Começar a usar" com a segunda.

### Acesso-09 Resumo da importação
- **Quando:** depois de escolher a pasta (também a partir de Configurações, Geral).
- **Conteúdo:** pasta escolhida; quatro números; "Precisa da sua atenção (N)" com os problemas; nota de que os originais não mudam; "Cancelar" e "Importar N notas".
- **Durante a importação:** a mesma janela troca o conteúdo por uma barra de progresso "Importando 120 de 312 notas…" e "Cancelar importação" (as notas já importadas ficam). Ao terminar: "312 notas importadas para o caderno “Importado do Obsidian”." e "Abrir o caderno".

### Acesso-10 Desbloqueio
- **Quando:** toda abertura com cofre configurado e sempre que o cofre for trancado.
- **Conteúdo:** marca; "Desbloquear o cofre"; servidor e pasta; campo de senha focado; "Desbloquear"; "Esqueci a senha" (vai para Acesso-11); "Trancado às HH:MM" (só depois de trancar nesta execução).
- **Estados:** desbloqueando (botão com indicador e "Desbloqueando…", campo desativado); erros em Acesso-12.

### Acesso-11 Recuperar com a chave
- **Quando:** a partir de "Esqueci a senha" ou de Configurações, Segurança.
- **Conteúdo:** área de texto para a chave (aceita espaços e quebras); nova senha e confirmação, com as mesmas regras de Acesso-06; "Definir nova senha".
- **Erros:** chave inválida (texto em `07-ux.md`).

### Acesso-12 Erros na abertura
Folha com quatro variações da tela de desbloqueio: senha incorreta; sem conexão (com contagem até a próxima tentativa); rede que inspeciona HTTPS (com o aviso da fila, só se houver itens); cofre alterado no servidor.

## App

### App-13 Tela principal, tema claro
- **Regiões:** barra lateral, lista do caderno "DoNote", editor com a nota "Ideias para o DoNote", barra de status "Salvo".
- **Barra lateral, de cima para baixo:** faixa dos botões da janela (só macOS); "Nova nota ⌘N"; "Buscar ⌘K" (abre a paleta); Todas as notas, Tarefas (com "1 vencida" em âmbar quando houver), Lixeira; "Cadernos" com "+" (novo caderno); árvore; "Tags" (até 12 visíveis; mais que isso, "Ver todas as tags"); rodapé com servidor, pasta, botão de configurações e botão de trancar.
- **Editor:** mostra a linha "## Atalhos" em edição (marcadores visíveis) e uma imagem anexada.

### App-14 Tela principal, tema escuro
Igual à App-13 com os tokens do tema escuro.

### App-15 Tarefa com seletor de prazo
- **Quando:** nota "Testar Login Flow v2" transformada em tarefa; o chip de prazo foi clicado.
- **Conteúdo:** barra de tarefa (Concluída, Prazo, Lembrete); popover de 540 px ancorado no chip, com atalhos à esquerda, calendário (hoje com contorno, dia escolhido preenchido), Hora, Lembrete, "Cancelar" e "Aplicar".
- **Teclado:** setas movem o dia no calendário; PageUp e PageDown trocam o mês; Enter aplica; Esc fecha sem mudar.

### App-16 Vista Tarefas
- **Quando:** "Tarefas" selecionado na barra lateral.
- **Lista:** grupos recolhíveis com contagem; cada tarefa mostra caixa, título, caderno e prazo. A tarefa vencida aberta no editor tem a barra de tarefa em `--danger-soft`.
- **"+"** no cabeçalho cria tarefa nova (no caderno "Notas").

### App-17 Busca completa
- **Quando:** ⌘⇧F.
- **Lista:** campo de busca com botão limpar; pílula de filtro "tag: revisar"; "3 resultados em 128 notas"; resultados com trecho e termo marcado.
- **Editor:** faixa "1 de 1 ocorrência de “backup” nesta nota" com setas; termo marcado no texto. Esc fecha a busca e volta à lista anterior.

### App-18 Paleta de comandos e Ir para nota
Folha com os dois estados do mesmo componente: ⌘K com "lemb" (comandos e notas) e ⌘P com "ref" (só notas, letras coincidentes em negrito, última linha "Criar nota “ref”"). No app, aparecem sobre a janela escurecida.

### App-19 Histórico de versões
- **Quando:** ⌘⇧H ou botão de histórico.
- **Layout:** a lista saiu do layout por falta de espaço (regra de `06-ui.md`).
- **Editor:** versão escolhida em leitura, com faixa e "Voltar para a atual".
- **Painel:** texto sobre retenção; versões (atual marcada); diferenças em relação à atual; "Restaurar esta versão" e "Copiar o texto desta versão".
- **Estados não desenhados:** carregando versões (linhas-esqueleto no painel); nenhuma versão anterior ("O Nextcloud ainda não guardou versões anteriores desta nota."); servidor com versões desligadas ("O app de versões está desligado no seu Nextcloud.").

### App-20 Conflito e comparação
- **Quando:** "Comparar as duas versões" na faixa de conflito.
- **Conteúdo:** faixa de conflito; título "Comparar as duas versões" com "Decidir depois"; duas colunas com linhas iguais, linhas só de um lado (+) e linhas que faltam (−); "Ficar com esta" em cada coluna (a sua versão com botão primário); nota sobre a lixeira.

### App-21 Lixeira
- **Lista:** "Esvaziar lixeira" (destrutivo leve) no cabeçalho; aviso sobre os 30 dias; itens com "Excluída há N dias" e caderno de origem.
- **Editor:** faixa com "Restaurar" e "Apagar para sempre"; texto em `--text-muted`, só leitura.

### App-22 Visualizador de PDF
- **Quando:** "Abrir" num anexo PDF.
- **Barra:** "Voltar para a nota", nome e tamanho, página atual (campo) e total, zoom (−, porcentagem, +), "Salvar uma cópia…".
- **Área:** páginas renderizadas a partir da memória (pdf.js), fundo `--bg-sunken`, rolagem vertical.

## Componentes e estados

### Comp-23 Elementos do editor
Todos os elementos Markdown na prévia ao vivo: título da nota, títulos 1 a 3, parágrafo com ênfases e links, linha em edição, listas, lista de tarefas, citação, bloco de código, tabela, divisor, imagem anexada (com botões de tela cheia e mais ações), anexo PDF, outro anexo, imagem enviando, link para nota inexistente, termo encontrado.

### Comp-24 Estados e avisos
Oito estados da barra de status, seis faixas do editor, bloco de "Sem conexão" da barra lateral, três avisos temporários e quatro estados vazios.

### Comp-25 Menus e diálogos
- Menus: nota, caderno, tag, "Mais ações".
- Diálogos: Mover para…; Excluir caderno; Renomear caderno; Esvaziar lixeira; Mesclar tag; Sair da conta (com fila); Lembretes perdidos; Salvar uma cópia; Exportar todas as notas.
- Diálogos não desenhados, no mesmo modelo: "Apagar esta nota para sempre?" ("A nota “x” será apagada do Nextcloud. O DoNote não consegue desfazer isso." / "Apagar nota"); "Excluir a tag “x”?" ("A tag sai de 7 notas. As notas não mudam." / "Excluir tag"); "Trocar a senha do cofre" (senha atual, nova, repetir; "Trocar senha"); "Ver chave de recuperação" (pede a senha; depois mostra a caixa de Acesso-07 com "Copiar chave" e "Fechar"); "Abrir no navegador?" (`07-ux.md`).

### Comp-26 Componentes base
Botões, campos, controles, tags, teclas, dica, indicadores de carregamento, itens de lista e de árvore, nos dois temas.

## Configurações

Janela própria (`06-ui.md`, seção 9). Abre na última seção vista.

### Config-27 Conta
Servidor (com "Conectado"), usuário, pasta do cofre ("Trocar pasta…" abre Acesso-05 em modo de troca); tipo de computador; lembrar o login; "Sair da conta…" (diálogo de Comp-25).

### Config-28 Segurança
Trancar após (5, 15, 30 ou 60 minutos sem uso); trancar ao bloquear a tela; "Trancar ⌘L"; trocar senha; ver chave; esconder em capturas; limpar área de transferência; mostrar título nos lembretes; estado da rede (sem opção de liberar, D18). Rede insegura: a linha mostra "Rede atual insegura" em `--warning`.

### Config-29 Aparência
Tema (Sistema, Claro, Escuro) em cartões com miniatura; tamanho do texto das notas; largura da coluna do editor; Animações (Seguir o sistema, Reduzidas), aplicada na hora; prévia com o texto de exemplo.

### Config-30 Editor
Mostrar sempre o Markdown; verificação ortográfica; idioma da verificação (lista dos idiomas que o sistema oferece); "Ver atalhos" (abre o diálogo de ajuda na lista de atalhos).

### Config-31 Geral
Abrir ao ligar o computador; continuar na barra de menus (Windows: "na bandeja"); prazo da lixeira (7, 30, 90 dias, Nunca); importar; exportar; versão do app e "Copiar diagnóstico" (aviso temporário "Diagnóstico copiado."); licenças.

## Estados sem tela própria

| Estado | Como é |
|---|---|
| Modo leitura | Editor sem marcadores nem cursor; na barra de ferramentas, à esquerda dos ícones, o rótulo "Modo leitura" e o botão secundário pequeno "Editar". |
| Modo foco | Só o editor, sem barra lateral e lista; barra de ferramentas e barra de status continuam. |
| Lista recolhida | Botão `panel-left` no início da barra de ferramentas; a lista abre como camada de 320 px com sombra. |
| Arrastando notas | Miniatura com o título da primeira nota e o número de notas ("3 notas"); caderno sob o cursor com o visual de alvo de soltura. |
| Seleção múltipla | Itens selecionados com o visual de selecionado; editor mostra "3 notas selecionadas" com os botões "Mover para…", "Adicionar tag…" e "Mover para a lixeira". |
| Editor sem nota | Estado vazio "Selecione uma nota ou crie uma nova com ⌘N." no centro do editor. |
| Renomear na árvore | O item vira campo de texto do mesmo tamanho; Enter confirma, Esc cancela. |
| Novo caderno | Item novo na árvore já em modo de renomear, com o nome "Novo caderno" selecionado. |
| Imagem em tela cheia | Camada `--overlay` mais escura (opacidade 0,85), imagem centralizada, nome e "Fechar" no topo; Esc fecha. |
| Diálogo de ajuda | Diálogo de 560 px com abas "Proteção" (texto dos limites, `01-principios.md`) e "Atalhos" (tabela de `07-ux.md`). |
| Menu da bandeja / barra de menus | Abrir o DoNote; Nova nota; Trancar o cofre; Sair do DoNote. |
| Notificação de lembrete | Título "Lembrete do DoNote"; corpo "Você tem um lembrete agora." (ou o título da nota, se a opção estiver ligada). |
