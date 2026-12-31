# Armazenamento e segurança

Até 22/12/2026 este documento descrevia um cofre criptografado e a política "zero texto no disco". O dono tirou isso do escopo (D65): as notas são Markdown comum, no Nextcloud e numa cópia local no computador, como no Obsidian e no Joplin. Ficam as proteções que já existiam e não atrapalham o uso (D68).

## Do que o DoNote protege

| Ameaça | Protegido? | Como |
|---|---|---|
| Perder texto digitado (app fechado, queda de energia, sem internet) | Sim | Cada alteração vai para a cópia local na hora, e dela para o Nextcloud; conflito vira cópia, nunca sobrescreve (D14, D66) |
| Alguém usa a senha de aplicativo do Nextcloud guardada no computador | Em parte | Fica no gerenciador de credenciais do sistema, só se "Lembrar o login" estiver ligado (D25); pode ser revogada no Nextcloud a qualquer momento |
| Cópias do texto em lugares que o usuário não escolheu (cache do navegador interno, arquivos temporários, despejos de memória de falhas, histórico da área de transferência) | Sim | Regras Z abaixo; o canário prova que o texto só existe na pasta de notas do DoNote |
| Alguém examina o disco do computador | Não | As notas ficam legíveis na cópia local, como no Obsidian e no Joplin (D65) |
| O administrador ou o provedor do Nextcloud lê os arquivos | Não | As notas ficam legíveis no servidor (D65) |
| A rede do trabalho inspeciona o tráfego HTTPS | Não | O DoNote aceita as autoridades instaladas no sistema, como o Joplin (D67): o equipamento de inspeção pode ver a senha de aplicativo e as notas em trânsito |
| Software de monitoramento rodando enquanto o app está aberto | Não | Fora do alcance de um app. O DoNote não se esconde de capturas de tela (D64) |

## Pasta das notas no Nextcloud

O usuário escolhe a pasta no primeiro uso (padrão: `DoNote`). Ela é uma pasta comum, que o Obsidian, o app do Nextcloud e o navegador conseguem abrir (D69, decidido pelo dono).

```
/DoNote/
  Notas/                       # um caderno é uma pasta
    Ideias para o DoNote.md    # uma nota é um arquivo .md com o título como nome
  Projetos/
    Casa/                      # cadernos aninhados são subpastas
      Reforma.md
  anexos/                      # imagens e PDFs das notas
    esboço-da-tela.png
  .donote.json                 # número do formato da pasta (D76)
```

- **Nome do arquivo:** o título da nota. Caracteres que os sistemas não aceitam em nomes (`/ \ : * ? " < > |`) viram `-`; nome repetido no mesmo caderno ganha " 2", " 3"… Renomear a nota renomeia o arquivo (MOVE no WebDAV, que mantém as versões do Nextcloud).
- **Cadernos:** pastas. Mover a nota de caderno move o arquivo. A ordem manual dos cadernos é de cada computador e fica na cópia local, junto do que ainda não subiu (`.donote/state.json`), porque a Z1 não deixa nome de caderno entrar nas configurações (D79).
- **Anexos:** na pasta `anexos/` da raiz, com o nome original (repetido ganha " 2"). A nota aponta para eles com link Markdown relativo (`![esboço](../anexos/esboço-da-tela.png)`), que o Obsidian também entende.
- **Links entre notas:** `[[Título da nota]]`, como no Obsidian.
- **Formato da pasta:** `.donote.json` guarda só `{"format_version": 1}` (D76; regras em `14-versoes.md`, seção 4). Não fica na cópia local.
- **Arquivos e pastas que o DoNote não reconhece** (por exemplo, a pasta `.obsidian`) ficam como estão: nunca são apagados nem alterados.

### Nota

```markdown
---
id: 0b6f0c7e-6d1a-4c1e-9a55-2b7f3c1d9e10
tags: [ideias, projeto]
created: 2026-12-15T17:02:11-03:00
updated: 2026-12-15T17:20:40-03:00
todo:
  due: 2026-12-16T09:00:00-03:00
  remind: 2026-12-16T08:45:00-03:00
  done: null
---
Um app de notas com prévia ao vivo, como no **Obsidian**.

![esboço](../anexos/esboço-da-tela.png)

Ver também [[Formato da pasta]].
```

- O título é o nome do arquivo; não se repete no front matter.
- `id` (UUID v4, D09) identifica a nota mesmo depois de renomeada ou movida, para a sincronização e os lembretes. Nota sem `id` (criada fora do DoNote) ganha um na primeira vez que o DoNote a salva.
- `todo` só existe em tarefas.
- Campos desconhecidos no front matter são preservados ao salvar (compatibilidade com o Obsidian e com versões futuras).
- Nota sem front matter é aceita como está; o DoNote só acrescenta o front matter quando precisa guardar algo nele.

### Lixeira

Mandar para a lixeira move o arquivo para `.lixeira/` na raiz da pasta, mantendo o caminho do caderno, com a data no front matter (`deleted`). Restaurar move de volta. O prazo de limpeza segue D27.

## Cópia local (D66)

