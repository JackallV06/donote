# Cofre, criptografia e política zero disco

## Do que o DoNote protege

| Ameaça | Protegido? | Como |
|---|---|---|
| Alguém examina o disco do notebook do trabalho depois que o DoNote fechou (TI, colega, análise forense) | Sim | Política zero disco: nada legível é gravado; no disco, só arquivos cifrados com age (fila D28) |
| A rede do trabalho inspeciona o tráfego HTTPS | Sim | Conteúdo cifrado antes de sair; conexão recusada se houver intermediário, para não expor a senha de aplicativo (D18); alterações aguardam numa fila criptografada (D28) |
| O administrador ou o provedor do Nextcloud lê os arquivos | Sim | Criptografia de ponta a ponta, inclusive de títulos e nomes de cadernos |
| Alguém com acesso à conta do Windows usa a senha de aplicativo salva | Em parte | Sem a senha do cofre, só vê arquivos cifrados. Pode apagá-los (o Nextcloud guarda versões e lixeira). Mitigações: D25 (no computador do trabalho, o login não fica lembrado e a senha de aplicativo é revogada ao sair do app) e a revogação manual no Nextcloud |
| Software de monitoramento rodando enquanto o app está aberto (gravador de tela, keylogger, leitura de memória) | Não | Fora do alcance de um app. O DoNote não se esconde de capturas de tela (D64) |
| Memória virtual e hibernação do Windows (`pagefile.sys`, `hiberfil.sys`) | Não | O sistema pode copiar memória do app para o disco. Com BitLocker esses arquivos ficam cifrados, mas a TI do trabalho tem a chave |
| Arquivos que o próprio usuário exporta | Não | Toda exportação mostra aviso |

Metadados que ficam visíveis no servidor: quantidade de arquivos, tamanho aproximado de cada um, datas de modificação, o nome da pasta do cofre e a chave pública.

## Estrutura do cofre no Nextcloud

O usuário escolhe a pasta no primeiro uso (padrão: `DoNote`).

```
/DoNote/
  donote-vault.json        # em claro: versão do formato e chave pública
  identity.age             # chave privada do cofre, cifrada com a senha do cofre
  notebooks.age            # árvore de cadernos
  index.age                # índice de metadados (cache, pode ser reconstruído)
  notes/
    0b6f0c7e-6d1a-4c1e-9a55-2b7f3c1d9e10.age
    ...
  attachments/
    9c1d4e2a-....age
    ...
```

- Todos os ids são UUID v4 aleatórios. UUID v7 foi descartado porque embute a data de criação no nome (D09).
- Uma nota é um arquivo. Mover a nota de caderno ou renomeá-la muda só o conteúdo cifrado; o nome do arquivo não muda e o histórico de versões do Nextcloud continua inteiro.
- Se a pasta escolhida estiver compartilhada com outra pessoa no Nextcloud, o app avisa antes de criar o cofre.

### `donote-vault.json`

```json
{
  "format": "donote-vault",
  "format_version": 1,
  "vault_id": "3f0c8a5e-1b2d-4e6f-8a9b-0c1d2e3f4a5b",
  "created_at": "2026-12-20T14:03:00Z",
  "recipient": "age1pq1..."
}
```

Ao desbloquear, o app confere se a chave pública derivada da identidade decifrada é igual a `recipient`. Se não for, alguém alterou o arquivo no servidor para que o app passe a cifrar para outra chave: o app não salva nada e mostra o erro "cofre alterado" (`07-ux.md`).

### Nota (`notes/<id>.age`), depois de decifrada

```markdown
---
donote: 1
id: 0b6f0c7e-6d1a-4c1e-9a55-2b7f3c1d9e10
title: Ideias para o DoNote
notebook: 5d2e7a10-3c4b-4d5e-8f60-718293a4b5c6
tags: [ideias, projeto]
created: 2026-12-15T17:02:11-03:00
updated: 2026-12-15T17:20:40-03:00
todo:
  due: 2026-12-16T09:00:00-03:00
  remind: 2026-12-16T08:45:00-03:00
  done: null
attachments:
  - id: 9c1d4e2a-7b6c-4d5e-9f80-a1b2c3d4e5f6
    name: esboço-da-tela.png
    mime: image/png
    size: 245760
deleted: null
---
Um app de notas que **não deixa rastro** no computador do trabalho.

![esboço-da-tela.png](attachment:9c1d4e2a-7b6c-4d5e-9f80-a1b2c3d4e5f6)

Ver também [Formato do cofre](note:7f3a2b1c-0d9e-4f8a-b7c6-d5e4f3a2b1c0).
```

