# Princípios do DoNote

## Para que serve

O dono trabalha em dois computadores: um Mac pessoal e um notebook Windows fornecido pelo empregador. Ele quer as mesmas notas pessoais nos dois, sem que nenhuma fique legível no computador do trabalho. O DoNote resolve isso guardando as notas numa pasta do Nextcloud dele, criptografadas, e decifrando-as só na memória enquanto o app está aberto. No disco do computador, o app pode guardar arquivos do cofre, mas sempre criptografados, nunca em texto legível.

O modelo de uso vem do Joplin: cadernos aninhados, notas em Markdown, tags, busca, tarefas com prazo e lembrete, anexos e histórico. A interface deve ser mais moderna e mais fácil que a do Joplin. O Obsidian é a referência para o editor (prévia ao vivo) e para a navegação por teclado.

## Princípios

1. **As notas pertencem ao usuário, num formato aberto.** Cada nota é um arquivo Markdown com metadados em YAML, criptografado no padrão aberto age. Com a chave de recuperação e a ferramenta `age` de linha de comando, qualquer nota pode ser lida em qualquer computador, sem o DoNote. O Obsidian chama isso de "file over app"; aqui vale o mesmo, com uma camada de criptografia.
2. **Nada legível no computador; o Nextcloud é a fonte da verdade.** Nota decifrada existe só na memória. O app pode gravar no disco arquivos do cofre criptografados com age, exatamente como iriam para o servidor: na v1, as alterações que ainda não foram enviadas (D28); no futuro, se o usuário ligar, uma cópia criptografada completa para abrir as notas sem acesso ao servidor (D29). Fora isso, só ficam no computador as configurações (endereço do servidor, preferências de tela) e, se o usuário quiser, a senha de aplicativo do Nextcloud no cofre de credenciais do sistema. A versão que vale é sempre a do Nextcloud; o que está no disco é fila ou espelho dela.
3. **Privacidade sem precisar configurar.** Criptografia, trancamento automático, notificações sem conteúdo e proteção contra captura de tela vêm ligados. O usuário não precisa saber que existem para estar protegido.
4. **Nada se perde sem aviso.** Salvar é automático. O estado do salvamento aparece o tempo todo na barra de status. Se uma alteração não chegou ao Nextcloud, o app diz quantas são e a guarda criptografada neste computador (D28) até conseguir enviar; por isso fechar o app nunca perde texto. A única forma de perder alterações guardadas é sair da conta, e o diálogo diz quantas antes.
5. **Teclado primeiro, mouse também.** Toda ação tem atalho e aparece na paleta de comandos (⌘K no macOS, Ctrl+K no Windows). Nenhuma ação depende só do teclado.
6. **Resposta imediata.** Abrir uma nota, trocar de caderno e buscar acontecem sobre dados já na memória e precisam parecer instantâneos (metas em `03-arquitetura.md`). A rede nunca trava a digitação.
7. **Uma boa opção padrão vale mais que três preferências.** Configurações existem para o que muda de pessoa para pessoa ou de computador para computador (por exemplo, lembrar o login no Mac e não no notebook do trabalho).
8. **Mesmo comportamento no macOS e no Windows,** com as convenções de cada sistema: ⌘ ou Ctrl, posição dos botões da janela, menus, bandeja ou barra de menus.
9. **Honestidade sobre limites.** O app não promete proteger contra o que não controla: software de monitoramento rodando enquanto o app está aberto, memória virtual do sistema, cópias que o próprio usuário exporta. A ajuda do app diz isso em linguagem simples.

## Metas da v1

- Uso diário nos dois computadores, com as mesmas notas, e nenhum conteúdo de nota legível no disco de nenhum deles.
- As funções do Joplin listadas em `02-funcionalidades.md`.
- Migração das notas que o dono já tem (exportação em Markdown do Obsidian ou do Joplin) para o cofre.

Como cada meta é medida, e em que ordem o app é construído: `09-plano.md`.

## Fora da v1

- Celular e tablet. Como as notas são criptografadas, o app do Nextcloud e o Obsidian não as leem.
- Abrir as notas sem acesso ao servidor. A cópia criptografada completa do cofre tem plano pronto (D29, `10-futuro-copia-offline.md`).
- Compartilhar notas ou editar a mesma nota com outra pessoa.
- Plugins, web clipper, OCR, fórmulas matemáticas (KaTeX), diagramas Mermaid.
- Várias contas ou vários cofres abertos ao mesmo tempo.
- Outros serviços de armazenamento além do Nextcloud.

## O que faria o DoNote fracassar mesmo funcionando

- Um trecho de nota legível encontrado no disco do notebook do trabalho, em qualquer momento.
- Texto digitado perdido sem que o usuário tenha sido avisado.
- Notas que só o DoNote consegue ler.
- Lista de notas levando mais de 10 segundos para aparecer depois do desbloqueio, com 1.000 notas, a ponto de o dono voltar para outro app.
- Pedir ao usuário, no uso diário, decisões técnicas (resolver conflito em código, escolher algoritmo, entender mensagens de HTTP).

## Referências

- **Joplin:** modelo de dados (cadernos, notas, notas-tarefa com alarme, anexos, histórico, lixeira), criptografia de ponta a ponta, sincronização por WebDAV. O DoNote copia o funcionamento, não o formato de arquivos.
- **Obsidian:** editor com prévia ao vivo, paleta de comandos, ir para nota pelo título, links entre notas com `[[`.
- **Bear e Things:** tipografia de leitura e hierarquia visual leve.
- **Cryptomator e age:** arquivos criptografados na nuvem com nomes ocultos e recuperação por ferramenta aberta.
