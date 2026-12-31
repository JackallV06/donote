# Versões e atualizações

Regras para numerar, registrar e publicar cada atualização do DoNote, do formato da pasta das notas e destas diretrizes. Vale para toda entrega de `09-plano.md` e para toda correção depois da v1.

## 1. O que tem versão

| Item | Onde fica | Formato | Quem muda |
|---|---|---|---|
| App | `package.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json` (sempre iguais) | SemVer `MAJOR.MINOR.PATCH` | Claude Code, no fim de cada entrega ou correção |
| Formato da pasta das notas | `format_version` em `.donote.json`, na raiz da pasta das notas (D76) | Inteiro (1, 2, 3…) | Só com migração testada e aprovação do dono (seção 4) |
| Cópia local | `"v"` no arquivo de estado da cópia local (ETags e pendências) | Inteiro | Quando o formato mudar; o app lê a versão anterior ou baixa a pasta de novo |
| Configurações locais | `"v"` em `settings.json`, na pasta de configurações do app (D71) | Inteiro | Quando uma chave mudar de nome ou de tipo; migração na abertura |
| Diretrizes (`CLAUDE.md` e `docs/`) | Seção 10 deste documento | `MAJOR.MINOR` | Quem alterar as diretrizes |
| Dependências | `Cargo.lock`, `pnpm-lock.yaml` e a tabela da seção 9 | Versões exatas | Claude Code, pela política da seção 9 |

## 2. Numeração do app

O DoNote segue o Versionamento Semântico 2.0.0.

**Antes da v1 (0.x).** Cada entrega de `09-plano.md` gera uma versão MINOR: a entrega "v0.3 Escrever" sai como `0.3.0`. Correções dentro da mesma entrega, depois de o dono já ter instalado, saem como PATCH (`0.3.1`). Em 0.x, uma MINOR pode mudar comportamento e até o formato do cofre, mas sempre com migração (seção 4).

**A partir da v1.**

| Parte | Quando sobe | Exemplos |
|---|---|---|
| MAJOR (`2.0.0`) | Mudança que obriga ação do dono ou quebra compatibilidade: novo `format_version` que versões antigas não leem, retirada de uma função, mudança no que fica gravado no disco | Trocar o formato das notas ou dos nomes de arquivo |
| MINOR (`1.1.0`) | Função nova ou mudança visível de comportamento, compatível com a pasta atual | Importar JEX; nova opção nas configurações |
| PATCH (`1.0.1`) | Correção que não muda comportamento documentado, inclusive correção de segurança | Texto errado; falha no envio das alterações pendentes; vazamento encontrado pelo canário |

**Pré-lançamentos.** `-rc.N` para versões candidatas que o dono testa antes da final (`1.0.0-rc.1`). Builds de desenvolvimento que só o Claude Code usa não recebem número público; o CI marca com o commit (`0.3.0+a1b2c3d`).

**Uma versão publicada nunca muda.** Se algo sair errado, publique a próxima PATCH; não substitua os instaladores de uma versão já distribuída.

## 3. Commits, ramos e etiquetas

- Commits no padrão Conventional Commits, com o tipo em inglês e a descrição em português, no presente: `feat(sync): adiciona envio das alterações pendentes`. Tipos: `feat`, `fix`, `security`, `perf`, `refactor`, `test`, `docs`, `chore`, `ci`. Escopo é o módulo (`vault`, `sync`, `editor`, `ui`…). Mudança incompatível leva `!` (`feat(vault)!: …`) e uma linha `BREAKING CHANGE:` no corpo.
- Cada commit de funcionalidade cita a história do plano no corpo: `História: 0.3-04`.
- `main` sempre compila, passa nos testes e no canário. Trabalho em ramos curtos: `0.3/04-salvamento-automatico`. Correção urgente: `hotfix/0.3.1-fila-duplicada`, saindo da etiqueta da versão afetada.
- Cada versão publicada ganha a etiqueta anotada `v0.3.0` no commit exato do build.

## 4. Formato da pasta das notas e compatibilidade

A pasta das notas é compartilhada pelos dois computadores (e pode ser aberta no Obsidian), que podem estar com versões diferentes do app. Por isso o formato muda devagar e sempre com aviso.