- `todo` só existe em tarefas. `deleted` guarda a data em que foi para a lixeira.
- Campos desconhecidos no front matter são preservados ao salvar (compatibilidade com versões futuras e com notas importadas).
- Na exportação, `attachment:` e `note:` viram caminhos relativos (`anexos/esboço-da-tela.png`, `Formato do cofre.md`).

### Anexo (`attachments/<id>.age`)

O conteúdo decifrado são os bytes do arquivo original, sem cabeçalho extra. Nome, tipo e tamanho ficam no front matter das notas que usam o anexo. Assim, `age -d -i chave.txt attachments/<id>.age > foto.png` devolve o arquivo original.

### `notebooks.age`

```json
{
  "version": 1,
  "notebooks": [
    { "id": "5d2e...", "name": "Projetos", "parent": null, "order": 2,
      "created": "2026-12-15T16:00:00-03:00", "updated": "2026-12-15T16:00:00-03:00", "deleted": null }
  ]
}
```

Exclusões deixam marca (`deleted`) para que a mesclagem entre dois computadores não ressuscite cadernos apagados.

### `index.age`

JSON com, para cada nota: id, ETag do arquivo, título, caderno, tags, datas, campos de tarefa, ids de anexos e as primeiras 200 letras do texto (para a lista). Serve para a lista aparecer antes de todas as notas serem baixadas. A verdade está nos arquivos de `notes/`: em qualquer dúvida, o índice é recalculado.

## Criptografia

- Formato: age v1 (age-encryption.org/v1), via crate `age`. A crate é pré-1.0; o formato em si é estável e tem implementações independentes (`age` em Go, `rage` em Rust). Fixar a versão e manter testes de interoperabilidade.
- Na criação do cofre, o app gera uma identidade age pós-quântica híbrida (o par de chaves do cofre): ML-KEM-768 com X25519, `AGE-SECRET-KEY-PQ-1...` e chave pública `age1pq1...`. É o padrão do `age-keygen` desde a versão 1.4 (D08). O DoNote não cria nem usa as chaves antigas, só X25519: a crate é compilada sem o recurso `legacy`.
- `identity.age` é o texto dessa identidade (igual ao que o `age-keygen` gera), cifrado com a senha do cofre pelo modo de senha do age (scrypt). O fator de trabalho é calibrado para cerca de 1 segundo no computador que cria o cofre, entre 18 (o padrão da ferramenta `age`) e 22 (o máximo que a ferramenta `age` abre). Ao abrir, o app recusa fator acima de 22: um `identity.age` adulterado não consegue travar o computador pedindo horas de trabalho e gigabytes de memória. Quem cria o cofre num computador mais rápido deixa o desbloqueio mais lento nos outros: cada ponto a mais no fator dobra o tempo.
- Cada nota, anexo e arquivo de estrutura é cifrado para a chave pública do cofre. Cifrar não exige a senha; decifrar exige a identidade.
- Trocar a senha do cofre regrava só `identity.age`.
- A identidade decifrada fica na memória e é zerada ao trancar: o tipo da chave se apaga sozinho ao ser descartado, e o texto decifrado volta em `Zeroizing`.
- Tudo acontece na memória, sem arquivo temporário (regra 1).

Como está feito (desde a 0.1-08): `src-tauri/src/vault/crypto.rs`, crate `age` =0.13.0. Os testes cobrem: ida e volta de arquivo, arquivo de outro cofre, arquivo danificado, senha errada, `identity.age` com fator acima de 22 e com conteúdo que não é chave, chave de recuperação digitada com espaços e quebras de linha, e a chave nunca aparece em mensagens de erro ou registro. No CI, no Linux e no Windows, a ferramenta `age` 1.4.0 oficial (`tests/age/run.sh`, com o hash do download conferido) abre os arquivos do DoNote e o DoNote abre os dela, com a chave e com a senha (`identity.age` no fator 22), sem o aviso de chave antiga.

