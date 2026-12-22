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
- Criptografia das notas pronta no núcleo, com chave pós-quântica: resiste aos computadores quânticos do futuro (decisão D08). Os arquivos abrem com a ferramenta `age` oficial, sem o DoNote. No seu Windows, a senha do cofre leva cerca de 1 segundo para ser conferida, o que torna lenta cada tentativa de adivinhá-la.
- Numa rede que inspeciona HTTPS (comum em empresas), o DoNote recusa a conexão antes de mandar qualquer coisa, inclusive a senha de aplicativo, e diz que a rede é insegura. Sem internet, ele diz que está sem conexão. Os dois casos são testados a cada mudança no código, no Windows e no Linux.
- Copiar e recortar no app não deixam o texto no histórico da área de transferência nem na nuvem da Microsoft; no Mac, os programas de histórico são avisados para ignorar a cópia. Se a cópia falhar, o recorte não apaga o texto.

### Para o dono
- Atualize os dois computadores antes de abrir o cofre: não (ainda não há cofre).
- Teste: ainda nada a testar; a demonstração vem no fim da v0.1.
