# DoNote

App de notas em Markdown para uso pessoal, no macOS e no Windows. Funciona como o Joplin (cadernos, tags, busca, tarefas com lembrete, anexos, histórico), com interface mais moderna e o editor do Obsidian. As notas são arquivos Markdown comuns numa pasta do Nextcloud do usuário, acessada por WebDAV, com uma cópia local em cada computador para abrir na hora e funcionar sem internet. Sem criptografia de ponta a ponta (D65): a pasta abre também no Obsidian e no navegador do Nextcloud. O usuário usa o app no Mac pessoal e no notebook do trabalho.

O dono do produto é o único usuário e não é programador (dados pessoais e preferências dele ficam em `CLAUDE.local.md`, fora do repositório). Quando precisar de uma decisão dele, explique as opções em linguagem simples, diga o que cada uma muda na prática e recomende uma.

## Leia antes de qualquer tarefa

| Arquivo | Quando ler |
|---|---|
| `docs/01-principios.md` | Sempre, na primeira sessão |
| `docs/02-funcionalidades.md` | Ao implementar qualquer funcionalidade |
| `docs/03-arquitetura.md` | Ao mexer no núcleo Rust, no IPC ou no frontend |
| `docs/04-armazenamento-e-seguranca.md` | Ao mexer no formato da pasta das notas, na cópia local, rede, logs, área de transferência, janela ou notificações |
| `docs/05-nextcloud-webdav.md` | Ao mexer em login, WebDAV, versões, erros de rede |
| `docs/06-ui.md` | Ao criar ou alterar telas e componentes |
| `docs/07-ux.md` | Ao criar fluxos, textos da interface, atalhos, estados e erros |
| `docs/08-decisoes.md` | Antes de propor algo que contrarie uma decisão |
| `docs/09-plano.md` | Sempre: o que construir agora, em que ordem, como pedir aprovação e quando está pronto |
| `docs/11-telas.md` | Antes de criar ou alterar qualquer tela; junto com `docs/telas/png/` e `docs/telas/html/` |
| `docs/12-pesquisa.md` | Para entender o porquê de uma regra de UI ou UX |
| `docs/13-movimento.md` | Antes de criar ou alterar qualquer animação ou transição; junto com `docs/telas/movimento/` |
| `docs/14-versoes.md` | Ao fechar qualquer entrega ou correção: número da versão, commits, changelog, publicação |
| `docs/backlog.md` | Para registrar ideias e defeitos fora do escopo da entrega atual |

Telas de referência: `docs/telas/png/` (imagens) e `docs/telas/html/` (medidas exatas, abrem no navegador). Movimento: `docs/telas/movimento/prototipo.html` (abre no navegador, com câmera lenta) e `docs/telas/movimento/motion.css` (vai para `src/styles/motion.css` sem mudar valores). Versão publicada do protótipo: https://claude.ai/artifact/UsjkCSQKRDyUz7FUVQzBSh. Canvas original das telas: https://claude.ai/artifact/S3sxP9UMheBhoePaDzbYkq.

Diretrizes na versão 3.2 (histórico em `docs/14-versoes.md`, seção 10). Se a versão mudou desde a sua última sessão, leia o histórico antes de continuar.

## Quando documentos divergem

Vale o primeiro desta lista (D53):

1. Decisões "decidido pelo dono" em `docs/08-decisoes.md`.
2. Regras desta página e regras Z de `docs/04-armazenamento-e-seguranca.md`. Segurança vence aparência.
3. Texto de `docs/02` a `docs/07` e `docs/13`.
4. Catálogo `docs/11-telas.md` e imagens de `docs/telas/png/` (medidas em `docs/telas/html/`).
5. Protótipo de movimento (`docs/telas/movimento/`), que vale só para movimento.

Ao encontrar uma divergência, siga a fonte de cima, registre em `docs/08-decisoes.md` e avise o dono no fim da história.

## Regras que não podem ser quebradas

1. **O texto das notas só fica na cópia local e no Nextcloud.** Nenhuma outra camada do app grava conteúdo de nota (texto, título, tag, nome de caderno, anexo, trecho de busca) em arquivo, cache ou temporário, exceto o que o usuário exporta de propósito (regra Z1). As regras Z de `docs/04-armazenamento-e-seguranca.md` são obrigatórias. Se uma biblioteca ou API do sistema exigir arquivo temporário com conteúdo de nota fora da cópia local, pare e pergunte antes de seguir.
2. Toda comunicação de rede sai do núcleo em Rust, e só para o Nextcloud configurado: sem telemetria, sem verificação de versão nova, sem fontes ou serviços externos (D50). A webview nunca chama o Nextcloud e nunca usa `localStorage`, `sessionStorage`, IndexedDB, Cache API, cookies ou service worker.
3. A pasta das notas segue o formato de `docs/04-armazenamento-e-seguranca.md` (D69), legível pelo Obsidian. O DoNote nunca apaga nem altera arquivos que não reconhece.
4. Logs nunca contêm conteúdo de nota, título, tag, nome de caderno nem senha de aplicativo. Em release, logs ficam só na memória.
5. Nenhuma alteração do usuário pode ser descartada em silêncio. O estado de salvamento fica sempre visível. Toda alteração vai primeiro para a cópia local (D66) e sobe ao Nextcloud assim que houver conexão; conflito vira cópia, nunca sobrescreve (D14).
6. O título da janela é sempre "DoNote". Nunca o título da nota.
7. **Não invente interface.** Toda tela, estado, texto, componente e animação está em `docs/06-ui.md`, `docs/07-ux.md`, `docs/11-telas.md` e `docs/13-movimento.md`. Se faltar algo, pare e pergunte ao dono antes de criar. Elemento sem linha no catálogo de movimento fica sem animação.
8. O teste do canário (`docs/04`, seção "Teste do canário") precisa passar no macOS e no Windows antes de qualquer release e em todo PR que mexa em armazenamento, webview, rede ou anexos. Ele prova que o texto das notas não aparece fora da cópia local.

