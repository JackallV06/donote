# Funcionalidades da v1

## Comparação com o Joplin

| Função do Joplin | DoNote v1 | Observação |
|---|---|---|
| Cadernos e subcadernos | Sim | Profundidade livre; mover arrastando ou por "Mover para…" |
| Notas em Markdown | Sim | Editor com prévia ao vivo |
| Editor lado a lado e modo visualização | Parcial | Prévia ao vivo substitui o lado a lado; existe modo leitura (D11) |
| Tags | Sim | Só nos metadados da nota (D10) |
| Busca de texto completo | Sim | Ignora acentos e maiúsculas |
| Notas-tarefa com alarme | Sim | Prazo e lembrete são campos separados |
| Anexos e imagens | Sim | Até 50 MB por arquivo (D15) |
| Histórico de versões | Sim | Usa as versões do próprio Nextcloud (D13) |
| Lixeira | Sim | Esvazia sozinha após 30 dias |
| Criptografia de ponta a ponta | Não | Retirada pelo dono (D65); as notas são Markdown comum, legíveis no Obsidian e no Nextcloud |
| Sincronização WebDAV com Nextcloud | Sim | Pasta de arquivos .md no Nextcloud, com cópia local em cada computador (D66, D69) |
| Resolução de conflitos | Sim | Nunca sobrescreve; cria cópia de conflito (D14) |
| Links entre notas | Sim | Digitar `[[` abre a busca de notas |
| Importar | Pasta Markdown | A pasta do Obsidian já tem o formato do DoNote; também o export "MD + Front Matter" do Joplin; JEX fica para depois |
| Exportar | Nota em PDF; imprimir | A pasta das notas já é Markdown comum |
| Tema claro e escuro | Sim | Segue o sistema por padrão |
| KaTeX, Mermaid | Não | Depois da v1 |
| Web clipper, plugins | Não | |
| Celular | Não | |
| Notas compartilhadas | Não | |
| Uso offline | Sim | A cópia local abre e edita sem rede; as alterações sobem quando a conexão volta (D66) |

## Cadernos

- Árvore com profundidade livre. A interface recua cada nível em 16 px e corta nomes longos com reticências.
- Criar, renomear, mover (arrastando ou por "Mover para…") e excluir.
- Excluir caderno com notas: o diálogo diz quantas notas e subcadernos vão para a lixeira e pede confirmação.
- Ordem alfabética por padrão; o usuário pode reordenar arrastando. A ordem vale só neste computador e fica na cópia local (D79).
- Uma pasta nova nasce com um caderno "Notas". Nenhuma nota fica sem caderno: nota criada fora de um caderno vai para "Notas".
- A contagem ao lado do nome ignora notas na lixeira.

## Notas

- Título num campo próprio, acima do corpo, como no Joplin. Nota sem título aparece como "Sem título" na lista.
- Salvamento automático: o núcleo grava a alteração na cópia local 1 segundo depois que o usuário para de digitar, e também ao trocar de nota ou fechar, e envia ao Nextcloud em seguida.
- Ordenação da lista: alteração mais recente (padrão), data de criação ou título.
- Duplicar, mover para outro caderno, copiar link interno.
- Markdown: CommonMark com extensões GFM (tabelas, listas de tarefas, tachado, links automáticos), blocos de código com destaque de sintaxe e citações.
- Links entre notas: ao digitar `[[`, abre uma busca de notas; a escolha insere `[[Título]]`, como no Obsidian (D69). Clicar no link abre a nota. Se a nota de destino for renomeada, o DoNote atualiza os links que apontam para ela.
- Modo leitura (⌘E / Ctrl+E): esconde toda a sintaxe e bloqueia a edição.

## Tags

- Ficam nos metadados da nota, editadas no campo de tags abaixo do título, com autocompletar.
- Normalização: minúsculas, sem espaços nas pontas, acentos preservados ("finanças").
- Na barra lateral, clicar numa tag filtra a lista. Menu da tag: renomear, mesclar com outra, excluir (remove de todas as notas, com confirmação mostrando quantas).

## Busca

- ⌘K / Ctrl+K: paleta com comandos e notas.
- ⌘P / Ctrl+P: ir para nota, busca aproximada só por título.
- ⌘⇧F / Ctrl+Shift+F: busca completa, com trecho do texto em destaque em cada resultado.
- Ignora acentos e maiúsculas: "financas" encontra "Finanças".
- Filtros digitáveis: `tag:revisar`, `caderno:"Projetos"`, `tarefa:aberta`, `tarefa:feita`, `prazo:vencido`, frase exata entre aspas, `-palavra` para excluir.
- Ao abrir o app, o índice de texto completo é montado em segundo plano. Enquanto isso, a busca já funciona por título e mostra "Indexando 340 de 1.000 notas".

