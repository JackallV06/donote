# Arquitetura

## Visão geral

```
┌──────────────────────── DoNote (app Tauri) ────────────────────────┐
│  Webview (React)                  │  Núcleo (Rust)                 │
│  - telas, editor CodeMirror       │  - auth: Login Flow v2, keyring│
│  - estado de tela                 │  - notes: formato da pasta     │
│  - sem rede, sem armazenamento    │  - store: cópia local          │
│                                   │  - sync: envio, ETag, conflitos│
│      ⇅ comandos e eventos (IPC)   │  - search: índice em RAM       │
│                                   │  - reminders, security, tray   │
└───────────────────────────────────┴───────────────┬────────────────┘
                     disco: com.donote.desktop/notas/ │ HTTPS (WebDAV)
                                     Nextcloud: /DoNote/ (a pasta das notas)
```

O núcleo em Rust é dono dos dados: lê e grava a cópia local, fala com o Nextcloud e resolve conflitos. A webview pede ao núcleo só o que vai mostrar (a nota aberta, a página visível da lista) e devolve as edições. Formato da pasta e regras de armazenamento: `04-armazenamento-e-seguranca.md`.

## Por que Tauri

- Instalador de poucos MB. Usa o WebView do sistema: WebView2 no Windows, WKWebView no macOS.
- Núcleo em Rust: controle sobre memória, rede e disco; a senha de aplicativo fica em tipos `secrecy`.
- A janela aceita modo anônimo (`incognito`), que impede o WebView de guardar cache, cookies e armazenamento de navegador.
- Alternativa avaliada: Electron, usado pelo Joplin e pelo Obsidian. Ele também permite sessão só em memória, mas empacota o Chromium inteiro (instalador acima de 100 MB) sem ganho para este projeto.
- O WebView2 cria uma pasta de dados do usuário mesmo em modo anônimo, e o app não controla tudo que o navegador grava. O teste do canário prova que o texto das notas não vai parar lá (`04-armazenamento-e-seguranca.md`).

## Módulos do núcleo

| Módulo | Responsabilidade |
|---|---|
| `auth` | Login Flow v2 do Nextcloud, guardar e apagar a senha de aplicativo no keyring, revogar ao sair |
| `webdav` | Cliente fino: PROPFIND, GET, PUT com `If-Match`, MOVE, DELETE, MKCOL, versões. Converte erros HTTP em erros do domínio |
| `notes` | Ler e escrever o formato da pasta (front matter + Markdown, nomes de arquivo a partir do título, anexos, lixeira), migrações (D49) |
| `store` | Cópia local das notas, cadernos e anexos (`com.donote.desktop/notas/`), com gravação atômica; o que ainda não subiu ao Nextcloud |
| `sync` | Salvamento com debounce, envio do que está pendente, recebimento do que mudou no servidor, conflitos, estado da conexão |
| `search` | Índice de texto completo em RAM, montado a partir da cópia local, e busca aproximada de títulos |
| `reminders` | Agenda de lembretes, notificações do sistema, lembretes perdidos |
| `settings` | Configurações locais deste computador (`settings.json`): só as chaves permitidas pela Z1, com versão e gravação atômica (D71) |
| `security` | Área de transferência protegida, proteções do WebView (D68) |
| `commands` | Superfície do IPC; nenhum outro módulo é exposto à webview |

## Abrir e carregar

1. Lê as configurações (servidor, usuário, pasta das notas) e a senha de aplicativo do keyring. Se o login não está salvo neste computador, roda o Login Flow v2.
2. Lê a cópia local e mostra a lista de notas na hora, mesmo sem internet.
3. Em segundo plano, sincroniza: envia o que ficou pendente e, com PROPFIND, compara os ETags do servidor com os da cópia local; baixa só o que mudou (8 requisições em paralelo). A barra de status mostra o progresso.
4. No primeiro uso num computador, a cópia local começa vazia: o app baixa a pasta inteira, mostrando as notas à medida que chegam.
5. Monta o índice de texto completo a partir da cópia local.

## Salvar