- Fica na pasta de dados do app (`com.donote.desktop/notas/`), com a mesma estrutura da pasta do Nextcloud.
- Ao abrir, o app mostra as notas da cópia local na hora e sincroniza em segundo plano. Sem internet, tudo funciona, e as alterações sobem quando a conexão voltar.
- Salvar grava primeiro na cópia local (gravação atômica: arquivo temporário na mesma pasta e renomeação), depois envia ao Nextcloud com `If-Match`. A barra de status mostra o que ainda não subiu.
- O Nextcloud continua sendo a referência entre os computadores: o que mudou lá (ETag diferente) desce para a cópia local; conflito vira cópia de conflito (D14).
- "Sair da conta" pergunta se a cópia local deve ser apagada deste computador; com alterações que ainda não subiram, o diálogo diz quantas.

## Regras Z que continuam (D68)

Os números das regras removidas ficam reservados, para não renumerar as outras.

| Regra | O que exige |
|---|---|
| Z1 | O texto das notas só fica em dois lugares: a cópia local (`com.donote.desktop/notas/`) e o Nextcloud. Nenhum outro arquivo, banco, cache ou temporário recebe conteúdo de nota, exceto o que o usuário exporta de propósito. Configurações (`settings.json`, D71) aceitam só: servidor, usuário, pasta das notas, tipo de computador, lembrar o login e preferências de tela. A lista é o tipo `Settings` do núcleo; arquivo com outra chave é recusado |
| Z2 | Webview em modo anônimo (`incognito: true`). Proibido usar `localStorage`, `sessionStorage`, IndexedDB, Cache API, cookies e service worker (regra de lint e teste) |
| Z3 | Toda rede sai do núcleo em Rust. Sem cache HTTP em disco |
| Z4 | Imagens e anexos chegam à webview por `donote://`, lidos da cópia local. Nunca por arquivo temporário |
| Z5 | Em release, logs só em memória (buffer circular), sem conteúdo de nota nem senha. Exportar o diagnóstico é ação explícita do usuário |
| Z6 | Relatórios de falha que copiam memória desligados ou bloqueados. Windows: DoNote excluído do Relatório de Erros do Windows; Crashpad do WebView2 bloqueado (D57). macOS: o relatório de falha do sistema (`.ips`) não copia memória |
| Z7 | Removida pela D65: notificações podem mostrar o título da nota (D16) |
| Z8 | Título da janela sempre "DoNote" |
| Z9 | Área de transferência: a cópia passa pelo núcleo. No Windows, marcar os dados com `ExcludeClipboardContentFromMonitorProcessing`, `CanIncludeInClipboardHistory = 0` e `CanUploadToCloudClipboard = 0`; no macOS, com o tipo `org.nspasteboard.ConcealedType` (D58) |
| Z10 | Menu de contexto próprio, sem "Adicionar ao dicionário" (o dicionário do usuário é gravado em disco pelo sistema) |
| Z11 | Removida pela D65: arrastar conteúdo e anexos para fora do app é permitido |
| Z12 | Atalhos de imprimir e salvar página do próprio WebView desligados (D46); imprimir e exportar são comandos do app, sem aviso |
| Z13 | Removida pela D64 |
| Z14 | Removida pela D65: não há cofre para trancar |
| Z15 | Login Flow v2 roda numa janela anônima do próprio app, não no navegador do sistema, para não deixar sessão do Nextcloud salva no navegador. O botão "Abrir no navegador" existe como alternativa e avisa disso |
| Z16 | Removida pela D65: não há chave do cofre. A senha de aplicativo continua em tipos `secrecy` na memória |

## O que o WebView grava (medido na 0.1-03)

Medido pelo canário no CI (Windows e macOS), com a nota de teste aberta, editada, a página derrubada de propósito (Windows) e o app fechado. O inventário lista nomes e tamanhos; a varredura confere o conteúdo.

**Windows (WebView2), pasta `%LOCALAPPDATA%\com.donote.desktop\EBWebView`:**