## Tarefas e lembretes

- Qualquer nota vira tarefa (⌘⇧T / Ctrl+Shift+T) e pode voltar a ser nota.
- Campos: concluída (com data), prazo (data, hora opcional) e lembrete (data e hora). O lembrete pode ser no prazo ou antes dele: 15 min, 1 h, 1 dia ou horário escolhido.
- Vista "Tarefas" na barra lateral, agrupada em: Vencidas, Hoje, Próximos 7 dias, Sem prazo, Concluídas (recolhido).
- A notificação do sistema mostra o título da nota (D16). Clicar nela abre o app na tarefa.
- Lembretes só disparam com o app em execução. Fechar a janela mantém o app na bandeja (Windows) ou na barra de menus (macOS). Existe a opção "Abrir o DoNote ao ligar o computador".
- Depois de reiniciar o app, os lembretes voltam a valer na hora, lidos da cópia local.
- Lembretes que passaram com o app fechado aparecem ao abrir: "2 lembretes passaram enquanto o DoNote estava fechado", com a lista.

## Anexos

- Arrastar para a nota, colar imagem da área de transferência ou usar o botão Anexar.
- Limite de 50 MB por arquivo.
- Imagens aparecem dentro da nota. PDFs abrem num visualizador dentro do app.
- Outros tipos aparecem como um cartão com nome, tamanho e o botão "Salvar uma cópia…", que avisa: "Isto grava o arquivo neste computador, fora da proteção do DoNote."
- Arrastar um anexo para fora do app não é permitido (criaria arquivo temporário).
- Anexos que nenhuma nota usa mais são apagados do Nextcloud quando a lixeira é esvaziada.

## Histórico de versões

- Painel lateral (⌘⇧H / Ctrl+Shift+H) com as versões que o Nextcloud guardou da nota, por data e hora.
- Selecionar uma versão mostra o texto dela e as diferenças em relação à atual.
- "Restaurar esta versão" grava o conteúdo antigo como uma nova versão. Nada é apagado.
- A retenção depende da configuração do servidor. O painel diz: "As versões seguem as regras de retenção do seu Nextcloud."

## Lixeira

- Excluir uma nota a leva para a lixeira (pasta `.lixeira/`, `04-armazenamento-e-seguranca.md`). Dá para restaurar.
- Itens com mais de 30 dias na lixeira são apagados do Nextcloud automaticamente (prazo configurável: 7, 30, 90 dias ou nunca). A limpeza roda ao abrir o app. O Nextcloud ainda mantém o arquivo na lixeira dele, conforme a configuração do servidor.
- "Esvaziar lixeira" pede confirmação com a quantidade de itens.

## Pasta e conta

- Escolher a pasta das notas no Nextcloud: vazia, com notas de outro computador ou uma pasta do Obsidian.
- Sair da conta: apaga a senha de aplicativo do gerenciador de credenciais, a revoga no Nextcloud e pergunta se apaga a cópia local deste computador.
- Primeira execução em cada computador pergunta se ele é pessoal ou de trabalho e ajusta o padrão de "Lembrar o login" (D25).

## Importar e exportar

- **Trazer uma pasta Markdown** (pasta do Obsidian ou export "MD - Markdown + Front Matter" do Joplin): a pasta do Obsidian já está no formato do DoNote e pode ser a própria pasta das notas, ou ser copiada para ela; imagens em outras pastas são copiadas para `anexos/` com os links ajustados. Antes de copiar, o app mostra o resumo ("312 notas, 48 anexos, 14 cadernos") e os arquivos que não entendeu. O original não muda.
- **Exportar** uma nota em PDF, pela API de PDF do próprio WebView (WebView2 `PrintToPdf`; WKWebView `createPDF`) (D48). A pasta inteira não precisa de exportação: já é Markdown comum.
- **Imprimir** (⌘P / Ctrl+P) pelo diálogo de impressão do sistema (D26).

## Configurações da v1

Telas Config-27 a Config-31 e `11-telas.md`.

- **Conta:** servidor, usuário, pasta das notas (trocar), tipo de computador, lembrar o login neste computador, sair da conta.
- **Aparência:** tema (sistema, claro, escuro); tamanho do texto das notas (16, 18 ou 20 px); largura da coluna do editor (600, 720 ou 880 px); animações (seguir o sistema ou reduzidas, `13-movimento.md`, seção 7).
- **Editor:** mostrar sempre o Markdown (desliga a prévia ao vivo); verificação ortográfica; idioma da verificação; lista de atalhos.
- **Geral:** abrir ao ligar o computador; continuar na barra de menus ou na bandeja ao fechar a janela; prazo da lixeira; importar; exportar; versão, diagnóstico e licenças.
