# Princípios do DoNote

## Para que serve

O dono trabalha em dois computadores: um Mac pessoal e um notebook Windows fornecido pelo empregador. Ele quer as mesmas notas nos dois, num app com a organização do Joplin, o editor do Obsidian e uma interface mais moderna e mais fácil que a dos dois. O DoNote guarda as notas como arquivos Markdown comuns numa pasta do Nextcloud dele, com uma cópia local em cada computador para abrir na hora e funcionar sem internet.

Até 22/12/2026, o projeto previa criptografia de ponta a ponta e nenhuma nota legível no computador. O dono tirou isso do escopo (D65): o Obsidian e o Joplin funcionam sem isso, e nunca foi um problema para ele.

O modelo de uso vem do Joplin: cadernos aninhados, notas em Markdown, tags, busca, tarefas com prazo e lembrete, anexos e histórico. O Obsidian é a referência para o editor (prévia ao vivo), para a navegação por teclado e para o formato da pasta.

## Princípios

1. **As notas pertencem ao usuário, num formato aberto.** Cada nota é um arquivo Markdown com o título como nome, numa pasta por caderno, com metadados em YAML. A mesma pasta abre no Obsidian, no app do Nextcloud e no navegador (D69). O Obsidian chama isso de "file over app".
2. **O Nextcloud é a referência entre os computadores; a cópia local é a referência enquanto se escreve.** Cada alteração vai primeiro para a cópia local do computador e sobe ao Nextcloud assim que houver conexão (D66). O que mudou no outro computador desce na próxima verificação. Sem internet, tudo continua funcionando.
3. **Nada se perde sem aviso.** Salvar é automático. O estado do salvamento aparece o tempo todo na barra de status, inclusive quantas alterações ainda não subiram. Conflito entre os dois computadores vira cópia, nunca sobrescreve (D14). Fechar o app nunca perde texto.
4. **Teclado primeiro, mouse também.** Toda ação tem atalho e aparece na paleta de comandos (⌘K no macOS, Ctrl+K no Windows). Nenhuma ação depende só do teclado.
5. **Resposta imediata.** Abrir uma nota, trocar de caderno e buscar acontecem sobre a cópia local e precisam parecer instantâneos (metas em `03-arquitetura.md`). A rede nunca trava a digitação.
6. **Uma boa opção padrão vale mais que três preferências.** Configurações existem para o que muda de pessoa para pessoa ou de computador para computador (por exemplo, lembrar o login no Mac e não no notebook do trabalho).
7. **Mesmo comportamento no macOS e no Windows,** com as convenções de cada sistema: ⌘ ou Ctrl, posição dos botões da janela, menus, bandeja ou barra de menus.
8. **Honestidade sobre limites.** As notas ficam legíveis no computador e no Nextcloud, e numa rede que inspeciona HTTPS o equipamento da rede pode vê-las em trânsito (D67). A ajuda do app diz isso em linguagem simples.

## Metas da v1

- Uso diário nos dois computadores, com as mesmas notas, sem perder texto.
- As funções do Joplin listadas em `02-funcionalidades.md`.
- As notas que o dono já tem no Obsidian dentro do DoNote, sem perda.

Como cada meta é medida, e em que ordem o app é construído: `09-plano.md`.

## Fora da v1

- App do DoNote para celular e tablet. As notas, porém, abrem no app do Nextcloud e em qualquer editor de Markdown.
- Criptografia de ponta a ponta (D65). O código da 0.1-08 ficou guardado no PR #4, caso o dono mude de ideia.
- Compartilhar notas ou editar a mesma nota com outra pessoa.
- Plugins, web clipper, OCR, fórmulas matemáticas (KaTeX), diagramas Mermaid.
- Várias contas ou várias pastas de notas abertas ao mesmo tempo.
- Outros serviços de armazenamento além do Nextcloud.

## O que faria o DoNote fracassar mesmo funcionando

- Texto digitado perdido sem que o usuário tenha sido avisado.
- Notas que só o DoNote consegue ler, ou uma pasta que o Obsidian deixa de abrir.
- Lista de notas levando mais de 3 segundos para aparecer ao abrir o app, com 1.000 notas.
- Pedir ao usuário, no uso diário, decisões técnicas (resolver conflito em código, entender mensagens de HTTP).

## Referências

- **Joplin:** modelo de dados (cadernos, notas, notas-tarefa com alarme, anexos, histórico, lixeira), sincronização por WebDAV com cópia local. O DoNote copia o funcionamento, não o formato de arquivos.
- **Obsidian:** editor com prévia ao vivo, paleta de comandos, ir para nota pelo título, links entre notas com `[[`, pasta de arquivos Markdown comuns.
- **Bear e Things:** tipografia de leitura e hierarquia visual leve.
