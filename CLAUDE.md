# DoNote

App de notas em Markdown para uso pessoal, no macOS e no Windows. Funciona como o Joplin (cadernos, tags, busca, tarefas com lembrete, anexos, histórico), com interface mais moderna. As notas ficam numa pasta do Nextcloud do usuário, acessada por WebDAV e criptografada de ponta a ponta. No computador, nota legível existe só na memória; o disco pode guardar arquivos do cofre, mas sempre criptografados. O motivo: o usuário usa o app também no notebook do trabalho e não quer anotações pessoais legíveis nele.

O dono do produto é o único usuário e não é programador (dados pessoais e preferências dele ficam em `CLAUDE.local.md`, fora do repositório). Quando precisar de uma decisão dele, explique as opções em linguagem simples, diga o que cada uma muda na prática e recomende uma.

## Leia antes de qualquer tarefa

| Arquivo | Quando ler |
|---|---|
| `docs/01-principios.md` | Sempre, na primeira sessão |
| `docs/02-funcionalidades.md` | Ao implementar qualquer funcionalidade |
| `docs/03-arquitetura.md` | Ao mexer no núcleo Rust, no IPC ou no frontend |
| `docs/04-cofre-e-seguranca.md` | Ao mexer em criptografia, armazenamento, rede, logs, área de transferência, janela ou notificações |
| `docs/05-nextcloud-webdav.md` | Ao mexer em login, WebDAV, versões, erros de rede |
| `docs/06-ui.md` | Ao criar ou alterar telas e componentes |
| `docs/07-ux.md` | Ao criar fluxos, textos da interface, atalhos, estados e erros |
| `docs/08-decisoes.md` | Antes de propor algo que contrarie uma decisão |
| `docs/09-plano.md` | Sempre: o que construir agora, em que ordem, como pedir aprovação e quando está pronto |
| `docs/10-futuro-copia-offline.md` | Só quando o dono pedir a cópia offline (fora da v1) |
| `docs/11-telas.md` | Antes de criar ou alterar qualquer tela; junto com `docs/telas/png/` e `docs/telas/html/` |
| `docs/12-pesquisa.md` | Para entender o porquê de uma regra de UI ou UX |
| `docs/13-movimento.md` | Antes de criar ou alterar qualquer animação ou transição; junto com `docs/telas/movimento/` |
| `docs/14-versoes.md` | Ao fechar qualquer entrega ou correção: número da versão, commits, changelog, publicação |
| `docs/backlog.md` | Para registrar ideias e defeitos fora do escopo da entrega atual |

Telas de referência: `docs/telas/png/` (imagens) e `docs/telas/html/` (medidas exatas, abrem no navegador). Movimento: `docs/telas/movimento/prototipo.html` (abre no navegador, com câmera lenta) e `docs/telas/movimento/motion.css` (vai para `src/styles/motion.css` sem mudar valores). Versão publicada do protótipo: https://claude.ai/artifact/UsjkCSQKRDyUz7FUVQzBSh. Canvas original das telas: https://claude.ai/artifact/S3sxP9UMheBhoePaDzbYkq.

Diretrizes na versão 1.6 (histórico em `docs/14-versoes.md`, seção 10). Se a versão mudou desde a sua última sessão, leia o histórico antes de continuar.

## Quando documentos divergem

Vale o primeiro desta lista (D53):

1. Decisões "decidido pelo dono" em `docs/08-decisoes.md`.
2. Regras desta página e regras Z1 a Z16 de `docs/04-cofre-e-seguranca.md`. Segurança vence aparência.
3. Texto de `docs/02` a `docs/07` e `docs/13`.
4. Catálogo `docs/11-telas.md` e imagens de `docs/telas/png/` (medidas em `docs/telas/html/`).
5. Protótipo de movimento (`docs/telas/movimento/`), que vale só para movimento.

Ao encontrar uma divergência, siga a fonte de cima, registre em `docs/08-decisoes.md` e avise o dono no fim da história.

## Regras que não podem ser quebradas