- O número fica em `.donote.json`, criado antes da primeira gravação (D76). Pasta sem o arquivo está no formato 1. Arquivo que o app não consegue ler conta como formato mais novo.
- Cada versão do app declara a faixa de `format_version` que lê (por exemplo, 1 a 2) e a que grava.
- Campo novo e opcional no front matter não muda `format_version`: versões antigas preservam campos desconhecidos (`04-armazenamento-e-seguranca.md`).
- `format_version` sobe só quando uma versão antiga, lendo a pasta nova, perderia dado ou interpretaria errado. Depois da v1, isso é MAJOR.
- Pasta com `format_version` maior que o suportado: o app para de baixar e de enviar, mostra a cópia local só para leitura e o texto de "Pasta de versão mais nova" (`07-ux.md`). Nunca grava nela.
- Migração: roda ao abrir o app e só com confirmação do dono (D49), num diálogo que avisa que versões antigas do DoNote deixam de salvar na pasta e pede para atualizar os dois computadores [texto a definir com o dono]. Com "Agora não", o app abre só para leitura. A migração grava arquivo por arquivo com `If-Match`, atualiza o `format_version` por último e pode ser retomada se cair no meio.
- Cada `format_version` já publicado tem uma pasta de exemplo em `tests/fixtures/pasta-v<N>/`. O teste de migração abre todos eles com a versão atual.
- Antes de publicar uma versão que migra a pasta, a nota da versão (seção 6) diz, na primeira linha, que os dois computadores precisam ser atualizados antes de abrir o app.

## 5. Ciclo de cada atualização

Toda versão, de uma entrega inteira ou de uma PATCH, passa por esta lista. A versão só sai com tudo marcado.

1. Histórias da entrega fechadas pela definição de pronto de `09-plano.md`.
2. Testes verdes: unidade (Rust e frontend), integração contra o Nextcloud de teste, ponta a ponta no Windows.
3. Teste do canário passando no macOS e no Windows, com os fluxos novos desta versão acrescentados ao roteiro.
4. `cargo audit` e `pnpm audit` sem falha alta ou crítica em aberto.
5. Se o formato da pasta das notas, da cópia local ou das configurações mudou: migração testada com todos os fixtures.
6. Número da versão atualizado com `pnpm release:version 0.3.0`, que altera os três arquivos da seção 1 de uma vez.
7. `CHANGELOG.md` atualizado (seção 6).
8. Diretrizes atualizadas: itens "[verificar]" resolvidos nesta entrega, decisões novas em `08-decisoes.md`, histórico na seção 10.
9. Roteiro manual de fumaça nos dois sistemas: primeiro uso numa pasta nova, criar e editar nota, cortar a rede e religar, fechar e reabrir sem rede, mais o roteiro de demonstração da entrega.
10. Build pelo GitHub Actions (nunca local), etiqueta `vX.Y.Z`, publicação no GitHub Releases com os instaladores e o arquivo `SHA256SUMS`.
11. Demonstração ao dono e aprovação dele (MINOR e MAJOR). PATCH de segurança sai antes da aprovação e é explicada depois.

## 6. Changelog e notas da versão

`CHANGELOG.md` na raiz do repositório, em português, no modelo Keep a Changelog. A versão mais nova fica no topo; uma seção "Não publicado" acumula o que entrou desde a última versão.

```markdown
## [0.3.0] - 2026-12-20

### Novidades
- Notas e cadernos: criar, editar com prévia ao vivo e organizar em cadernos.
- Salvamento automático no Nextcloud, com o estado sempre na barra de status.

### Mudanças
### Correções
### Segurança
- Alterações não enviadas ficam guardadas neste computador e sobem quando a conexão volta (D66).

### Para o dono
- Atualize os dois computadores antes de abrir o app: não.
- Teste: escreva uma nota, desligue o Wi-Fi, continue escrevendo e religue.
```

- Escreva para o dono, não para programadores: o que ele pode fazer agora, o que mudou no que ele já fazia, o que foi corrigido. Detalhes técnicos ficam nos commits.
- "Segurança" lista toda mudança no que vai para o disco, para a rede ou para a área de transferência, mesmo pequena.
- "Para o dono" sempre diz se é preciso atualizar os dois computadores e o que testar.
- A nota da versão no GitHub Releases é o trecho do `CHANGELOG.md` daquela versão.

## 7. Como o dono atualiza

Na v1 não há atualização automática nem verificação de versão nova (D50): o app não fala com nenhum servidor além do Nextcloud.

1. O Claude Code avisa que há versão nova e manda o link do GitHub Releases.
2. O dono baixa o instalador do sistema dele (Windows: `DoNote_0.3.0_x64-setup.exe`; macOS: `DoNote_0.3.0_universal.dmg`). Instalar por cima mantém as configurações e a fila.
3. Se a nota da versão pedir, atualiza os dois computadores antes de abrir o app.
4. Confere a versão em Configurações, Geral (`Config-31`) ou em "Sobre o DoNote".

**Voltar para a versão anterior** é possível reinstalando o instalador antigo, desde que a pasta não tenha sido migrada. Depois de uma migração, só o backup de versões do Nextcloud permite voltar.

