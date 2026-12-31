# Catálogo de telas

Cada tela tem uma imagem (`docs/telas/png/<nome>.png`) e um HTML com as medidas exatas (`docs/telas/html/<nome>.html`, abre no navegador). O HTML é referência visual, não código para copiar: no app, use componentes React com os tokens de `06-ui.md`. Os textos das telas são os textos finais da interface e vão para `src/i18n/pt-BR.json`.

As telas mostram o macOS. No Windows, a barra de título é nativa e a faixa com os três botões da janela não existe (`06-ui.md`, seção 1). Nas telas, os atalhos aparecem com ⌘; no Windows, use a coluna da tabela de atalhos de `07-ux.md`.

Dados de exemplo (cadernos, notas, servidor `nuvem.exemplo.com.br`, usuário `usuario`) são fictícios.

As animações e transições entre estados estão em `13-movimento.md`. O protótipo `docs/telas/movimento/prototipo.html` mostra a tela principal, o desbloqueio (fora de uso desde a D65) e o primeiro uso em movimento, com dados simplificados; em medida, texto ou layout, valem as imagens e a ordem de precedência do `CLAUDE.md`.

Se você precisar de uma tela ou de um estado que não está aqui, pare e pergunte ao dono.

## Primeiro uso e acesso

### Acesso-01 Boas-vindas
- **Quando:** primeira abertura do app neste computador, sem configuração salva.
- **Conteúdo:** marca do DoNote; título "Suas notas, só suas"; texto "O DoNote guarda suas notas como arquivos Markdown numa pasta do seu Nextcloud, com uma cópia neste computador para funcionar sem internet."; três linhas com ícone Lucide: `cloud` "Um lugar só: a pasta que você escolher no seu Nextcloud", `file-text` "Arquivos comuns, que também abrem no Obsidian e no navegador", `wifi-off` "Funciona sem internet e envia as alterações quando a conexão volta"; botão "Começar". Textos aprovados pelo dono em 23/12/2026; a imagem ainda mostra os textos do cofre, que saíram com a D65.
- **Teclado:** Enter aciona "Começar".

### Acesso-02 Este computador
- **Quando:** passo 2.
- **Conteúdo:** dois cartões de opção (`role="radiogroup"`). A tela mostra o estado depois de escolher "Computador do trabalho ou compartilhado"; ao abrir, nenhum vem marcado e "Continuar" fica desativado.
- **Texto de apoio** (aprovado pelo dono em 23/12/2026): "A resposta define se o DoNote lembra o seu login neste computador. Você pode mudar depois em Configurações."
- **Textos dos cartões** (aprovados pelo dono em 23/12/2026; a imagem ainda fala em trancar o cofre): "Meu computador": "Lembra o login do Nextcloud."; "Computador do trabalho ou compartilhado": "Pede o login do Nextcloud sempre que o app abre."
- **Efeito:** grava o tipo de computador nas configurações e aplica os padrões de `07-ux.md`.
- **Teclado:** ↑ ↓ trocam a opção; Enter continua.

### Acesso-03 Servidor
- **Quando:** passo 3.
- **Estados:** vazio (botão desativado); verificando (indicador giratório no campo e "Verificando…" abaixo); encontrado (tela); erros de `07-ux.md`, abaixo do campo, com borda de erro.
- **Detalhe:** o app guarda só o endereço normalizado (`https://host`).

### Acesso-04 Entrar no Nextcloud
- **Quando:** passo 4 e em todo login posterior (sem "Passo N de 6" fora do primeiro uso).
- **Conteúdo:** a página de login do Nextcloud abre numa janela anônima própria do DoNote (D72), não dentro do cartão. A área de 250 px do desenho fica com o ícone e o texto "A página de login do seu Nextcloud abriu numa janela do DoNote. Entre por lá e aprove o acesso." (aprovado pelo dono em 23/12/2026); a faixa de cima mostra o endereço da página. Linha inferior com "Aguardando sua aprovação…", "Cancelar" e "Abrir no navegador".
- **Estados:** aguardando (tela); aprovado (avança sozinho); tempo esgotado (20 min) com "O tempo para entrar acabou." e "Tentar de novo"; cancelado (volta ao passo anterior).

### Acesso-05 Pasta das notas
- **Quando:** passo 5.
- **Conteúdo:** caminho ("Arquivos"), botão "Nova pasta", lista de pastas (`listbox`); a nova pasta aparece com a marca "Será criada"; aviso sobre pastas compartilhadas.
- **Comportamento:** duplo clique entra na pasta e o caminho vira breadcrumb clicável; pasta compartilhada abre o diálogo de `07-ux.md`. Título "Onde ficam as suas notas?" e texto "Escolha uma pasta do seu Nextcloud. O DoNote guarda as notas lá como arquivos Markdown; uma pasta do Obsidian também serve." (aprovados pelo dono em 23/12/2026; a imagem ainda fala em cofre). A marca "Cofre do DoNote" das pastas existentes sai; se for preciso distinguir uma pasta que já tem notas, perguntar ao dono antes (regra 7).