1. **Zero texto legível no disco.** Nenhum conteúdo de nota pode ser gravado em claro por nenhuma camada do app: texto, título, tag, nome de caderno, anexo, trecho de busca, rascunho. O disco só pode receber arquivos já cifrados com age, iguais aos do servidor: a fila de alterações pendentes (D28) e, no futuro, a cópia completa opcional (D29). As regras Z1 a Z16 de `docs/04-cofre-e-seguranca.md` são obrigatórias. Se uma biblioteca ou API do sistema exigir arquivo temporário, pare e pergunte antes de seguir.
2. Toda comunicação de rede sai do núcleo em Rust, e só para o Nextcloud configurado: sem telemetria, sem verificação de versão nova, sem fontes ou serviços externos (D50). A webview nunca chama o Nextcloud e nunca usa `localStorage`, `sessionStorage`, IndexedDB, Cache API, cookies ou service worker.
3. Tudo que vai para o Nextcloud vai criptografado no formato age, com nomes de arquivo aleatórios (UUID v4). Nada de nome derivado de título.
4. Logs nunca contêm conteúdo de nota, título, tag, nome de caderno, senha do cofre, senha de aplicativo nem chave. Em release, logs ficam só na memória.
5. Nenhuma alteração do usuário pode ser descartada em silêncio. O estado de salvamento fica sempre visível. Alteração que não chega ao Nextcloud vai para a fila criptografada em disco (D28) e é enviada depois.
6. O título da janela é sempre "DoNote". Nunca o título da nota.
7. **Não invente interface.** Toda tela, estado, texto, componente e animação está em `docs/06-ui.md`, `docs/07-ux.md`, `docs/11-telas.md` e `docs/13-movimento.md`. Se faltar algo, pare e pergunte ao dono antes de criar. Elemento sem linha no catálogo de movimento fica sem animação.
8. O teste do canário (`docs/04`, seção "Teste do canário") precisa passar no macOS e no Windows antes de qualquer release e em todo PR que mexa em armazenamento, webview, rede ou anexos.

## Stack

- Tauri 2 (núcleo em Rust) com React, TypeScript e Vite no frontend.
- Editor: CodeMirror 6 com prévia ao vivo (a sintaxe Markdown só aparece na linha em edição, como no Obsidian).
- Criptografia: crate `age` (formato age-encryption.org/v1). A crate ainda é pré-1.0: fixe a versão e mantenha os testes de interoperabilidade com a ferramenta `age` de linha de comando.
- WebDAV: `reqwest` com `rustls` e raízes públicas embutidas (ver D18), XML com `quick-xml`.
- Credenciais: crate `keyring` (Keychain no macOS, Gerenciador de Credenciais no Windows).
- Segredos na memória: `secrecy` e `zeroize`.
- Busca: índice só em memória (`tantivy` com diretório em RAM, ou equivalente que não toque o disco), sem acento e sem diferença de maiúsculas.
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
      auth/         # Login Flow v2, cofre de credenciais do sistema
      webdav/       # cliente WebDAV do Nextcloud
      vault/        # formato do cofre, criptografia, migrações
      store/        # notas, cadernos e anexos decifrados, só em memória
      sync/         # fila de envio, ETags, conflitos, verificação periódica
      search/       # índice em memória
      reminders/    # agenda de lembretes, notificações
      security/     # trancamento, proteção de tela, área de transferência
  src/
    app/  components/  editor/  features/
    i18n/pt-BR.json # todos os textos da interface
    styles/tokens.css
  tests/
    canary/         # teste do canário (zero disco)
    nextcloud/      # docker compose de um Nextcloud para testes
    fixtures/       # cofres de exemplo de cada format_version, para testar migrações
```

## Convenções

- Código, nomes de arquivo e identificadores em inglês. Textos da interface em português do Brasil, todos em `src/i18n/pt-BR.json`. Documentação em português.
- Rust: `cargo fmt` e `cargo clippy -- -D warnings`. TypeScript em modo estrito, ESLint e Prettier.
- No núcleo Rust, escreva o teste antes do código (formato do cofre, criptografia, fila de envio, conflitos). Testes de integração rodam contra um Nextcloud real em Docker.
- Commits pequenos, no padrão de `docs/14-versoes.md`, seção 3: tipo em inglês, descrição em português no presente, código da história no corpo (`feat(vault): adiciona desbloqueio do cofre`).
- Fontes empacotadas no app. Nada carregado da internet em tempo de execução.

## Como trabalhar

- Siga `docs/09-plano.md`, uma entrega por vez e na ordem. Antes de começar uma entrega, mande ao dono o plano no formato da seção 3 do plano e espere o "pode seguir". No fim, faça o ciclo de atualização de `docs/14-versoes.md` e a demonstração.
- Nenhuma versão vai para o notebook do trabalho antes do portão de segurança da v0.7 (D52).
- Defeito que deixe texto legível no disco, perca alteração ou exponha senha é P0: pare o que estiver fazendo e corrija (`docs/14-versoes.md`, seção 8).
- Decisões com status "decidido pelo dono" em `docs/08-decisoes.md` só mudam com autorização dele. As marcadas "proposta" podem ser revistas: explique o motivo e peça confirmação.
- Toda decisão nova que afete formato do cofre, segurança ou experiência de uso entra em `docs/08-decisoes.md`. Toda mudança nas diretrizes entra no histórico de `docs/14-versoes.md`, seção 10.
- Mudança no formato do cofre segue `docs/14-versoes.md`, seção 4: `format_version`, migração com teste e confirmação do dono.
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

- `docker compose -f tests/nextcloud/compose.yml up -d --wait` e depois `bash tests/nextcloud/check.sh`: sobe o Nextcloud de teste (35.0.4) e confere versão e WebDAV; roda só no CI, job "nextcloud" (D55)

No Windows, o terminal desta sessão pode não enxergar ferramentas recém-instaladas: recarregue o PATH com `$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')`.
