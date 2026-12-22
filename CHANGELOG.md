# Changelog

Todas as mudanças do DoNote, escritas para o dono. Modelo Keep a Changelog; versões no padrão de `docs/14-versoes.md`.

## [Não publicado]

### Novidades
- Esqueleto do app: a janela "DoNote" abre no Windows e no Mac.
- Tela provisória para entrar no seu Nextcloud: a página de login do Nextcloud abre numa janela anônima do próprio app; "Sair da conta" cancela o acesso do DoNote no servidor. Se "Lembrar o login" estiver desligado, sair do app também cancela.

### Segurança
- O navegador interno abre em modo anônimo e não pode falar com a internet: só com o próprio app.
- Menu do botão direito do navegador, imprimir, salvar página, recarregar e ferramentas de desenvolvedor ficam desligados.
- O navegador interno não guarda dados de formulários nem senhas.
- Teste do canário: a cada mudança no código, um texto único é mostrado e editado no app, e o disco do Windows e do Mac é varrido para provar que ele não foi gravado em lugar nenhum.
- No Windows, se a página do app travar, o navegador interno não consegue mais gravar a cópia da memória (que levava o texto da nota). O teste derruba a página de propósito para provar isso.
- O DoNote fica fora do Relatório de Erros do Windows.
- O DoNote aparece normalmente em capturas, gravações e compartilhamentos de tela, como o Obsidian e o Joplin (decisão D64).
- Numa rede que inspeciona HTTPS (comum em empresas), o DoNote recusa a conexão antes de mandar qualquer coisa, inclusive a senha de aplicativo, e diz que a rede é insegura. Sem internet, ele diz que está sem conexão. Os dois casos são testados a cada mudança no código, no Windows e no Linux. Isso vai mudar: pela decisão D65 a D67, o DoNote passará a funcionar nessas redes, como o Joplin.
- Copiar e recortar no app não deixam o texto no histórico da área de transferência nem na nuvem da Microsoft; no Mac, os programas de histórico são avisados para ignorar a cópia. Se a cópia falhar, o recorte não apaga o texto.

### Mudanças
- Sem criptografia de ponta a ponta (decisão D65): as notas serão arquivos Markdown comuns numa pasta do seu Nextcloud, que também abre no Obsidian, com uma cópia em cada computador para funcionar sem internet (D66). Não haverá senha do cofre, chave de recuperação nem trancamento.

### Para o dono
- Atualize os dois computadores antes de abrir o app: não.
- Teste: ainda nada a testar; a demonstração vem no fim da v0.1.