### Acesso-06 Senha do cofre
Fora de uso desde a D65 (22/12/2026): não havia mais cofre. A imagem fica em `docs/telas/png/` só como histórico; não construir.

### Acesso-07 Chave de recuperação
Fora de uso desde a D65 (22/12/2026): não havia mais cofre. A imagem fica em `docs/telas/png/` só como histórico; não construir.

### Acesso-08 Importar
- **Quando:** passo 6, só com pasta vazia.
- **Conteúdo:** dois cartões de opção. O botão muda de nome: "Escolher pasta…" com a primeira opção, "Começar a usar" com a segunda.

### Acesso-09 Resumo da importação
- **Quando:** depois de escolher a pasta (também a partir de Configurações, Geral).
- **Conteúdo:** pasta escolhida; quatro números; "Precisa da sua atenção (N)" com os problemas; nota de que os originais não mudam; "Cancelar" e "Importar N notas".
- **Durante a importação:** a mesma janela troca o conteúdo por uma barra de progresso "Importando 120 de 312 notas…" e "Cancelar importação" (as notas já importadas ficam). Ao terminar: "312 notas importadas para o caderno “Importado do Obsidian”." e "Abrir o caderno".

### Acesso-10 Desbloqueio
Fora de uso desde a D65 (22/12/2026): não havia mais cofre. A imagem fica em `docs/telas/png/` só como histórico; não construir.

### Acesso-11 Recuperar com a chave
Fora de uso desde a D65 (22/12/2026): não havia mais cofre. A imagem fica em `docs/telas/png/` só como histórico; não construir.

### Acesso-12 Erros na abertura
Fora de uso desde a D65 (22/12/2026): não havia mais cofre. A imagem fica em `docs/telas/png/` só como histórico; não construir. Os erros que continuam (certificado inválido, pasta não encontrada) aparecem como faixa no editor, `07-ux.md`.

## App

### App-13 Tela principal, tema claro
- **Regiões:** barra lateral, lista do caderno "DoNote", editor com a nota "Ideias para o DoNote", barra de status "Salvo".
- **Barra lateral, de cima para baixo:** faixa dos botões da janela (só macOS); "Nova nota ⌘N"; "Buscar ⌘K" (abre a paleta); Todas as notas, Tarefas (com "1 vencida" em âmbar quando houver), Lixeira; "Cadernos" com "+" (novo caderno); árvore; "Tags" (até 12 visíveis; mais que isso, "Ver todas as tags"); rodapé com servidor, pasta e botão de configurações (o botão de trancar da imagem saiu com a D65).
- **Por entrega (D77):** Buscar e Tags aparecem na v0.4, anexos na v0.5, Tarefas, prazo e lembrete na v0.8, histórico na v0.9. Antes disso, o botão, a seção ou o item não aparece.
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
- Diálogos não desenhados, no mesmo modelo: "Apagar esta nota para sempre?" ("A nota “x” será apagada do Nextcloud. O DoNote não consegue desfazer isso." / "Apagar nota"); "Excluir a tag “x”?" ("A tag sai de 7 notas. As notas não mudam." / "Excluir tag"); "Abrir no navegador?" (`07-ux.md`).

### Comp-26 Componentes base
Botões, campos, controles, tags, teclas, dica, indicadores de carregamento, itens de lista e de árvore, nos dois temas.

## Configurações

Janela própria (`06-ui.md`, seção 9). Abre na última seção vista.

### Config-27 Conta
Servidor (com "Conectado"), usuário, pasta das notas ("Trocar pasta…" abre Acesso-05 em modo de troca); tipo de computador; lembrar o login; "Sair da conta…" (diálogo de Comp-25).
- **Textos** (aprovados pelo dono em 30/12/2026, D74; a imagem ainda fala em cofre e travamento): "Pasta das notas"; tipo de computador: "Define o padrão de “Lembrar o login”. Mudar aqui não altera o que você já ajustou."
- **Estados:** "Conectado" só quando o Nextcloud aceita o acesso naquele momento; sem login, "Trocar pasta…" fica desativado.
- **Sair da conta:** o diálogo tem a caixa "Apagar também as notas guardadas neste computador", desmarcada. Sem marcar, a janela principal continua com a lista e o botão para entrar; marcando, volta às boas-vindas. Se não der para revogar o acesso (sem internet), o diálogo continua aberto e diz por quê; nada é apagado.

### Config-28 Segurança
Fora de uso desde a D65 (22/12/2026): não havia mais cofre. A imagem fica em `docs/telas/png/` só como histórico; não construir. Nenhuma das opções continua: trancar, senha e chave saíram; a área de transferência protegida fica sempre ligada (D68); o título nos lembretes passa a ser o padrão (D16); a rede deixa de ter estado próprio (D67). A seção some da janela de configurações.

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
| Menu da bandeja / barra de menus | Abrir o DoNote; Nova nota; Sair do DoNote. |
| Notificação de lembrete | Título "Lembrete do DoNote"; corpo "Você tem um lembrete agora." (ou o título da nota, se a opção estiver ligada). |