## Stack

- Tauri 2 (núcleo em Rust) com React, TypeScript e Vite no frontend.
- Editor: CodeMirror 6 com prévia ao vivo (a sintaxe Markdown só aparece na linha em edição, como no Obsidian).
- WebDAV: `reqwest` com `rustls`, confiando nas autoridades do sistema (D67), XML com `quick-xml`.
- Credenciais: crate `keyring` (Keychain no macOS, Gerenciador de Credenciais no Windows).
- Segredos na memória: `secrecy` e `zeroize`.
- Busca: índice em memória (`tantivy` com diretório em RAM, ou equivalente), montado a partir da cópia local, sem acento e sem diferença de maiúsculas.
- Frontend: Zustand (estado), Radix Primitives (diálogos, menus), `cmdk` (paleta de comandos), Lucide (ícones), TanStack Virtual (listas longas).
- Tipos do IPC gerados a partir do Rust com `tauri-specta`.

No esqueleto do app (v0.1), use as versões estáveis mais recentes e registre-as em `docs/14-versoes.md`, seção 9.

## Estrutura do repositório

```
donote/
  CLAUDE.md
  CHANGELOG.md      # notas de cada versão, para o dono (docs/14-versoes.md)
  docs/
  src-tauri/
    src/
      main.rs
      commands/     # superfície do IPC exposta à webview
      auth/         # Login Flow v2, gerenciador de credenciais do sistema
      webdav/       # cliente WebDAV do Nextcloud
      notes/        # formato da pasta (front matter, nomes de arquivo), migrações
      store/        # cópia local das notas, cadernos e anexos
      sync/         # envio e recebimento, ETags, conflitos, verificação periódica
      search/       # índice em memória
      reminders/    # agenda de lembretes, notificações
      settings/     # configurações locais (só as chaves permitidas, Z1)
      security/     # área de transferência, proteções do WebView
  src/
    app/  components/  editor/  features/
    i18n/pt-BR.json # todos os textos da interface
    styles/tokens.css
  tests/
    canary/         # teste do canário (texto só na cópia local)
    nextcloud/      # docker compose de um Nextcloud para testes
    fixtures/       # pastas de notas de exemplo (inclusive do Obsidian), para testar formato e migrações
```

## Convenções

- Código, nomes de arquivo e identificadores em inglês. Textos da interface em português do Brasil, todos em `src/i18n/pt-BR.json`. Documentação em português.
- Rust: `cargo fmt` e `cargo clippy -- -D warnings`. TypeScript em modo estrito, ESLint e Prettier.
- No núcleo Rust, escreva o teste antes do código (formato da pasta, cópia local, sincronização, conflitos). Testes de integração rodam contra um Nextcloud real em Docker.
- Commits pequenos, no padrão de `docs/14-versoes.md`, seção 3: tipo em inglês, descrição em português no presente, código da história no corpo (`feat(sync): adiciona envio das alterações pendentes`).
- Fontes empacotadas no app. Nada carregado da internet em tempo de execução.

## Como trabalhar

- Siga `docs/09-plano.md`, uma entrega por vez e na ordem. Antes de começar uma entrega, mande ao dono o plano no formato da seção 3 do plano e espere o "pode seguir". No fim, faça o ciclo de atualização de `docs/14-versoes.md` e a demonstração.
- Defeito que perca alteração, grave texto de nota fora da cópia local ou exponha a senha de aplicativo é P0: pare o que estiver fazendo e corrija (`docs/14-versoes.md`, seção 8).
- Decisões com status "decidido pelo dono" em `docs/08-decisoes.md` só mudam com autorização dele. As marcadas "proposta" podem ser revistas: explique o motivo e peça confirmação.
- Toda decisão nova que afete o formato da pasta das notas, segurança ou experiência de uso entra em `docs/08-decisoes.md`. Toda mudança nas diretrizes entra no histórico de `docs/14-versoes.md`, seção 10.
- Mudança no formato da pasta das notas segue `docs/14-versoes.md`, seção 4: migração com teste e confirmação do dono (D49).
- Quando algo marcado "[verificar]" nos documentos for confirmado ou desmentido, atualize o documento.

## Comandos

Funcionando desde a 0.1-01:

- `pnpm install`: instala as dependências do frontend
- `pnpm tauri dev`: roda o app em desenvolvimento
- `pnpm test`: testes do frontend (Vitest)
- `pnpm typecheck`, `pnpm lint`, `pnpm format:check`: tipos, ESLint (inclui a regra Z2) e Prettier
- `cargo test --manifest-path src-tauri/Cargo.toml`: testes do núcleo
- `cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings`
- `pnpm release:version <x.y.z>`: muda a versão nos três arquivos de uma vez
- Instaladores: só pelo GitHub Actions (workflow "Build": `gh workflow run build.yml`)

- `pnpm build:canary` e depois `pnpm test:canary` (e `pnpm test:canary --control`): teste do canário. A varredura local de um computador com muitos dados pode levar vários minutos e pesar na memória; o lugar de referência é o workflow "Canary" no CI

- Com `DONOTE_TEST_PASSWORD` definida (o CI inventa uma a cada execução), `docker compose -f tests/nextcloud/compose.yml up -d --wait` e depois `bash tests/nextcloud/check.sh`: sobe o Nextcloud de teste (35.0.4) e confere versão e WebDAV; roda só no CI, job "nextcloud" (D55)

No Windows, o terminal desta sessão pode não enxergar ferramentas recém-instaladas: recarregue o PATH com `$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')`.