Tempo da senha (fator calibrado no próprio computador, medido com `cargo test --lib timing -- --ignored --nocapture`):

| Computador | Fator | Proteger | Desbloquear | Data |
|---|---|---|---|---|
| Windows pessoal do dono | 19 | 0,95 s | 0,96 s | 22/12/2026 |
| Mac do dono | | | | Junto com o teste manual adiado no Mac (`backlog.md`) |
| Notebook do trabalho | | | | 0.7-06 (D56) |

### Senha do cofre

- Mínimo de 15 caracteres, sem regras de composição, conferida contra uma lista de senhas comuns e vazadas empacotada no app, e com força estimada "Boa" ou "Forte" (`zxcvbn` com nota 3 ou mais). A tela sugere uma frase de quatro ou cinco palavras. Regras completas em `07-ux.md` (D30).
- Nunca é gravada, em nenhum computador. É digitada a cada desbloqueio.
- Não há limite de tentativas: o scrypt já torna cada tentativa lenta.

### Chave de recuperação

- É a própria identidade (`AGE-SECRET-KEY-PQ-1...`, 77 caracteres). O app a mostra uma vez na criação do cofre, agrupada em blocos para facilitar a cópia, e pede que o usuário confirme que guardou (num gerenciador de senhas ou no papel).
- Com ela o usuário: (a) define uma nova senha do cofre se esquecer a atual; (b) lê qualquer arquivo do cofre sem o DoNote, com `age -d -i chave.txt arquivo.age`.
- Perder a senha e a chave de recuperação significa perder as notas. A tela de criação diz isso com essas palavras.
- Trocar a chave de recuperação exige recifrar o cofre inteiro: fica para depois da v1.

## Política zero disco (zero texto legível)

Nenhum conteúdo de nota pode ser gravado em disco sem estar cifrado com age. Arquivos cifrados, idênticos aos do servidor, são permitidos: a fila de alterações pendentes (D28) e, no futuro, a cópia completa opcional (D29). Conteúdo de nota inclui: texto, título, tags, nomes de cadernos, anexos, trechos de busca, metadados de tarefas, a identidade decifrada e a senha do cofre. Cada regra abaixo tem de ter um teste ou um item de revisão na auditoria (v0.11, `09-plano.md`).