1. A webview envia o texto da nota ao núcleo a cada alteração.
2. Depois de 1 segundo sem alteração (ou ao trocar de nota ou fechar), o `store` grava a nota na cópia local (gravação atômica) e a marca como pendente.
3. O `sync` envia ao Nextcloud com PUT e `If-Match: <etag conhecido>`. Nota nova usa `If-None-Match: *`. Renomear ou mover usa MOVE.
4. Sucesso (201 ou 204): guarda o novo ETag da resposta e tira a marca de pendente. Se a resposta não trouxer ETag, faz PROPFIND com `Depth: 0`.
5. 412: conflito (seção abaixo).
6. Sem rede, timeout ou 5xx: a nota continua pendente na cópia local, e o envio é tentado de novo após 2, 4, 8… até 60 segundos, e na hora em que a conexão volta.
7. 401: a senha de aplicativo foi revogada. O envio pausa e o app pede novo login, sem perder nada.
8. 507: sem espaço no Nextcloud. Aviso claro; as alterações continuam na cópia local.

Como está feito (cadernos, desde a 0.3-02): `store/notebooks.rs` aplica a mudança na cópia local e a põe numa fila em `.donote/state.json`; `sync/push.rs` envia a fila em ordem, e cada item sai dela só depois que o Nextcloud confirma. Todo item pode ser enviado de novo sem efeito dobrado, porque a resposta pode se perder. A troca é sempre "envia, depois baixa": o download só roda com a fila vazia, e uma mudança feita durante ele o interrompe e sobe primeiro. Trocar de pasta envia a fila antes; se a pasta antiga não existe mais, a fila segue para a nova.

Como tudo é gravado na cópia local antes de subir, fechar o app ou perder a conexão nunca perde alterações.

## Conflitos

- Detectados pelo 412 ao salvar, ou pela verificação periódica quando uma nota com alteração pendente mudou no servidor.
- Regra: nunca sobrescrever. A versão do servidor fica na nota original. A versão local vira uma nova nota "Título (conflito de 15/12, 17:22)", no mesmo caderno, com a tag `conflito`. A nota original mostra um aviso com o botão "Comparar as duas versões".
- Se a nota aberta mudou no servidor e não há alteração local pendente, o editor recarrega o conteúdo e mantém a posição do cursor.
- Cadernos são pastas: renomear ou apagar num computador enquanto o outro criou nota dentro dela segue os cenários da v0.7 (`09-plano.md`), sem perder a nota nova.

## Verificação periódica

- PROPFIND com `Depth: 0` na pasta das notas: a cada 30 segundos com a janela em foco, a cada 2 minutos em segundo plano e ao focar a janela. O ETag da pasta muda quando um arquivo dentro dela muda, inclusive o das pastas acima (confirmado no servidor do dono em 16/12/2026, `05-nextcloud-webdav.md`); só então o app desce nas subpastas que mudaram.
- Mudanças feitas fora do DoNote (no Obsidian ou no navegador do Nextcloud) chegam pelo mesmo caminho.

## Busca

- Índice de texto completo em RAM: minúsculas, sem acentos, com radicais do português. Montado a partir da cópia local a cada sessão.
- Busca aproximada de títulos para o ⌘P (por exemplo, `nucleo-matcher`).
- A busca roda no núcleo; a webview recebe só os resultados.

## Frontend