**Versão retirada.** Se uma versão publicada tiver falha de perda de dados ou de vazamento para o disco: marcar a release no GitHub como retirada (título "[RETIRADA] 0.3.0"), publicar a PATCH, avisar o dono com o que fazer em linguagem simples e registrar o incidente no `CHANGELOG.md`, seção "Segurança".

## 8. Prioridade das correções

| Prioridade | O que é | O que acontece |
|---|---|---|
| P0 | Texto legível no disco, perda de alteração, conteúdo enviado sem criptografia, senha exposta | Para tudo. PATCH no mesmo dia, mesmo no meio de uma entrega |
| P1 | Impede o uso diário (não abre, não salva, trava) | PATCH antes de continuar a entrega |
| P2 | Atrapalha, mas há jeito de contornar | Entra na próxima versão |
| P3 | Visual ou texto | Entra quando a tela for mexida |

## 9. Dependências

- Versões exatas nos arquivos de trava, sempre versionados. Crates pré-1.0 que leem ou gravam dados (`quick-xml`) ficam fixadas na versão exata (`=0.x.y`).
- Atualização de rotina uma vez por entrega, num commit próprio (`chore(deps): …`), com todos os testes e o canário.
- Alerta de segurança alto ou crítico numa dependência: tratado como P1 (P0 se afetar criptografia, rede ou disco).
- Versão MAJOR de Tauri, React ou CodeMirror: entra só em versão MINOR ou MAJOR do DoNote, nunca em PATCH, e só depois de o canário passar nos dois sistemas.
- Requisitos mínimos de sistema e de servidor também ficam aqui e mudam só em versão MINOR ou MAJOR.

| Item | Versão | Registrado em |
|---|---|---|
| Tauri | 2.13.1 (CLI 2.13.1, `@tauri-apps/api` 2.13.0; WebView2 via `webview2-com` 0.39.1) | v0.1 (0.1-01) |
| Rust | 1.100.1 (edição 2024) | v0.1 (0.1-01) |
| Node.js / pnpm | 24 LTS / 12.29.0 | v0.1 (0.1-01) |
| TypeScript / Vite | 6.0 (a 7 ainda não é aceita pelo `typescript-eslint`) / 8.4.3 | v0.1 (0.1-01) |
| React | 19.3.1 | v0.1 (0.1-01) |
| `tauri-specta` / `specta` / `specta-typescript` | =2.0.0-rc.30 / =2.0.0-rc.29 / =0.0.16 (sem versão estável para o Tauri 2, D59) | v0.1 (0.1-03) |
| `reqwest` / `rustls` / `rustls-platform-verifier` | =0.13.5 / 0.23 com `aws-lc-rs` / =0.7.1 (autoridades do sistema, D67; substitui `webpki-roots`) | v0.1 (0.1-05, revisto em 22/12/2026) |
| `keyring` / `secrecy` / `zeroize` | =4.2.0 (modo `v1`) / =0.10.3 / =1.9.2 | v0.1 (0.1-05) |
| `quick-xml` / `percent-encoding` | =0.42.0 (pré-1.0, fixada) / 2.3 | v0.1 (0.1-06) |
| `windows` / `objc2-app-kit` | =0.62.2 / =0.3.2 (as mesmas do Tauri) | v0.1 (0.1-03) |
| CodeMirror | `@codemirror/view` 6.44 / `state` 6.7 / `language` 6.13 / `lang-markdown` 6.5 / `commands` 6.11 / `language-data` 6.5 | v0.1 (0.1-09) e v0.3 (0.3-03) |
| Lucide (`lucide-react`) / Radix (`@radix-ui/react-alert-dialog`) | 1.95 / 1.2 | v0.2 (0.2-02) |
| TanStack Virtual (`@tanstack/react-virtual`) / Zustand / `@radix-ui/react-dialog` / `@radix-ui/react-context-menu` | 3.15 / 5.1 / 1.3 / 2.5 | v0.3 (0.3-01 e 0.3-02) |
| `uuid` / `yaml-rust2` / `futures-util` | 1 (v4) / 0.13 / 0.3 | v0.2 (0.2-03 e 0.2-04) |
| `tantivy` | | v0.4 |
| Nextcloud mínimo | 35 (servidor do dono: 35.0.4) | 15/12/2026, informado pelo dono |
| Windows mínimo | Windows 10 (o WebView2 não roda em versões anteriores) | v0.1 |
| macOS mínimo | macOS 15 (Sequoia): já vem com o Safari 18, que as View Transitions pedem; é o macOS das máquinas do CI e ainda recebe correções da Apple. O Mac do dono está no macOS 27 | v0.1 (`minimumSystemVersion` em `tauri.conf.json`) |