| O quê | Situação |
|---|---|
| `Default\` (perfil anônimo: cookies vazios, preferências, cache de código), cerca de 850 KB | Criado mesmo em modo anônimo; o canário não aparece nele |
| `GPUPersistentCache`, `GrShaderCache`, `ShaderCache` | Caches de sombreadores da placa de vídeo; sem conteúdo de nota |
| `component_crx_cache`, `extensions_crx_cache` | Vazios (0 KB) com `--disable-component-update` |
| `Crashpad\reports` | **Era o risco real:** sem proteção, a falha forçada gravou um despejo de 6 MB com o texto da nota, e os parâmetros `--disable-crash-reporter` e `--disable-breakpad` não impedem. Agora bloqueado (D57): depois da falha forçada, só os 2 arquivos de bloqueio vazios |

- Relatório de Erros do Windows: o DoNote se exclui ao abrir (`WerAddExcludedApplication`, só o nome do programa, em HKCU). Conferido pelo canário.
- Registro do usuário (HKCU): o canário procura o texto depois de cada execução; nenhuma ocorrência.
- Desligados no WebView2: menu de contexto padrão, atalhos do navegador, preenchimento automático, salvamento de senhas, gesto de voltar, SmartScreen (parâmetro e API), DevTools fora do modo de desenvolvimento.

**macOS (WKWebView, armazenamento não persistente):** nenhuma pasta do app criada em `~/Library` (Application Support, Caches, WebKit, HTTPStorages, Preferences, Saved Application State, Logs); o canário não aparece em lugar nenhum de `~/Library` nem de `$TMPDIR`.

**O que não foi possível medir ou desligar:**

- Rede do WebView2 para a Microsoft (atualização de componentes, listas de proteção): os parâmetros estão ligados e as pastas ficam vazias, mas o CI não mede o tráfego. [verificar na auditoria da v0.11, com um registro de conexões do processo no Windows de teste]
- Falha da página no macOS: o WKWebView não tem página interna que derrube o processo. O relatório do sistema (`~/Library/Logs/DiagnosticReports/*.ips`) traz a pilha de chamadas, não a memória; fica dentro da varredura do canário.
- Memória virtual e hibernação continuam fora do alcance do app (tabela de ameaças).

**Área de transferência (Z9):** testada no CI na área de transferência real dos dois sistemas: o texto sai com as marcas (Windows: as três; macOS: `ConcealedType`) e "limpar se ainda for nossa" não apaga cópia de outro programa.

**Captura de tela:** a proteção da 0.1-03 (Z13) saiu pela D64; nenhuma janela usa `contentProtected`.


## Teste do canário

Prova automática de que o texto das notas não vaza para fora da pasta de notas (Z1). Roda em CI no Windows e no macOS e precisa passar antes de qualquer release (regra 8 do `CLAUDE.md`).

1. Gerar uma string aleatória única, o canário (por exemplo `canario-7f3a9c2e51d84b06`), e uma imagem PNG com bytes únicos.
2. Abrir o DoNote, criar nota com o canário no título, no texto, numa tag e no nome de um caderno; anexar a imagem; buscar pelo canário; abrir o histórico; copiar um trecho; disparar um lembrete; fechar o app. Cada entrega acrescenta ao roteiro os fluxos que criou (`09-plano.md`).
3. Varrer as pastas do usuário e as temporárias (no Windows, `%LOCALAPPDATA%`, `%APPDATA%`, `%TEMP%`; no macOS, `~/Library` e `$TMPDIR`) procurando o canário em UTF-8 e UTF-16, e os bytes da imagem. Ficam fora da varredura a cópia local (`com.donote.desktop/notas/`), que guarda as notas de propósito, e a pasta de uma exportação feita pelo teste.
4. Qualquer ocorrência fora dessas pastas reprova o teste e indica o arquivo encontrado.

Até a cópia local existir (v0.3), o app não grava notas no disco, e a varredura não exclui nada.

### Como o teste está montado (desde a 0.1-02)

- **Build do canário:** `pnpm build:canary` compila o app com o recurso `canary` do Cargo e `VITE_DONOTE_CANARY=1`. Builds distribuídos não têm esse código. Nesse build, o núcleo recebe o canário pela variável de ambiente `DONOTE_CANARY` (nunca por arquivo), entrega à webview uma nota com o canário no título, no texto, numa tag e no nome de um caderno, e a webview a mostra, edita e devolve.
- **Execução:** `pnpm test:canary` gera o canário, abre o app, espera a edição, varre o disco com o app aberto, pede para o app fechar e varre de novo. `pnpm test:canary --control` grava o canário de propósito num arquivo temporário e exige que a varredura o encontre.
- **Varredura:** procura o canário em UTF-8, UTF-16 (as duas ordens de bytes) e Base64 (nos três alinhamentos), além de bytes extras (a imagem de teste, a partir da v0.5).
- **CI:** workflow "Canary", no Windows e no macOS, em todo PR que mexe em código e em `main`.
- **Arquivos ilegíveis:** a varredura lista todos os arquivos que não conseguiu abrir. Com o app fechado, qualquer arquivo ilegível numa pasta `com.donote.desktop` reprova o teste. Os demais são do sistema e ficam travados por ele: no Windows, o registro do usuário (`UsrClass.dat`), o cache do mecanismo web antigo (`WebCache`) e configurações de pacotes; no macOS, preferências protegidas da Central de Controle. Por isso, desde a 0.1-03, o canário procura o texto também no registro do usuário (HKCU) pelo próprio Windows.
- **Limite conhecido:** texto gravado comprimido (gzip, Brotli, Snappy com repetições) não é encontrado. Mitigação: a 0.1-03 investiga o que o WebView grava, arquivo por arquivo; se algum guarda dados comprimidos, ele entra numa verificação própria.


## Recomendações ao usuário (aparecem na ajuda do app)

- No notebook do trabalho, deixar desligado "Lembrar o login neste computador". A senha de aplicativo dá acesso à conta inteira do Nextcloud; sem ela gravada, quem usar a conta do Windows não a encontra.
- As notas ficam legíveis no computador e no Nextcloud. Para anotações sensíveis, use outro lugar.
- Numa rede que inspeciona HTTPS (comum em empresas), o equipamento da rede pode ver as notas e a senha de aplicativo em trânsito.
