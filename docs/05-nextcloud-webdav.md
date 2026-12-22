# Acesso ao Nextcloud

Documentação oficial: Nextcloud Developer Manual, seções "Login Flow" e "WebDAV" (Basic APIs, Versions, Chunked file upload). Servidor do dono: Nextcloud 35.0.4 (informado em 15/12/2026). Requisito mínimo do DoNote: Nextcloud 35, registrado em `14-versoes.md`; o Nextcloud de teste em Docker usa a mesma versão: imagem oficial `nextcloud:35.0.4-apache`, fixada pelo digest em `tests/nextcloud/compose.yml` (confirmado na 0.1-04, 16/12/2026). Roda só no CI (D55), com banco SQLite e usuário de teste descartável; o CI confere a versão e o WebDAV a cada PR.

Testes no servidor real usam só a pasta de testes que o dono criou para isso, nunca a pasta das notas definitiva. A pasta se chama `DoNote-testes` (confirmado em 16/12/2026). O código de teste recusa qualquer caminho fora dela. O nome `DoNote`, padrão sugerido para o cofre, fica livre para o cofre definitivo.

## Login (Login Flow v2)

1. `POST https://<servidor>/index.php/login/v2` com `User-Agent: DoNote (macOS)` ou `DoNote (Windows)`. O Nextcloud usa esse nome para identificar a senha de aplicativo nas configurações de segurança do usuário.
2. A resposta traz `login` (URL da página de login) e `poll` (`token` e `endpoint`).
3. Abrir `login` numa janela anônima do próprio app (Z15). O usuário entra com usuário, senha e segundo fator, se houver, e aprova o acesso.
4. Enquanto isso, o núcleo faz `POST` em `poll.endpoint` com o `token` a cada 2 segundos. O token vale 20 minutos. Quando o usuário aprova, a resposta traz `server`, `loginName` e `appPassword`.
5. Se "Lembrar o login neste computador" estiver ligado, guardar `appPassword` no keyring com a chave `DoNote/<servidor>/<loginName>`. Se estiver desligado, a senha fica só na memória e é revogada ao sair do app.
6. Sair da conta, ou sair do app ("Sair do DoNote", ⌘Q) sem lembrar login. Fechar a janela não conta: o app continua na bandeja ou na barra de menus com a sessão ativa. Para revogar: `DELETE https://<servidor>/ocs/v2.php/core/apppassword` com o cabeçalho `OCS-APIREQUEST: true`, autenticado com a própria senha de aplicativo. Depois, apagar do keyring.

Se o app fechar sem conseguir revogar (queda, falta de rede), a senha de aplicativo continua válida no Nextcloud até ser removida em Configurações pessoais, Segurança, onde aparece com o nome "DoNote (Windows)" ou "DoNote (macOS)". O app não guarda essa senha para revogar depois, porque isso contrariaria "não lembrar login"; a ajuda explica como removê-la à mão.

Autenticação de todas as chamadas: HTTP Basic com `loginName` e `appPassword`.

Como está feito (desde a 0.1-05): `src-tauri/src/auth/`. O app primeiro confere `status.php` (erros de Acesso-03); a página de login e o endereço de consulta precisam estar no mesmo endereço que o usuário digitou (D60). Erro de rede numa consulta não encerra a espera; só os 20 minutos ou o "Cancelar" (ou fechar a janela de login). No keyring, a entrada tem serviço `DoNote` e conta `<servidor>/<loginName>`. A revogação aceita 200 e também 401 (a senha já não vale). O teste de integração no CI simula a aprovação pela rota `index.php/login/v2/apptoken` e confere que, depois de revogada, a senha recebe 401 no WebDAV.

## Endereços

- Arquivos: `https://<servidor>/remote.php/dav/files/<usuário>/<pasta das notas>/...`
- Versões de um arquivo: `https://<servidor>/remote.php/dav/versions/<usuário>/versions/<fileid>`
- Nomes de arquivo e pasta sempre com percent-encoding.
- `<usuário>` é o identificador da conta, que pode ser diferente do `loginName` (quem entra com e-mail, por exemplo). O app pergunta ao servidor em `GET ocs/v2.php/cloud/user` antes de usar o WebDAV (D63).

## Operações usadas

| Operação | Uso no DoNote | Cabeçalhos |
|---|---|---|
| `PROPFIND` `Depth: 0` | ETag de uma pasta ou arquivo; verificação periódica | Pedir `d:getetag`, `d:getlastmodified`, `d:getcontentlength`, `oc:fileid` |
| `PROPFIND` `Depth: 1` | Listar uma pasta (caderno, `anexos/`) | Idem |
| `GET` | Baixar uma nota ou anexo | |
| `PUT` | Salvar arquivo existente | `If-Match: <etag>` |
| `PUT` | Criar arquivo novo | `If-None-Match: *` |
| `DELETE` | Esvaziar lixeira, apagar anexo órfão | `If-Match: <etag>` |
| `MKCOL` | Criar a pasta das notas, cadernos, `anexos/`, `.lixeira/` | |
| `MOVE` | Renomear ou mover nota e caderno; mandar para a lixeira | `Destination`, `Overwrite: F`, `If-Match: <etag>` |
| `PROPFIND` em versões | Listar versões de uma nota | O nome de cada item é o timestamp da versão |
| `GET` em versão | Baixar uma versão antiga para mostrar ou restaurar | |