- React com TypeScript e Vite. Estado de tela em Zustand. Dados sempre vindos do núcleo por comandos tipados (`tauri-specta`).
- Componentes acessíveis com Radix Primitives; paleta de comandos com `cmdk`; ícones Lucide; listas longas virtualizadas com TanStack Virtual.
- Editor: CodeMirror 6 com `@codemirror/lang-markdown` e uma extensão própria de prévia ao vivo (decorações que escondem a sintaxe fora da linha ativa, renderizam imagens, checklists e links).
- Prévia completa (0.3-03): `livePreview.ts` cuida das linhas e blocos, `inline.ts` do que há dentro da linha, `tables.ts` das tabelas e `noteLinks.ts` dos links `[[Título]]`. A tabela é desenhada enquanto o cursor está fora dela e vira texto quando ele entra, com a mesma altura nas duas formas; só cresce, durante a edição, a linha que não couber na largura da coluna. O destaque do código usa `@codemirror/language-data`, empacotado no app, só com as cores de texto.
- Como está feito (prova da 0.1-09): `src/editor/`. O tamanho de cada título vem de uma decoração da linha inteira, que existe esteja a linha em edição ou não; o marcador mostrado herda esse tamanho, então mostrar ou esconder a sintaxe não muda a altura (D37). O CodeMirror põe duas imagens invisíveis de 1 em em volta da sintaxe escondida, para o cursor; na linha de base elas passavam da altura do título 1 (entrelinha 1,2), e o CSS as alinha pelo topo da linha. A extensão processa só o trecho visível da nota. A prova roda no CI (`pnpm test:editor`, Playwright) no Chromium, o motor do WebView2, e no WebKit, o motor do WKWebView: com o cursor em cada linha de uma nota com todos os elementos da prova, nenhuma linha muda de altura nem de lugar (tolerância de 0,5 px); numa nota de 50 mil caracteres, 300 teclas no meio do texto. Em 22/12/2026, no Windows pessoal do dono: p95 de 21 a 23 ms no Chromium e de 37 a 49 ms no WebKit do Playwright, contra o limite de 50 ms. O editor está no app desde a 0.3-01, só para leitura até a 0.3-04; o canário passa a cobri-lo na 0.3-10. O CodeMirror cria os próprios estilos na página: o `<style>` vazio do `index.html` recebe do Tauri o código (nonce) que a CSP aceita, e o editor usa o mesmo.
- Imagens e anexos chegam por um protocolo próprio, `donote://`, que o núcleo responde a partir da cópia local (Z4).
- CSP restrita: sem rede externa, sem `eval`. Fontes empacotadas.
- Menu de contexto próprio (o padrão do WebView é desligado). DevTools desligado em release.
- Atalhos do navegador desligados: no WebView2, `AreBrowserAcceleratorKeysEnabled = false` (some Ctrl+P, Ctrl+S, F5, Ctrl+F do navegador); no WKWebView, nenhum item de menu padrão que imprima ou salve a página. Todos os atalhos de `07-ux.md` são tratados pelo app (D46).
- Atalhos reconhecidos pela tecla física (`KeyboardEvent.code`), não pelo caractere, para funcionar no teclado ABNT2 do Windows e no layout brasileiro do Mac (D45).

## Metas de desempenho

Medidas com 1.000 notas, servidor doméstico e conexão de 50 Mbps.

| Ação | Meta |
|---|---|
| Da abertura do app até a lista visível | até 3 s |
| Índice de texto completo pronto | até 30 s |
| Abrir uma nota da lista | até 100 ms |
| Resultados da busca | até 150 ms |
| Digitar numa nota de 50 mil caracteres | sem atraso perceptível |
| Memória | até 400 MB |

## Testes

- **Unidade (Rust):** formato da pasta (nomes de arquivo, front matter, campos desconhecidos preservados), cópia local, envio pendente, conflitos, mapeamento de erros. Compatibilidade: uma pasta de exemplo do Obsidian abre no DoNote, e o que o DoNote grava continua abrindo no Obsidian.
- **Integração:** Nextcloud em Docker (imagem oficial), rodando só no GitHub Actions (D55). Cenários: Login Flow, pasta nova, salvar, renomear e mover, conflito entre dois clientes, versões, 401 e 507 simulados.
- **Frontend:** Vitest e Testing Library.
- **Ponta a ponta:** WebdriverIO com `tauri-driver` no Windows. No macOS, o `tauri-driver` não funciona: não existe driver do WKWebView (confirmado na documentação do Tauri em 22/12/2026). O serviço `@wdio/tauri-service` tem um servidor WebDriver embutido que funciona no macOS; avaliar quando os testes de ponta a ponta começarem. Até lá, roteiro manual no Mac.
- **Teste do canário:** Windows e macOS (`04-armazenamento-e-seguranca.md`).

## Distribuição

- GitHub Actions gera o app para macOS (Apple Silicon e Intel) e Windows x64.
- Identificador do app: `com.donote.desktop` (D54), registrado em `14-versoes.md`. Não muda depois, porque define a pasta de dados (configurações e cópia local) e o nome no keyring.
- Windows: instalador NSIS por usuário, que não pede senha de administrador. A política de TI do trabalho permite instalar software pessoal (confirmado pelo dono em 15/12/2026). O app não tem assinatura de código no Windows na v1: o SmartScreen pode avisar na primeira instalação.
- macOS: app sem certificado da Apple na v1 (uso pessoal), só com a assinatura local "ad-hoc", que os Macs com chip Apple exigem para apps baixados. Na primeira vez o macOS bloqueia: abrir o app, fechar o aviso e, em Ajustes do Sistema, Privacidade e Segurança, clicar em "Abrir Mesmo Assim". O clique direito, Abrir, deixou de funcionar no macOS 15.
- Atualizações manuais na v1, sem verificação automática de versão nova (D50). Numeração, changelog e processo de release: `14-versoes.md`.
