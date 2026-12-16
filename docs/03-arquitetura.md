# Arquitetura

## Visão geral

```
┌──────────────────────── DoNote (app Tauri) ────────────────────────┐
│  Webview (React)                  │  Núcleo (Rust)                 │
│  - telas, editor CodeMirror       │  - auth: Login Flow v2, keyring│
│  - estado de tela                 │  - vault: age, formato         │
│  - sem rede, sem armazenamento    │  - store: notas em memória     │
│                                   │  - sync: fila, ETag, conflitos │
│      ⇅ comandos e eventos (IPC)   │  - search: índice em RAM       │
│                                   │  - reminders, security, tray   │
└───────────────────────────────────┴───────────────┬────────────────┘
                                                    │ HTTPS (WebDAV)
                                     Nextcloud: /DoNote/ (o cofre)
```

O núcleo em Rust é dono dos dados: guarda as notas decifradas, fala com o Nextcloud e cifra tudo antes de enviar. A webview pede ao núcleo só o que vai mostrar (a nota aberta, a página visível da lista) e devolve as edições.

## Por que Tauri

- Instalador de poucos MB. Usa o WebView do sistema: WebView2 no Windows, WKWebView no macOS.
- Núcleo em Rust: controle sobre memória, rede e disco; segredos zerados ao trancar (`zeroize`).
- A janela aceita modo anônimo (`incognito`), que impede o WebView de guardar cache, cookies e armazenamento de navegador.
- Alternativa avaliada: Electron, usado pelo Joplin e pelo Obsidian. Ele também permite sessão só em memória, mas empacota o Chromium inteiro (instalador acima de 100 MB) sem ganho para este projeto.
- Risco: o WebView2 cria uma pasta de dados do usuário mesmo em modo anônimo, e o app não controla tudo que o navegador grava. Por isso o teste do canário vem na v0.1, antes de qualquer funcionalidade (`09-plano.md`).

## Módulos do núcleo

| Módulo | Responsabilidade |
|---|---|
| `auth` | Login Flow v2 do Nextcloud, guardar e apagar a senha de aplicativo no keyring, revogar ao sair |
| `webdav` | Cliente fino: PROPFIND, GET, PUT com `If-Match`, DELETE, MKCOL, versões. Converte erros HTTP em erros do domínio |
| `vault` | Criar e desbloquear o cofre, cifrar e decifrar arquivos age, ler e escrever o formato (front matter + Markdown), migrações de `format_version` |
| `store` | Notas, cadernos, tags e metadados de anexos decifrados, só em memória; marca o que mudou |
| `sync` | Fila de envio, salvamento com debounce, verificação periódica do servidor, conflitos, estado da conexão |
| `search` | Índice de texto completo em RAM e busca aproximada de títulos |
| `reminders` | Agenda de lembretes em memória, notificações do sistema, lembretes perdidos |
| `security` | Trancamento (inatividade, bloqueio de tela do sistema, suspensão), proteção contra captura de tela, área de transferência, zerar memória |
| `commands` | Superfície do IPC; nenhum outro módulo é exposto à webview |

## Desbloquear e carregar

1. Lê as configurações (servidor, usuário, pasta do cofre) e a senha de aplicativo do keyring. Se o login não está salvo neste computador, roda o Login Flow v2.
2. Baixa `donote-vault.json` e `identity.age`. O usuário digita a senha do cofre; o núcleo decifra a identidade (scrypt, cerca de 1 segundo) e confere se a chave pública bate com o `recipient` de `donote-vault.json`. Se não bater, para tudo (ver `04`).
3. Baixa `notebooks.age` e `index.age`. A lista de notas já aparece.
4. PROPFIND com `Depth: 1` em `notes/`, compara os ETags com o índice e baixa só as notas que mudaram.
5. Em segundo plano, baixa e decifra as demais notas (8 requisições em paralelo) para montar o índice de texto completo. A barra de status mostra o progresso.

Com mais de 5.000 notas, o passo 5 pode ficar lento. Se isso acontecer, avaliar um índice de busca criptografado guardado no servidor.

## Salvar

1. A webview envia o texto da nota ao núcleo a cada alteração. O `store` atualiza a memória na hora.
2. Depois de 1 segundo sem alteração (ou ao trocar de nota, trancar ou fechar), o `sync` serializa a nota, cifra e faz PUT com `If-Match: <etag conhecido>`. Nota nova usa `If-None-Match: *`.
3. Sucesso (201 ou 204): guarda o novo ETag da resposta. Se a resposta não trouxer ETag, faz PROPFIND com `Depth: 0`. O `index.age` é regravado no máximo a cada 10 segundos, juntando as mudanças.
4. 412: conflito (seção abaixo).
5. Sem rede, timeout ou 5xx: a nota cifrada fica na fila de envio em memória, o estado passa a "não enviado" e o envio é tentado de novo após 2, 4, 8… até 60 segundos, e na hora em que a conexão volta.
6. 401: a senha de aplicativo foi revogada. O envio pausa e o app pede novo login, sem perder a fila.
7. 507: sem espaço no Nextcloud. Aviso claro, fila mantida.

