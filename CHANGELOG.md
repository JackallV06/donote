# Changelog

Todas as mudanças do DoNote, escritas para o dono. Modelo Keep a Changelog; versões no padrão de `docs/14-versoes.md`.

## [Não publicado]

### Novidades
- Tela principal, no lugar da tela provisória: cadernos à esquerda, lista de notas com o começo do texto e a data, e a nota aberta com a formatação. Segue o tema claro ou escuro do sistema.
- Em janela estreita, a lista vira uma camada que abre pelo botão "Mostrar lista". ⌘\ (Ctrl+\) esconde a barra lateral, e ⌘⇧\ (Ctrl+Shift+\) deixa só a nota.
- Cadernos: criar ("+" ou Ctrl+Alt+N; ⌘⌥N no Mac), renomear (F2), mover ("Mover para…" ou arrastando), mudar a ordem e excluir. Excluir leva as notas para a lixeira e diz quantas são.
- As mudanças nos cadernos valem na hora, mesmo sem internet, e sobem ao Nextcloud quando a conexão volta. A barra de status mostra quantas faltam enviar.
- A nota aberta mostra todos os elementos do Markdown: links, texto tachado, código com o botão "Copiar", tabelas, citações, divisores e listas com recuo. Clicar num link entre notas (`[[Título]]`) abre a nota.
- As notas podem ser abertas enquanto as outras ainda estão baixando.

### Segurança
- A pasta das notas passa a dizer em que formato está, num arquivo pequeno e oculto (`.donote.json`). Se uma versão mais nova do DoNote mudar a pasta, a versão antiga avisa e não mexe nela (D76).

## [0.2.0] - 2026-12-31

### Novidades
- Primeiro uso: boas-vindas, tipo de computador, endereço do Nextcloud, login e escolha da pasta das notas, em 5 passos. O login abre numa janela do DoNote; "Abrir no navegador" usa o navegador do sistema, com aviso antes.
- Com "Lembrar o login", o app reabre já conectado.
- Cópia local das notas neste computador: o app abre na hora, mesmo sem internet, e baixa do Nextcloud só o que mudou, mostrando "Baixando N de M notas…".
- Tela provisória com os cadernos e as notas da pasta, só para leitura, até a tela principal da v0.3.
- Se o Nextcloud deixar de aceitar o acesso deste computador, a tela mostra o botão "Entrar de novo".
- Configurações (Ctrl+, no Windows, ⌘, no Mac, ou o botão na lista): conta, troca da pasta das notas, tipo de computador, "Lembrar o login" e "Sair da conta". Cada mudança vale na hora.
- Se a pasta das notas sumir do Nextcloud, o app oferece "Escolher outra pasta".

### Segurança
- As configurações deste computador ficam num arquivo que aceita só servidor, usuário, pasta das notas, tipo de computador e "Lembrar o login" (D71).
- O app avisa antes de usar uma pasta compartilhada com outras pessoas.
- "Sair da conta" cancela o acesso no Nextcloud e pode apagar também as notas guardadas neste computador (a caixa vem desmarcada). As notas do Nextcloud não mudam.
- Desligar "Lembrar o login" tira a senha de aplicativo do computador na hora.

### Correções
- No Mac, o app baixado leva uma assinatura local, para não aparecer como "danificado". Na primeira abertura, o Mac ainda bloqueia: Ajustes do Sistema, Privacidade e Segurança, "Abrir Mesmo Assim".
- Duas fontes do app não carregavam na versão instalada.

### Para o dono
- Atualize os dois computadores antes de abrir o app: não.
- Teste: demonstração no Mac aprovada em 31/12/2026. Esta versão só lê as notas; escrever chega na v0.3. Continue usando uma pasta de teste.

## [0.1.0] - 2026-12-23

### Novidades
- Esqueleto do app: a janela "DoNote" abre no Windows e no Mac.
- Tela provisória para entrar no seu Nextcloud: a página de login do Nextcloud abre numa janela anônima do próprio app; "Sair da conta" cancela o acesso do DoNote no servidor. Se "Lembrar o login" estiver desligado, sair do app também cancela.
- Prova do editor: títulos, ênfases, listas e tarefas com prévia ao vivo, como no Obsidian, sem que as linhas pulem quando a sintaxe aparece. Digitar numa nota de 50 mil caracteres continua fluido. O editor ainda não aparece no app: entra na v0.3.

### Segurança
- O navegador interno abre em modo anônimo e não pode falar com a internet: só com o próprio app.
- Menu do botão direito do navegador, imprimir, salvar página, recarregar e ferramentas de desenvolvedor ficam desligados.
- O navegador interno não guarda dados de formulários nem senhas.
- Teste do canário: a cada mudança no código, um texto único é mostrado e editado no app, e o disco do Windows e do Mac é varrido para provar que ele não foi gravado em lugar nenhum.
- No Windows, se a página do app travar, o navegador interno não consegue mais gravar a cópia da memória (que levava o texto da nota). O teste derruba a página de propósito para provar isso.
- O DoNote fica fora do Relatório de Erros do Windows.
- O DoNote aparece normalmente em capturas, gravações e compartilhamentos de tela, como o Obsidian e o Joplin (decisão D64).
- O DoNote confia nas mesmas autoridades de certificado que o seu sistema, como o navegador e o Joplin (decisão D67): funciona numa rede de empresa que inspeciona HTTPS. Em troca, o equipamento dessa rede pode ver o que passa por ela. Um certificado inválido no seu Nextcloud (vencido, por exemplo) é recusado; sem internet, ele diz que está sem conexão. Os casos são testados a cada mudança no código, no Windows e no Linux.
- Copiar e recortar no app não deixam o texto no histórico da área de transferência nem na nuvem da Microsoft; no Mac, os programas de histórico são avisados para ignorar a cópia. Se a cópia falhar, o recorte não apaga o texto.

### Mudanças
- A descrição do instalador deixou de dizer "notas criptografadas".
- O app pede pelo menos o macOS 15 (Sequoia) no Mac e o Windows 10 no Windows.
- Sem criptografia de ponta a ponta (decisão D65): as notas serão arquivos Markdown comuns numa pasta do seu Nextcloud, que também abre no Obsidian, com uma cópia em cada computador para funcionar sem internet (D66). Não haverá senha do cofre, chave de recuperação nem trancamento.

### Para o dono
- Atualize os dois computadores antes de abrir o app: não.
- Teste: nada a testar nesta versão. A demonstração da v0.1 foi dispensada; o teste no Mac fica para a demonstração da v0.2 (D70).
