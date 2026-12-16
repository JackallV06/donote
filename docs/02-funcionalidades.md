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
| Criptografia de ponta a ponta | Sim, sempre ligada | Inclui nomes de arquivos e cadernos (D05) |
| Sincronização WebDAV com Nextcloud | É o único armazenamento | Sem cópia local legível; no disco, só a fila criptografada de alterações não enviadas (D02, D28) |
| Resolução de conflitos | Sim | Nunca sobrescreve; cria cópia de conflito (D14) |
| Links entre notas | Sim | Digitar `[[` abre a busca de notas |
| Importar | Pasta Markdown | Cobre o Obsidian e o export "MD + Front Matter" do Joplin; JEX fica para depois |
| Exportar | Pasta .md com anexos; nota em .md ou PDF | Sempre com aviso de que grava no computador |
| Tema claro e escuro | Sim | Segue o sistema por padrão |
| KaTeX, Mermaid | Não | Depois da v1 |
| Web clipper, plugins | Não | |
| Celular | Não | |
| Notas compartilhadas | Não | |
| Uso offline | Parcial | Com o cofre já aberto, a edição continua sem rede e as alterações esperam na fila criptografada (D28). Abrir o cofre sem o servidor fica para a cópia completa (D29) |

## Cadernos

- Árvore com profundidade livre. A interface recua cada nível em 16 px e corta nomes longos com reticências.
- Criar, renomear, mover (arrastando ou por "Mover para…") e excluir.
- Excluir caderno com notas: o diálogo diz quantas notas e subcadernos vão para a lixeira e pede confirmação.
- Ordem alfabética por padrão; o usuário pode reordenar arrastando (campo `order`).
- O cofre nasce com um caderno "Notas". Nenhuma nota fica sem caderno: nota criada fora de um caderno vai para "Notas".
- A contagem ao lado do nome ignora notas na lixeira.

## Notas

- Título num campo próprio, acima do corpo, como no Joplin. Nota sem título aparece como "Sem título" na lista.
- Salvamento automático: o núcleo guarda a alteração na memória na hora e envia ao Nextcloud 1 segundo depois que o usuário para de digitar, e também ao trocar de nota, trancar ou fechar.
- Ordenação da lista: alteração mais recente (padrão), data de criação ou título.
- Duplicar, mover para outro caderno, copiar link interno.
- Markdown: CommonMark com extensões GFM (tabelas, listas de tarefas, tachado, links automáticos), blocos de código com destaque de sintaxe e citações.
- Links entre notas: ao digitar `[[`, abre uma busca de notas; a escolha insere `[Título](note:<id>)`. Clicar no link abre a nota. Se a nota de destino for renomeada, o link continua funcionando (aponta para o id).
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
- Depois do desbloqueio, o índice de texto completo é montado em segundo plano. Enquanto isso, a busca já funciona por título e mostra "Indexando 340 de 1.000 notas".

## Tarefas e lembretes

- Qualquer nota vira tarefa (⌘⇧T / Ctrl+Shift+T) e pode voltar a ser nota.
- Campos: concluída (com data), prazo (data, hora opcional) e lembrete (data e hora). O lembrete pode ser no prazo ou antes dele: 15 min, 1 h, 1 dia ou horário escolhido.
- Vista "Tarefas" na barra lateral, agrupada em: Vencidas, Hoje, Próximos 7 dias, Sem prazo, Concluídas (recolhido).
- A notificação do sistema diz só "Lembrete do DoNote". Clicar nela abre o app na tarefa; se o cofre estiver trancado, pede a senha antes. Uma opção, desligada por padrão, mostra o título na notificação, com o aviso de que o sistema guarda o histórico de notificações em disco.
- Lembretes só disparam com o app em execução. Fechar a janela mantém o app na bandeja (Windows) ou na barra de menus (macOS). Existe a opção "Abrir o DoNote ao ligar o computador".
- Com o cofre trancado, os lembretes continuam valendo: o núcleo mantém na memória só o horário e o id de cada lembrete. Depois de reiniciar o app, os lembretes voltam a valer quando o cofre é desbloqueado.
- Lembretes que passaram com o app fechado aparecem ao desbloquear: "2 lembretes passaram enquanto o DoNote estava fechado", com a lista.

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

- Excluir uma nota a leva para a lixeira (campo `deleted` nos metadados). Dá para restaurar.
- Itens com mais de 30 dias na lixeira são apagados do Nextcloud automaticamente (prazo configurável: 7, 30, 90 dias ou nunca). A limpeza roda logo depois de cada desbloqueio. O Nextcloud ainda mantém o arquivo na lixeira dele, conforme a configuração do servidor.
- "Esvaziar lixeira" pede confirmação com a quantidade de itens.

## Cofre e conta

- Criar cofre, desbloquear, trancar (⌘L / Ctrl+L) e trancamento automático: após o tempo sem uso (15 minutos no computador pessoal, 5 no do trabalho, D25), ao bloquear a tela do sistema e ao suspender o computador.
- Trocar a senha do cofre, informando a senha atual ou a chave de recuperação.
- Ver a chave de recuperação de novo, depois de digitar a senha do cofre.
- Sair da conta: apaga a senha de aplicativo do cofre de credenciais e a revoga no Nextcloud.
- Primeira execução em cada computador pergunta se ele é pessoal ou de trabalho e ajusta os padrões (D25).

## Importar e exportar

- **Importar pasta Markdown** (cofre do Obsidian ou export "MD - Markdown + Front Matter" do Joplin): subpastas viram cadernos; tags e datas do front matter são aproveitadas quando reconhecidas; imagens referenciadas viram anexos; links `[[...]]` são convertidos quando a nota de destino existe. Antes de importar, o app mostra o resumo ("312 notas, 48 anexos, 14 cadernos") e os arquivos que não entendeu. A importação só lê do disco.
- **Exportar** tudo como pasta .md com anexos, ou uma nota em .md ou PDF. Sempre com o aviso de que grava no computador. O PDF é gerado pela API de PDF do próprio WebView (WebView2 `PrintToPdf`, gravando direto no caminho escolhido; WKWebView `createPDF`, que devolve os bytes na memória), nunca pela fila de impressão do sistema (D48). [verificar na v0.6 que nenhuma cópia temporária é criada]
- **Imprimir** fica desligado na v1, porque o sistema grava a fila de impressão em disco. O usuário pode exportar em PDF com o aviso.

## Configurações da v1

Telas Config-27 a Config-31 e `11-telas.md`.

- **Conta:** servidor, usuário, pasta do cofre (trocar), tipo de computador, lembrar o login neste computador, sair da conta.
- **Segurança:** trancar após 5, 15, 30 ou 60 minutos sem uso; trancar ao bloquear a tela (ligado); trancar agora; trocar senha do cofre; ver chave de recuperação; esconder em capturas e compartilhamentos de tela (ligado); limpar a área de transferência ao trancar (ligado); mostrar o título nos lembretes (desligado); estado da rede (sem opção de liberar).
- **Aparência:** tema (sistema, claro, escuro); tamanho do texto das notas (16, 18 ou 20 px); largura da coluna do editor (600, 720 ou 880 px); animações (seguir o sistema ou reduzidas, `13-movimento.md`, seção 7).
- **Editor:** mostrar sempre o Markdown (desliga a prévia ao vivo); verificação ortográfica; idioma da verificação; lista de atalhos.
- **Geral:** abrir ao ligar o computador; continuar na barra de menus ou na bandeja ao fechar a janela; prazo da lixeira; importar; exportar; versão, diagnóstico e licenças.