A fila guarda arquivos já cifrados, na memória e, quando o envio falha, também em disco (D28, regras em `04`). Por isso o envio continua mesmo com o cofre trancado (cifrar exige só a chave pública), e nem trancar nem fechar o app perde alterações.

## Conflitos

- Detectados pelo 412 ao salvar, ou pela verificação periódica quando uma nota com alterações não enviadas mudou no servidor.
- Regra: nunca sobrescrever. A versão do servidor fica na nota original. A versão local vira uma nova nota "Título (conflito de 15/12, 17:22)", no mesmo caderno, com a tag `conflito`. A nota original mostra um aviso com o botão "Comparar as duas versões".
- Se a nota aberta mudou no servidor e não há alteração local pendente, o editor recarrega o conteúdo e mantém a posição do cursor.
- `notebooks.age` é mesclado por id (cada caderno tem `updated` e marca de exclusão). `index.age` é derivado: em conflito, é recalculado.

## Verificação periódica

- PROPFIND com `Depth: 0` na pasta `notes/`: a cada 30 segundos com a janela em foco, a cada 2 minutos em segundo plano e ao focar a janela. O ETag da pasta muda quando um arquivo dentro dela muda; só então o app lista a pasta. [verificar na v0.1: propagação do ETag de pasta no servidor do dono]
- Mesma verificação em `attachments/` e nos arquivos da raiz do cofre.

## Busca

- Índice de texto completo em RAM: minúsculas, sem acentos, com radicais do português. Reconstruído a cada sessão.
- Busca aproximada de títulos para o ⌘P (por exemplo, `nucleo-matcher`).
- A busca roda no núcleo; a webview recebe só os resultados.

## Frontend

- React com TypeScript e Vite. Estado de tela em Zustand. Dados sempre vindos do núcleo por comandos tipados (`tauri-specta`).
- Componentes acessíveis com Radix Primitives; paleta de comandos com `cmdk`; ícones Lucide; listas longas virtualizadas com TanStack Virtual.
- Editor: CodeMirror 6 com `@codemirror/lang-markdown` e uma extensão própria de prévia ao vivo (decorações que escondem a sintaxe fora da linha ativa, renderizam imagens, checklists e links).
- Imagens e anexos chegam por um protocolo próprio, `donote://attachment/<id>`, que o núcleo responde a partir da memória.
- CSP restrita: sem rede externa, sem `eval`. Fontes empacotadas.
- Menu de contexto próprio (o padrão do WebView é desligado). DevTools desligado em release.
- Atalhos do navegador desligados: no WebView2, `AreBrowserAcceleratorKeysEnabled = false` (some Ctrl+P, Ctrl+S, F5, Ctrl+F do navegador); no WKWebView, nenhum item de menu padrão que imprima ou salve a página. Todos os atalhos de `07-ux.md` são tratados pelo app (D46).
- Atalhos reconhecidos pela tecla física (`KeyboardEvent.code`), não pelo caractere, para funcionar no teclado ABNT2 do Windows e no layout brasileiro do Mac (D45).
- Ao trancar, a webview é recarregada na tela de desbloqueio, o que descarta a memória do JavaScript.

## Metas de desempenho

Medidas com 1.000 notas, servidor doméstico e conexão de 50 Mbps.

| Ação | Meta |
|---|---|
| Do desbloqueio até a lista visível | até 3 s |
| Índice de texto completo pronto | até 30 s |
| Abrir uma nota da lista | até 100 ms |
| Resultados da busca | até 150 ms |
| Digitar numa nota de 50 mil caracteres | sem atraso perceptível |
| Memória | até 400 MB; anexos ficam em memória só sob demanda, com limite de 200 MB (os menos usados saem primeiro) |

## Testes

- **Unidade (Rust):** formato do cofre, criptografia, mesclagem de cadernos, fila de envio, mapeamento de erros. Interoperabilidade: arquivos cifrados pela ferramenta `age` abrem no DoNote e vice-versa.
- **Integração:** Nextcloud em Docker (imagem oficial), rodando só no GitHub Actions (D55). Cenários: Login Flow, cofre novo, salvar, conflito entre dois clientes, versões, 401 e 507 simulados.
- **Frontend:** Vitest e Testing Library.
- **Ponta a ponta:** WebdriverIO com `tauri-driver` no Windows. No macOS, o `tauri-driver` não funciona [verificar]; usar roteiro manual.
- **Teste do canário:** Windows e macOS (`04-cofre-e-seguranca.md`).

## Distribuição

- GitHub Actions gera o app para macOS (Apple Silicon e Intel) e Windows x64.
- Identificador do app: `com.donote.desktop` (D54), registrado em `14-versoes.md`. Não muda depois, porque define a pasta de dados (configurações e fila) e o nome no keyring.
- Windows: instalador NSIS por usuário, que não pede senha de administrador. A política de TI do trabalho permite instalar software pessoal (confirmado pelo dono em 15/12/2026). O app não tem assinatura de código no Windows na v1: o SmartScreen pode avisar na primeira instalação.
- macOS: app sem assinatura da Apple na v1 (uso pessoal). Abre na primeira vez com clique direito, Abrir.
- Atualizações manuais na v1, sem verificação automática de versão nova (D50). Numeração, changelog e processo de release: `14-versoes.md`.