Restaurar versão: o DoNote baixa a versão antiga, mostra e, se o usuário confirmar, salva o conteúdo com um `PUT` comum (D13). Não usa a pasta `restore` do Nextcloud, para o fluxo de ETag e índice ser o mesmo de um salvamento.

Anexos acima de 10 MB usam upload em partes (chunking v2 do Nextcloud). [verificar na v0.5 os limites do servidor do dono]

## Erros

| Resposta | Significado para o DoNote | O que o app faz |
|---|---|---|
| 401 | Senha de aplicativo revogada ou inválida | Pausa envios, mantém a fila, pede novo login |
| 403 | Sem permissão na pasta | Mostra erro com o caminho; não tenta de novo |
| 404 em arquivo | Arquivo apagado em outro computador | Remove do `store` e do índice; se a nota estava aberta com alterações, recria como cópia de conflito |
| 404 na pasta das notas | Pasta renomeada ou apagada | Erro "pasta das notas não encontrada" com opção de escolher outra pasta; a cópia local fica intacta |
| 405 em MKCOL | A pasta já existe | Segue normalmente |
| 409 em MKCOL, 404 em PUT de arquivo novo | A pasta que deveria conter o item não existe (o Nextcloud 35 responde assim) | Tratado como "404 na pasta das notas" (D63) |
| 412 | ETag mudou: conflito | Fluxo de conflito (`03-arquitetura.md`) |
| 423 | Arquivo bloqueado no servidor | Tenta de novo em 30 s; estado "não enviado" |
| 507 | Sem espaço | Aviso de espaço, fila mantida |
| 5xx, timeout, sem rede | Servidor ou rede fora do ar | Fila mantida, novas tentativas após 2, 4, 8… até 60 s |
| Certificado não confiável | Certificado que nenhuma autoridade do sistema assina (vencido, de outro endereço, autoassinado) | Recusa conectar e explica |

Timeouts: 10 s para conectar, 30 s por requisição (exceto upload em partes).

Como está feito (desde a 0.1-06): `src-tauri/src/webdav/`. O cliente fica preso à pasta das notas: todo caminho é relativo a ela, e `.`, `..`, barras e caracteres de controle são recusados antes de virar endereço. O ETag guardado é o que o servidor manda (`OC-ETag` primeiro, depois `ETag`), sempre entre aspas, como o `If-Match` pede. O cliente não tenta de novo: quem decide o que fazer com cada erro é a camada de sincronização. Os testes de integração no CI passam por cada operação e cada erro da tabela acima: 401 com senha errada, 403 numa pasta compartilhada só para leitura por outra conta, 507 com um usuário de cota pequena, 423 e 5xx com um servidor falso na própria máquina. O CI confirma que o ETag da pasta muda quando um arquivo dentro dela muda, inclusive o da pasta acima. No servidor do dono, isso é conferido por um teste manual (`real_server`, só na pasta de testes): em 16/12/2026, no Nextcloud 35.0.4 dele, o ETag da pasta e o da pasta acima mudaram ao criar, alterar e apagar um arquivo. O teste usa o `loginName` exatamente como o Login Flow o devolveu (pode ser o e-mail, se a pessoa entrou com ele).

## TLS

O cliente HTTP confia nas autoridades certificadoras instaladas no sistema (Keychain no macOS, repositório de certificados no Windows), como o Joplin e o navegador (D67). Numa rede corporativa que inspeciona HTTPS com uma autoridade própria instalada no Windows, o DoNote conecta normalmente; em troca, o equipamento de inspeção pode ver a senha de aplicativo e as notas em trânsito. A ajuda do app diz isso.

Até 22/12/2026 valia o contrário (D18): só as autoridades públicas embutidas no app, e essas redes eram recusadas. A história 0.1-07 provou a recusa com o mitmproxy no CI; a revisão pela D67 inverte o teste: com a autoridade do proxy instalada no sistema, o DoNote tem de conectar.

Como está feito (desde a 0.1-07): `src-tauri/src/net/`. Todo erro de transporte passa por `net::classify`: certificado que nenhuma autoridade confiável assina vira "certificado inválido"; qualquer outra falha antes da resposta (porta fechada, endereço que não existe, servidor que não responde em 10 s, resposta que não é TLS, como a de um portal de Wi-Fi, ou proxy fora do ar) vira "sem conexão". A verificação é a do próprio sistema, pela crate `rustls-platform-verifier` (Keychain no macOS, CryptoAPI no Windows, autoridades instaladas no Linux). Cada caso tem um teste que roda em qualquer computador. No CI, no Linux e no Windows, o mitmproxy faz o papel do equipamento da empresa, com a autoridade dele instalada no sistema (`tests/inspection/run.sh`): o `curl` confia nele, o DoNote também, e o registro do proxy mostra que o pedido do DoNote passou por ele.

Servidores com certificado autoassinado ficam fora da v1. Se for o caso do dono, adicionar fixação do certificado na primeira conexão.