| Regra | O que exige |
|---|---|
| Z1 | Nenhum módulo grava conteúdo de nota em arquivo, banco, cache ou arquivo temporário. Arquivos do cofre cifrados com age podem ir para o disco (D28, D29). Configurações (`tauri-plugin-store`) aceitam só: servidor, usuário, pasta do cofre, preferências de tela e de segurança |
| Z2 | Webview em modo anônimo (`incognito: true`). Proibido usar `localStorage`, `sessionStorage`, IndexedDB, Cache API, cookies e service worker (regra de lint e teste) |
| Z3 | Toda rede sai do núcleo em Rust. Sem cache HTTP em disco |
| Z4 | Imagens e anexos chegam à webview por `donote://`, respondido da memória. Nunca por arquivo temporário |
| Z5 | Em release, logs só em memória (buffer circular), sem conteúdo de nota. Exportar o diagnóstico é ação explícita do usuário |
| Z6 | Relatórios de falha que copiam memória desligados ou bloqueados. Windows: DoNote excluído do Relatório de Erros do Windows; Crashpad do WebView2 bloqueado (D57). macOS: o relatório de falha do sistema (`.ips`) não copia memória. Detalhes em "O que o WebView grava" |
| Z7 | Notificações com texto genérico, porque os sistemas guardam o histórico de notificações em disco |
| Z8 | Título da janela sempre "DoNote". Sem documentos recentes, jump lists ou menus do Dock com títulos de notas |
| Z9 | Área de transferência: a cópia passa pelo núcleo. No Windows, marcar os dados com `ExcludeClipboardContentFromMonitorProcessing`, `CanIncludeInClipboardHistory = 0` e `CanUploadToCloudClipboard = 0`; no macOS, com o tipo `org.nspasteboard.ConcealedType`. Ao trancar, limpar a área de transferência se ela ainda tiver o que o DoNote copiou |
| Z10 | Menu de contexto próprio, sem "Adicionar ao dicionário" (o dicionário do usuário é gravado em disco pelo sistema) |
| Z11 | Arrastar conteúdo ou anexo para fora do app desligado |
| Z12 | Impressão desligada na v1, inclusive os atalhos de impressão e de salvar página do próprio WebView (D46). Exportar, salvar cópia de anexo e abrir em outro programa são ações explícitas, com aviso de que gravam no computador. Exportar PDF usa a API de PDF do WebView, sem fila de impressão (D48) |
| Z13 | Removida pela D64: o DoNote não se esconde de capturas e compartilhamentos de tela. O número fica reservado para não renumerar as outras regras |
| Z14 | Trancar descarta da memória notas, índice e anexos, zera a identidade e recarrega a webview. A fila de envio continua, porque guarda só arquivos já cifrados |
| Z15 | Login Flow v2 roda numa janela anônima do próprio app, não no navegador do sistema, para não deixar sessão do Nextcloud salva no navegador. O botão "Abrir no navegador" existe como alternativa e avisa disso |
| Z16 | Chave do cofre em memória com `zeroize`; se viável, bloqueada contra paginação (`mlock` / `VirtualLock`) |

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

- Rede do WebView2 para a Microsoft (atualização de componentes, listas de proteção): os parâmetros estão ligados e as pastas ficam vazias, mas o CI não mede o tráfego. [verificar no portão de segurança da v0.7, com um registro de conexões do processo no Windows de teste]
- Falha da página no macOS: o WKWebView não tem página interna que derrube o processo. O relatório do sistema (`~/Library/Logs/DiagnosticReports/*.ips`) traz a pilha de chamadas, não a memória; fica dentro da varredura do canário.
- Memória virtual e hibernação continuam fora do alcance do app (tabela de ameaças).

**Área de transferência (Z9):** testada no CI na área de transferência real dos dois sistemas: o texto sai com as marcas (Windows: as três; macOS: `ConcealedType`) e "limpar se ainda for nossa" não apaga cópia de outro programa.

**Captura de tela:** a proteção da 0.1-03 (Z13) saiu pela D64; nenhuma janela usa `contentProtected`.

## Fila de alterações pendentes em disco (D28)

Quando uma alteração não pode ser enviada (sem rede, rede que inspeciona HTTPS, servidor fora do ar, login expirado, sem espaço), o núcleo grava o arquivo já cifrado numa fila no disco do computador e tenta enviar depois.

- Pasta: `<pasta de dados do app>/outbox/`. Um arquivo por alteração: `<uuid aleatório>.age`, com o mesmo conteúdo cifrado que iria para o servidor.
- Ao lado, `<uuid>.json` com só: versão do formato da fila (`"v": 1`), caminho de destino no cofre (`notes/<id>.age`), ETag esperado (`If-Match`), id do cofre e data. Ids de nota são aleatórios e não revelam conteúdo; nada de título, tag ou caderno.
- Gravação atômica (arquivo temporário cifrado na mesma pasta e renomeação), para uma queda no meio não corromper a fila.
- Envio na ordem de criação, assim que houver rede segura, inclusive com o cofre trancado (cifrar e enviar não exigem a senha). Em 412, o fluxo de conflito roda quando o cofre for desbloqueado.
- Cada item é apagado do disco logo depois do envio confirmado. Duas alterações da mesma nota ainda não enviadas: a mais nova substitui a anterior na fila.
- Com itens na fila, o app pode ser fechado sem perder nada. Ao abrir de novo, o envio é retomado antes de carregar as notas, para a lista já refletir as alterações.
- Fila de outro cofre (id diferente) ou de outro usuário não é enviada: o app avisa e oferece apagar.
- "Sair da conta" com itens na fila: o diálogo diz quantos itens serão perdidos e pede confirmação.