## 10. Versão das diretrizes

As diretrizes também têm versão, para o Claude Code saber se o que leu numa sessão anterior ainda vale.

- MINOR (1.1 → 1.2): texto mais claro, lacuna preenchida, decisão proposta nova.
- MAJOR (1.x → 2.0): decisão do dono revista, regra inegociável nova ou mudada, mudança de formato da pasta das notas.
- Toda mudança nas diretrizes entra na tabela abaixo. Decisão nova ou revista também vai para `08-decisoes.md`.

| Versão | Data | O que mudou |
|---|---|---|
| 1.0 | 15/12/2026 | Primeira versão: princípios, funcionalidades, arquitetura, cofre e segurança, Nextcloud, UI, UX, decisões D01 a D29, roteiro, plano da cópia offline |
| 1.1 | 15/12/2026 | Pesquisa de UI e UX; 31 telas de referência; decisões D30 a D37 |
| 1.2 | 15/12/2026 | Movimento: `13-movimento.md`, protótipo, `motion.css`, opção "Animações"; decisões D38 a D44 |
| 1.3 | 15/12/2026 | Revisão de consistência; esta diretriz de versões; `09-plano.md` substitui o roteiro; decisões D45 a D53 |
| 1.4 | 15/12/2026 | Respostas do dono: Nextcloud 35.0.4 e pasta de testes criada; D25 e D30 decididas; política de TI do trabalho permite instalar o DoNote |
| 1.5 | 15/12/2026 | Início da v0.1: identificador `com.donote.desktop` (D54); Nextcloud de teste só no CI (D55); nada no notebook do trabalho na v0.1, medição do scrypt lá passa para a 0.7-06 (D56) |
| 1.6 | 16/12/2026 | Documentação anonimizada: o usuário passa a ser "o dono"; dados pessoais saem do repositório para `CLAUDE.local.md` (D62) |
| 1.7 | 16/12/2026 | Sem proteção contra captura de tela: sai a regra Z13 e a opção "Esconder em capturas de tela" (D64, substitui a D17) |
| 3.0 | 22/12/2026 | Sem criptografia de ponta a ponta (D65): notas em Markdown comum, legíveis no Obsidian e no Nextcloud; cópia local com sincronização nos dois sentidos (D66); redes que inspecionam HTTPS aceitas (D67); ficam as proteções que não atrapalham (D68); formato da pasta decidido (D69); textos novos da interface aprovados pelo dono. `04-cofre-e-seguranca.md` vira `04-armazenamento-e-seguranca.md`; `10-futuro-copia-offline.md` sai. Plano refeito a partir da v0.2. A 2.0 (chave pós-quântica, 22/12/2026) ficou só no PR #4, que não entrou |
| 3.1 | 23/12/2026 | Fechamento da v0.1: macOS mínimo 15 e Windows mínimo 10; demonstração da v0.1 dispensada pelo dono e teste manual no Mac levado para a demonstração da v0.2 (D70) |
| 3.2 | 23/12/2026 | Início da v0.2: textos novos de Acesso-01 e Acesso-02 aprovados pelo dono; primeiro uso com 5 passos até a v0.6; configurações em `settings.json` do núcleo (D71); textos novos de Acesso-02, Acesso-04 e Acesso-05 e login em janela própria (D72), aprovados pelo dono |
| 3.3 | 30/12/2026 | Janela de configurações da v0.2: textos sem o cofre, só a seção Conta, "Trocar pasta…" e a caixa para apagar a cópia local ao sair da conta (D74); título da janela sempre "DoNote" (D75); assinatura local do app no macOS e como abrir pela primeira vez no macOS 15 |
| 3.4 | 31/12/2026 | Fechamento da v0.2 (demonstração no Mac aprovada pelo dono); definição do `format_version` passa para a v0.3, antes da primeira gravação na pasta |
| 3.5 | 31/12/2026 | Início da v0.3: `format_version` em `.donote.json` (D76), com a história 0.3-00; o que ainda não funciona fica escondido na tela principal (D77) |
| 3.6 | 31/12/2026 | Lacunas da tela principal (D78, aprovada pelo dono) e dos cadernos (D79, aprovada pelo dono, menos o item f): ordem manual dos cadernos na cópia local, não nas configurações; envio das mudanças por uma fila (`03-arquitetura.md`) |
| 3.7 | 31/12/2026 | Links entre notas em `02-funcionalidades.md` corrigidos para `[[Título]]`, como na D69 (o texto antigo usava `note:<id>`); prévia completa da nota em `03-arquitetura.md`; D80 proposta |