O teste do canário continua valendo, porque os arquivos da fila não contêm o canário em claro. Acrescentar um teste: cada arquivo da fila decifra para o mesmo conteúdo da nota e não existe nenhum arquivo da fila depois do envio.

## Teste do canário

Prova automática de que nada vazou para o disco. Roda em CI no Windows e no macOS e precisa passar antes de qualquer release.

1. Gerar uma string aleatória única, o canário (por exemplo `canario-7f3a9c2e51d84b06`), e uma imagem PNG com bytes únicos.
2. Subir o Nextcloud de teste, abrir o DoNote, criar cofre, criar nota com o canário no título, no texto, numa tag e no nome de um caderno; anexar a imagem; buscar pelo canário; abrir o histórico; copiar um trecho; disparar um lembrete; cortar a rede, editar a nota (fila em disco) e religar; trancar; desbloquear; fechar o app. Cada entrega acrescenta ao roteiro os fluxos que criou (`09-plano.md`). A pasta escolhida numa exportação feita pelo teste fica fora da varredura, porque exportar grava em claro de propósito.
3. Varrer as pastas do usuário e as temporárias (no Windows, `%LOCALAPPDATA%`, `%APPDATA%`, `%TEMP%`; no macOS, `~/Library` e `$TMPDIR`) procurando o canário em UTF-8 e UTF-16, e os bytes da imagem.
4. Qualquer ocorrência reprova o teste e indica o arquivo encontrado.

O teste não cobre `pagefile.sys` e a hibernação, que dependem do sistema (ver tabela de ameaças).

### Como o teste está montado (desde a 0.1-02)

- **Build do canário:** `pnpm build:canary` compila o app com o recurso `canary` do Cargo e `VITE_DONOTE_CANARY=1`. Builds distribuídos não têm esse código. Nesse build, o núcleo recebe o canário pela variável de ambiente `DONOTE_CANARY` (nunca por arquivo), entrega à webview uma nota com o canário no título, no texto, numa tag e no nome de um caderno, e a webview a mostra, edita e devolve.
- **Execução:** `pnpm test:canary` gera o canário, abre o app, espera a edição, varre o disco com o app aberto, pede para o app fechar e varre de novo. `pnpm test:canary --control` grava o canário de propósito num arquivo temporário e exige que a varredura o encontre.
- **Varredura:** procura o canário em UTF-8, UTF-16 (as duas ordens de bytes) e Base64 (nos três alinhamentos), além de bytes extras (a imagem de teste, a partir da v0.5).
- **CI:** workflow "Canary", no Windows e no macOS, em todo PR que mexe em código e em `main`.
- **Arquivos ilegíveis:** a varredura lista todos os arquivos que não conseguiu abrir. Com o app fechado, qualquer arquivo ilegível numa pasta `com.donote.desktop` reprova o teste. Os demais são do sistema e ficam travados por ele: no Windows, o registro do usuário (`UsrClass.dat`), o cache do mecanismo web antigo (`WebCache`) e configurações de pacotes; no macOS, preferências protegidas da Central de Controle. Por isso, desde a 0.1-03, o canário procura o texto também no registro do usuário (HKCU) pelo próprio Windows.
- **Limite conhecido:** texto gravado comprimido (gzip, Brotli, Snappy com repetições) não é encontrado. Mitigação: a 0.1-03 investiga o que o WebView grava, arquivo por arquivo; se algum guarda dados comprimidos, ele entra numa verificação própria.

## Recomendações ao usuário (aparecem na ajuda do app)

- No notebook do trabalho, deixar desligado "Lembrar o login neste computador". A senha de aplicativo dá acesso à conta inteira do Nextcloud; sem ela gravada, quem usar a conta do Windows não a encontra.
- Para quem quiser mais isolamento: uma conta do Nextcloud só para o DoNote. O dono optou por não usar (D19); a ajuda mantém a sugestão em uma linha.
- Guardar a chave de recuperação fora dos dois computadores.
