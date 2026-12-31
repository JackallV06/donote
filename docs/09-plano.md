# 09. Plano de desenvolvimento

Este plano diz o que construir, em que ordem e quando cada parte está pronta. Substitui o antigo roteiro. O Claude Code executa; o dono aprova o início e o fim de cada entrega. Numeração das versões, changelog e publicação: `14-versoes.md`.

## 1. O resultado da v1

**Problema.** O dono quer as mesmas notas no Mac e no notebook Windows do trabalho, num app com a organização do Joplin, o editor do Obsidian e uma interface mais moderna que a dos dois.

**Resultado esperado.** O dono usa o DoNote todos os dias nos dois computadores, com as notas que hoje estão no Obsidian, sem perder uma linha.

| Métrica | Meta | Como medir | Entrega que prova |
|---|---|---|---|
| Alterações perdidas | Zero | Testes da cópia local, do envio pendente e de conflito; anotação do dono durante a versão candidata | v0.7 e v0.11 |
| Da abertura até a lista visível | Até 3 s com 1.000 notas | Teste de desempenho com pasta sintética | v0.4 e v0.11 |
| Abrir nota / resultados da busca | Até 100 ms / até 150 ms | Mesmo teste | v0.4 |
| Primeiro uso | Concluído pelo dono sozinho em até 5 minutos | Demonstração | v0.2 |
| Migração | Todas as notas, imagens e cadernos do Obsidian no DoNote | Contagem antes e depois; 20 notas comparadas à mão | v0.6 |
| Adoção | Duas semanas de uso diário nos dois computadores sem voltar a outro app | Relato do dono | 1.0.0 |

## 2. Como a ordem foi decidida

1. **Risco primeiro.** O que pode inviabilizar o projeto (o login, o WebDAV do servidor do dono, o editor com prévia ao vivo) é provado na v0.1, antes de qualquer tela definitiva.
2. **Os dados ficam seguros antes de qualquer recurso.** Salvar, alterações pendentes na cópia local e conflito mínimo chegam juntos na v0.3. Nenhuma entrega posterior começa com uma falha P0 aberta (`14-versoes.md`, seção 8).
3. **Cada entrega é uma fatia inteira.** Núcleo, interface, textos, animações, testes e documentação da mesma funcionalidade saem juntos, e o dono consegue testar de ponta a ponta. Nada de "a interface vem depois".
4. **Valor na ordem do uso real.** Escrever, encontrar, trazer o que ele já tem, usar nos dois computadores; depois tarefas, histórico e acabamento.
5. **Dependência técnica vence quando conflita com valor.** Anexos vêm antes da importação porque as notas do Obsidian têm imagens.
6. **Uso real aos poucos.** No Mac com notas de teste a partir da v0.3; no Mac com as notas reais a partir da v0.6; no notebook do trabalho a partir da v0.7, com a sincronização entre dois computadores pronta.

### Mapa das entregas

| Versão | Nome | O que o dono passa a conseguir | Tamanho |
|---|---|---|---|
| v0.1 | Fundação | Nada visível: o projeto se prova viável | G |
| v0.2 | Pasta das notas | Entrar, escolher a pasta e ver as notas, também sem internet | M |
| v0.3 | Escrever | Escrever e organizar notas no Mac, com salvamento seguro | GG |
| v0.4 | Encontrar | Achar qualquer nota pelo teclado; tags e links | G |
| v0.5 | Anexos | Imagens e PDFs dentro das notas | M |
| v0.6 | Trazer e levar | Trazer as notas do Obsidian; exportar e imprimir. Passa a usar no Mac com notas reais | P |
| v0.7 | Dois computadores | Usar no notebook do trabalho, com conflitos resolvidos sem perda | M |
| v0.8 | Tarefas e lembretes | Tarefas com prazo e lembrete | M |
| v0.9 | Histórico e lixeira | Ver e restaurar versões; lixeira completa | M |
| v0.10 | Acabamento | Todas as telas, configurações, animações e acessibilidade conferidas | G |
| v0.11 | Auditoria | Versão candidata `1.0.0-rc.1`, uma semana de uso, `1.0.0` | M |

Tamanho relativo: P (poucos dias de trabalho do Claude Code), M, G, GG (a maior entrega). Serve para comparar entregas, não para marcar datas.

```
v0.1 ─► v0.2 ─► v0.3 ─► v0.4 ─► v0.5 ─► v0.6 ─► v0.7 ─┬─► v0.8 ─┐
                                                      └─► v0.9 ─┴─► v0.10 ─► v0.11 ─► 1.0.0
```

v0.8 e v0.9 não dependem uma da outra; a ordem entre elas pode ser trocada se o dono preferir o histórico antes das tarefas.

## 3. Como o Claude Code trabalha cada entrega

### Antes de começar: plano para aprovação

Mensagem ao dono, curta e sem jargão, sempre neste formato:

1. **No fim desta entrega você vai conseguir:** duas ou três frases.
2. **O que vou construir, nesta ordem:** a lista de histórias da seção 4, com qualquer ajuste proposto e o motivo.
3. **Preciso que você decida:** cada decisão com as opções, o que muda na prática e a recomendação. Se não houver, dizer "nada".
4. **O que pode dar errado:** riscos da entrega e o plano para cada um.
5. **Como você vai testar:** o roteiro de demonstração da entrega.

Só começa depois do "pode seguir" do dono.

### Durante

- Uma história por vez, na ordem da seção 4. Cada história num ramo próprio (`14-versoes.md`, seção 3).
- Não puxar história de uma entrega futura. Exceção: uma dependência técnica indispensável, anunciada no plano da entrega.
- Ideias e defeitos fora do escopo vão para `docs/backlog.md`, com prioridade P0 a P3. P0 e P1 interrompem a entrega (`14-versoes.md`, seção 8).
- Faltou tela, texto, estado ou animação nas diretrizes: parar e perguntar ao dono (regra 7 do `CLAUDE.md`). Nada de improvisar e "ajustar depois".
- Cada item "[verificar]" ligado à entrega é resolvido nela, e o documento é corrigido.

### No fim

1. Ciclo de atualização completo (`14-versoes.md`, seção 5).
2. Demonstração ao dono, seguindo o roteiro da entrega, com o changelog em linguagem simples.
3. Aprovação do dono. Só então a próxima entrega começa.
4. Revisão do `docs/backlog.md` com o dono: o que entra na próxima entrega, o que fica para depois da v1, o que sai.

### Definição de preparado (a história pode começar)

- Critérios de aceite claros e verificáveis.
- Telas, estados e textos existem em `11-telas.md`, `07-ux.md` e `docs/telas/`.
- As decisões de que a história depende estão tomadas em `08-decisoes.md`.
- As histórias anteriores de que ela depende estão prontas.

### Definição de pronto (história)

1. Cada critério de aceite verificado por teste automatizado; o que não puder ser automatizado tem roteiro manual descrito no pedido de mudança (PR).
2. Núcleo em Rust: teste escrito antes do código; `cargo fmt` e `cargo clippy -- -D warnings` limpos.
3. Interface: confere com a imagem de referência nos dois temas; textos de `07-ux.md` em `src/i18n/pt-BR.json`; animações do catálogo de `13-movimento.md` para os componentes criados; uso completo pelo teclado; papéis ARIA de `06-ui.md`.
4. Nenhuma regra Z violada; o canário passa e ganhou os fluxos novos, se a história mexe em disco, rede, webview, anexos, notificações ou área de transferência.
5. Funciona no macOS e no Windows.
6. Diretrizes e `CHANGELOG.md` (seção "Não publicado") atualizados.

### Definição de pronto (entrega)

Todas as histórias prontas, o ciclo de atualização de `14-versoes.md` cumprido e a demonstração aprovada pelo dono.

## 4. Entregas

Cada história tem um código (`0.3-05` = entrega v0.3, história 5), usado nos ramos e nos commits. "Como dono" descreve o valor; "Aceite" diz como saber que está pronta.

### v0.1 Fundação e provas de risco

**Objetivo.** Provar que o projeto é viável e montar a base. O dono não ganha funcionalidade nesta entrega; ganha a certeza de que as partes arriscadas funcionam.

**Por que agora.** Se o login ou o WebDAV não funcionarem no servidor do dono, ou se a prévia ao vivo não for possível sem mexer na altura das linhas, o projeto muda de forma. Melhor saber antes de construir telas. As provas de disco (0.1-02 e 0.1-03) foram feitas quando o projeto previa a política zero disco; continuam valendo pela D68.

- **0.1-01 Esqueleto do app.** Tauri 2, React, TypeScript e Vite, na estrutura de pastas do `CLAUDE.md`. CI no GitHub Actions gerando instaladores para macOS (Apple Silicon e Intel) e Windows x64. Script `pnpm release:version`, `CHANGELOG.md` e `docs/backlog.md`.
  Aceite: o CI gera os instaladores; o app abre a janela "DoNote" com webview anônima, CSP restrita, fontes empacotadas, DevTools desligado em release, menu de contexto padrão desligado e atalhos do navegador desligados (D46).
- **0.1-02 Teste do canário.** Tela provisória que mostra e edita um texto canário só na memória; varredura das pastas de `04-armazenamento-e-seguranca.md` no macOS e no Windows, em CI.
  Aceite: o canário passa nos dois sistemas; um teste de controle que grava o canário de propósito num arquivo reprova.
- **0.1-03 O que o WebView grava.** Investigar e documentar o que o WebView2 e o WKWebView gravam em modo anônimo; desligar relatórios de falha (Z6); cópia protegida na área de transferência (Z9).
  Aceite: `04-armazenamento-e-seguranca.md` atualizado com o que foi confirmado, desligado ou é impossível. O que não puder ser desligado vira decisão para o dono, com opções.
- **0.1-04 Nextcloud de teste.** `tests/nextcloud/compose.yml` com o Nextcloud 35.0.4, a versão do servidor do dono.
  Aceite: sobe com um comando; o "[verificar]" da imagem em `05-nextcloud-webdav.md` resolvido.
- **0.1-05 Login Flow v2.** Janela anônima, consulta a cada 2 s, keyring, revogação ao sair (`05-nextcloud-webdav.md`).
  Aceite: login e revogação funcionam no Nextcloud de teste e no servidor real do dono (só na pasta de testes), nos dois sistemas; a senha de aplicativo some do Nextcloud depois de revogada.
- **0.1-06 Cliente WebDAV.** PROPFIND (`Depth` 0 e 1), GET, PUT com `If-Match` e `If-None-Match`, MKCOL, DELETE; erros mapeados conforme `05`.
  Aceite: testes de integração para cada operação e cada erro; confirmado no servidor do dono que o ETag da pasta muda quando um arquivo dentro muda (ou registrado o plano alternativo).
- **0.1-07 Redes que inspecionam HTTPS.** Feita em 22/12/2026 com a recusa dessas redes (D18) e revista no mesmo dia pela D67: o cliente passa a confiar nas autoridades do sistema.
  Aceite (revisto): com um proxy de inspeção local em teste (mitmproxy com autoridade instalada no sistema), o cliente conecta; com um certificado que nenhuma autoridade do sistema assina, devolve "certificado inválido"; sem rede, devolve "sem conexão".
- **0.1-08 Criptografia age.** Retirada pela D65 (22/12/2026). Chegou a ficar pronta, com chave pós-quântica; o código ficou no PR #4, fechado sem entrar no app.
- **0.1-09 Prova do editor.** CodeMirror 6 com prévia ao vivo mínima (títulos, ênfases, listas, lista de tarefas). Limite de esforço: uma história; o objetivo é saber se dá, não acabar o editor.
  Aceite: mostrar e esconder marcadores não muda a altura da linha (D37); digitar numa nota de 50 mil caracteres sem atraso perceptível. Se não der, levar ao dono a alternativa "Mostrar sempre o Markdown" como padrão, com prós e contras.

**Fora desta entrega.** Qualquer tela definitiva.

**Situação.** Fechada em 23/12/2026 como versão 0.1.0. A demonstração foi dispensada pelo dono, e o teste manual no Mac passou para a demonstração da v0.2 (D70).

**Demonstração.** O app abre nos dois computadores; o dono entra no Nextcloud dele pelo app; o Claude Code mostra o relatório das provas (o que passou, o que mudou nas diretrizes, o que precisa de decisão).

**Pronto quando.** Canário passando nos dois sistemas; login no servidor real; todos os "[verificar na v0.1]" resolvidos; resultado das provas do editor e das redes registrado (a das redes já com a D67).

### v0.2 Pasta das notas

**Objetivo.** O dono entra no Nextcloud pelo app, escolhe a pasta das notas e vê as notas que já estão lá, também sem internet.

**Por que agora.** Tudo o que vem depois lê e grava nessa pasta e na cópia local.

- **0.2-01 Configurações locais.** Arquivo `settings.json` do núcleo só com as chaves permitidas (Z1, D71), com versão (`14-versoes.md`).
  Aceite: teste que recusa gravar qualquer chave fora da lista.
- **0.2-02 Primeiro uso.** Boas-vindas, tipo de computador (D25, só o padrão de "Lembrar o login"), servidor, login, pasta das notas (`Acesso-01` a `Acesso-05`), com os erros de `07-ux.md`. A pasta pode estar vazia, ter notas de outro computador ou ser uma pasta do Obsidian. O passo "Importar" fica para a v0.6: até lá, são 5 passos.
  Aceite: cada tela confere com a imagem; o aviso de pasta compartilhada aparece; "Continuar" só ativa com a escolha feita.
- **0.2-03 Formato da pasta.** Ler e escrever notas no formato de `04-armazenamento-e-seguranca.md` (D69): nome do arquivo a partir do título, front matter com `id`, campos desconhecidos preservados, nota sem front matter aceita, arquivos desconhecidos intocados.
  Aceite: uma pasta de exemplo do Obsidian é lida sem mudar nenhum arquivo; o que o DoNote grava abre no Obsidian.
- **0.2-04 Cópia local.** Baixar a pasta para `com.donote.desktop/notas/`, com progresso; abrir o app mostra a cópia local na hora, mesmo sem internet; gravação atômica.
  Aceite: com a rede desligada, o app abre e mostra as notas; derrubar o app no meio de uma gravação não corrompe a cópia.
- **0.2-05 Tela provisória da lista.** Lista simples de cadernos e notas, só leitura, para o dono conferir que a pasta chegou. Some na v0.3, quando chega a tela principal.
- **0.2-06 Configurações, primeira parte.** Janela de configurações com Conta (`Config-27`): lembrar o login, sair da conta (revoga e pergunta se apaga a cópia local).
  Aceite: cada opção aplica na hora (D31); "Sair da conta" revoga a senha de aplicativo no servidor. Inclui "Trocar pasta…" e só a seção Conta (D74).

**Fora desta entrega.** Editar notas; importação.

**Situação.** Fechada em 31/12/2026 como versão 0.2.0. Demonstração no Mac aprovada pelo dono, com o teste adiado da v0.1 (D70).

**Demonstração.** O dono instala no Mac, entra no Nextcloud, escolhe uma pasta de teste com algumas notas, desliga o Wi-Fi, fecha e abre o app e vê as notas.

**Pronto quando.** Primeiro uso concluído pelo dono em até 5 minutos; a cópia local abre sem internet.

### v0.3 Escrever

**Objetivo.** O dono escreve e organiza notas no Mac, com a certeza de que nada se perde.

**Por que agora.** É o uso principal do app. Junto vêm todas as proteções contra perda de dados, inclusive o conflito mínimo, porque, a partir daqui, há texto do dono na pasta.

- **0.3-00 Número do formato da pasta.** `.donote.json` com o `format_version` (D76), criado antes da primeira gravação; pasta de versão mais nova fica só para leitura.
  Aceite: o DoNote nunca grava numa pasta de formato mais novo nem troca um `.donote.json` existente; pasta de exemplo em `tests/fixtures/pasta-v1/`.
- **0.3-01 Tela principal.** Sem o que ainda não funciona (D77). `App-13` e `App-14`: barra lateral, lista e editor, regras de espaço (`06-ui.md`, seção 1), tema claro e escuro seguindo o sistema, barra de status.
  Aceite: confere com as imagens; a lista sai do layout e vira camada quando falta espaço; lista visível em até 3 s com 1.000 notas de teste.
  Feito em 31/12/2026, com a nota aberta só para leitura até a 0.3-04 (nada do que se digitasse seria guardado). Falta conferir no Mac e no Windows.
- **0.3-02 Cadernos.** Criar, renomear, mover (menu "Mover para…" e arrastar), excluir com notas (diálogo de `Comp-25`), reordenar, contagem; teclado no padrão Tree View. Cadernos são pastas (MOVE e MKCOL no WebDAV).
  Aceite: excluir caderno com notas leva tudo para a lixeira e diz quantas; navegação completa pelo teclado.
  Feito em 31/12/2026, já com a fila de envio (vale sem internet). Falta rodar contra o Nextcloud de teste, no Mac e no Windows. "Nova nota neste caderno" entra na 0.3-03, "Exportar caderno…" na v0.6 e o "Desfazer" na 0.3-08.
- **0.3-03 Notas e editor.** Criar (⌘N), título (renomeia o arquivo), prévia ao vivo com todos os elementos de `Comp-23` menos anexos, partindo da prova 0.1-09, modo leitura (⌘E), duplicar, copiar link, ordenação da lista.
  Aceite: D37 respeitada em todos os elementos; nota de 50 mil caracteres sem atraso.
  Em andamento: a prévia com todos os elementos está pronta (31/12/2026), ainda só para leitura no app. Faltam criar, título, modo leitura, duplicar, copiar link e ordenação.
- **0.3-04 Salvar.** Gravação na cópia local 1 s depois da última tecla e ao trocar de nota ou fechar; envio com `If-Match` ou `If-None-Match`; estados da barra de status de `07-ux.md`; "Salvando…" só depois de 1 s e por no mínimo 500 ms (D36).
  Aceite: testes de cada estado; nenhum PUT sem `If-Match` ou `If-None-Match`.
- **0.3-05 Sem internet.** Alterações ficam pendentes na cópia local e sobem quando a conexão volta; faixa, estados e "Tentar agora" (`07-ux.md`); novas tentativas em 2, 4, 8… até 60 s.
  Aceite: editar sem rede, fechar o app, abrir com rede: tudo sobe, na ordem certa.
- **0.3-06 Conflito mínimo (D14, D51).** 412 vira cópia de conflito com a tag `conflito` e a faixa de `App-20`, ainda sem a comparação lado a lado; verificação periódica (30 s em foco, 2 min em segundo plano); nota aberta sem alteração pendente recarrega mantendo o cursor; nota apagada ou renomeada fora do DoNote.
  Aceite: teste de integração com dois clientes editando a mesma nota: as duas versões existem depois.
- **0.3-07 Lixeira básica.** Mover para a lixeira (`.lixeira/`), restaurar, vista Lixeira só leitura (`App-21`, sem esvaziar).
  Aceite: nota na lixeira some da contagem do caderno e volta ao restaurar.
- **0.3-08 Avisos temporários e Desfazer.** Textos de `07-ux.md`; ⌘Z e menu Editar desfazem mover, lixeira e renomear.
  Aceite: cada aviso com o texto da tabela; um por vez; 6 s com pausa no hover.
- **0.3-09 Menus do app.** Menus de `07-ux.md` com os itens que já funcionam. Item de entrega futura não aparece.
  Aceite: todo item visível funciona e mostra o atalho certo em cada sistema.
- **0.3-10 Canário com a cópia local.** A varredura passa a excluir a cópia local e prova que o texto não aparece em nenhum outro lugar.

**Fora desta entrega.** Busca, tags, anexos, tarefas, histórico, comparação de conflito, importação.

**Demonstração.** O dono escreve três notas no Mac; desliga o Wi-Fi no meio de uma frase e vê "1 alteração aguardando envio"; fecha o app; religa o Wi-Fi; abre e encontra tudo, também no navegador do Nextcloud. O Claude Code simula outro computador editando a mesma nota e mostra a cópia de conflito.

**Depois desta entrega.** O dono pode usar o DoNote no Mac com notas novas ou de teste.

### v0.4 Encontrar

**Objetivo.** O dono acha qualquer nota em segundos, sem tirar as mãos do teclado.

**Por que agora.** Sem busca, o app não aguenta o volume das notas reais que chegam na v0.6.

- **0.4-01 Índice em memória.** Texto completo sem acento e sem maiúsculas, montado a partir da cópia local em segundo plano, com "Indexando 340 de 1.000 notas".
  Aceite: índice pronto em até 30 s com 1.000 notas; teste de que o índice não cria arquivo (Z1).
- **0.4-02 Paleta de comandos (⌘K).** Comandos e notas; vazia, mostra recentes (`App-18`). Abre sem animação pelo atalho (D39).
  Aceite: todo comando dos menus está na paleta; resultados em até 150 ms.
- **0.4-03 Ir para nota (⌘P).** Busca aproximada por título, com "Criar nota “termo”".
  Aceite: letras coincidentes em negrito; ⌘Enter cria.
- **0.4-04 Busca completa (⌘⇧F).** `App-17`: filtros digitáveis viram pílulas, termo marcado, "1 de 3 ocorrências".
  Aceite: cada filtro de `02-funcionalidades.md` tem teste; "financas" encontra "Finanças".
- **0.4-05 Buscar na nota (⌘F).** Faixa de ocorrências com setas; Enter pula sem rolagem suave.
- **0.4-06 Tags.** Campo com autocompletar e normalização; tags na barra lateral e filtro; renomear, mesclar e excluir (diálogos de `Comp-25`).
  Aceite: mesclar e excluir dizem quantas notas mudam; Desfazer funciona.
- **0.4-07 Links entre notas.** `[[` abre a lista; renomear uma nota atualiza os `[[links]]` que apontam para ela; link para nota inexistente oferece criá-la.
- **0.4-08 Seleção múltipla e organização.** ⌘ e Shift clique, ⌘A, arrastar várias, "Mover para…" (⌘⇧M), estado "3 notas selecionadas".
  Aceite: alternativa sem arrastar para todo arrasto (WCAG 2.5.7).
- **0.4-09 Atalhos.** Todos os atalhos de `07-ux.md` das funções que já existem, pela tecla física (D45).
  Aceite: testados num teclado ABNT2 no Windows e no layout brasileiro do macOS.
- **0.4-10 Desempenho.** Gerador de pasta sintética com 1.000 e 5.000 notas.
  Aceite: metas de `03-arquitetura.md` com 1.000 notas; medição registrada com 5.000.

**Demonstração.** Com uma pasta de 1.000 notas de teste, o dono encontra uma nota por uma palavra sem acento, filtra por tag e cria um link entre duas notas.

### v0.5 Anexos

**Objetivo.** Imagens e PDFs dentro das notas.

**Por que agora.** As notas do Obsidian têm imagens.

- **0.5-01 Anexar.** Colar, arrastar e botão Anexar; arquivo vai para `anexos/` com link relativo; "Enviando imagem… 64%"; limite de 50 MB com o texto de erro.
- **0.5-02 Protocolo `donote://`.** Anexos servidos da cópia local (Z4).
  Aceite: teste de que nenhum anexo passa por arquivo temporário.
- **0.5-03 Imagens.** Dentro da nota e em tela cheia, com a animação de elemento compartilhado de `13-movimento.md`.
- **0.5-04 Visualizador de PDF.** `App-22`.
- **0.5-05 Outros arquivos.** Cartão com nome e tamanho; "Salvar uma cópia…" e "Abrir em outro programa".
- **0.5-06 Envio em partes.** Acima de 10 MB, upload em partes do Nextcloud.
  Aceite: limites do servidor do dono conferidos e registrados.
- **0.5-07 Canário com anexos.** O roteiro do canário passa a incluir um PNG e um PDF.

**Demonstração.** O dono cola um print numa nota, anexa um PDF, abre os dois e os encontra em `anexos/` no Nextcloud.

### v0.6 Trazer e levar

**Objetivo.** As notas do Obsidian entram no DoNote sem perda, e qualquer nota pode sair em PDF.

**Por que agora.** É o momento em que o dono passa a usar o DoNote com as notas reais.

- **0.6-01 Trazer as notas do Obsidian.** Como o formato é compatível, a pasta do Obsidian pode ser a própria pasta das notas, ou ser copiada para ela pelo app (seletor de pasta, resumo `Acesso-09`, problemas encontrados, progresso, cancelar). Imagens em outras pastas são copiadas para `anexos/` com os links ajustados; o original não muda.
  Aceite: teste com uma pasta de exemplo do Obsidian e outra exportada do Joplin; os originais não mudam.
- **0.6-02 Ensaio com as notas do dono.** Trazer uma cópia das notas reais para uma pasta de teste.
  Aceite: mesma contagem de notas, anexos e cadernos; 20 notas sorteadas comparadas à mão pelo dono.
- **0.6-03 Exportar e imprimir.** Nota em PDF pela API do WebView (D48) e imprimir (⌘P, D26).
- **0.6-04 Primeiro uso completo.** Passo de importação ligado ao primeiro uso; estado vazio "Pasta nova" com "Trazer notas".

**Demonstração.** O dono traz as notas reais para a pasta definitiva e confere as contagens.

**Antes desta entrega.** O dono mantém a pasta original do Obsidian intacta até o fim da v1.

### v0.7 Dois computadores

**Objetivo.** O dono usa o DoNote também no notebook do trabalho, com as mesmas notas e sem perder nada quando edita nos dois.

**Por que agora.** É a promessa central do produto.

- **0.7-01 Comparar versões em conflito.** `App-20`: duas colunas, "Ficar com esta", "Decidir depois".
- **0.7-02 Cenários de dois computadores.** Testes de integração com dois clientes: edição simultânea; nota movida num e editada no outro; caderno apagado num e com nota nova no outro; caderno renomeado nos dois; alterações pendentes de um computador chegando depois de mudanças do outro; mudanças feitas no Obsidian ou no navegador.
  Aceite: nenhum cenário perde texto.
- **0.7-03 Windows por inteiro.** Barra de título nativa, menus nativos (D33), atalhos Ctrl, instalador NSIS por usuário sem senha de administrador.
- **0.7-04 Instalação no notebook do trabalho.** A TI permite (confirmado em 15/12/2026): instalar, escolher "Computador do trabalho", login não lembrado, abrir a pasta definitiva.

**Demonstração.** O dono edita no Mac e vê no notebook; edita a mesma nota nos dois e resolve o conflito.

**Pronto quando.** O DoNote instalado no notebook do trabalho, com as notas reais.

### v0.8 Tarefas e lembretes

**Objetivo.** Qualquer nota vira tarefa com prazo e lembrete.

**Risco a provar primeiro.** Notificações do sistema com o app sem assinatura da Apple no macOS. Se não funcionarem, levar ao dono a alternativa (lembrete dentro do app, ou assinatura da Apple antes da v1).

- **0.8-01 Tarefa.** Transformar em tarefa e de volta (⌘⇧T), barra de tarefa, concluir (⌘⇧D) com "Tarefa concluída." e Desfazer.
- **0.8-02 Seletor de prazo e lembrete.** `App-15`, com o teclado do calendário.
- **0.8-03 Vista Tarefas.** `App-16`, grupos Vencidas, Hoje, Próximos 7 dias, Sem prazo, Concluídas; a tarefa concluída fica 1,2 s antes de sair (D44); "Nova tarefa" (⌘⇧N); filtros `tarefa:` e `prazo:`.
- **0.8-04 App residente.** Bandeja no Windows e barra de menus no macOS, com o menu do ícone; fechar a janela mantém o app; "Abrir o DoNote ao ligar o computador".
- **0.8-05 Lembretes.** Notificação com o título da nota (D16); clique abre a tarefa.
  Aceite: lembrete dispara com a janela fechada.
- **0.8-06 Lembretes perdidos.** Faixa e diálogo ao abrir o app.

**Demonstração.** O dono cria uma tarefa com lembrete para dali a 2 minutos, fecha a janela e recebe a notificação.

### v0.9 Histórico e lixeira

**Objetivo.** Voltar a uma versão antiga de qualquer nota e manter a lixeira sob controle.

- **0.9-01 Painel de histórico.** `App-19`: versões do Nextcloud, estados de carregando, sem versões e versões desligadas no servidor.
- **0.9-02 Ver e comparar.** Versão em leitura com a faixa e as diferenças em relação à atual.
- **0.9-03 Restaurar e copiar.** Restaurar grava como nova versão (D13), com aviso e Desfazer; copiar o texto de uma versão.
- **0.9-04 Lixeira completa.** Esvaziar e apagar para sempre (diálogos); prazo configurável; anexos sem nenhuma nota apontando para eles.
  Aceite: nada é apagado do servidor sem confirmação, salvo a limpeza do prazo escolhido.

**Demonstração.** O dono restaura uma versão de ontem de uma nota e esvazia a lixeira.

### v0.10 Acabamento

**Objetivo.** Tudo o que foi desenhado está no app, conferido, e o app é usável só pelo teclado e com leitor de tela.

- **0.10-01 Configurações completas.** `Config-27` a `Config-31` sem as opções do cofre e do trancamento, inclusive Aparência (tema, tamanho do texto, largura da coluna, Animações, D41), Editor (mostrar Markdown, verificação ortográfica sem "Adicionar ao dicionário", Z10) e Geral (diagnóstico, versão, licenças).
- **0.10-02 Conferência das telas.** As telas que continuam valendo (`11-telas.md`) lado a lado com as imagens, nos dois temas.
- **0.10-03 Movimento.** Catálogo completo de `13-movimento.md` e modo reduzido, com os testes da seção 9 e os "[verificar na v0.10]".
- **0.10-04 Acessibilidade.** WCAG 2.2 AA (`06-ui.md`, seção 10) com VoiceOver e Narrador; zoom de 200%.
- **0.10-05 Ajuda, estados vazios e textos.** Diálogo de ajuda (Proteção e Atalhos), todos os estados vazios, revisão pelo guia de redação.
- **0.10-06 Modo foco e zoom.** ⌘⇧\ e ⌘+ ⌘− ⌘0.
- **0.10-07 Instaladores finais.** DMG e NSIS com ícone e nome definitivos.

**Demonstração.** O dono percorre um roteiro com todas as telas e faz um dia de uso só pelo teclado.

### v0.11 Auditoria e versão 1.0

**Objetivo.** Provar as metas da seção 1 e publicar a 1.0.

- **0.11-01 Regras Z com evidência.** Teste ou inspeção para cada regra que continua, na tabela de `04-armazenamento-e-seguranca.md`.
- **0.11-02 Canário completo.** Todos os fluxos, inclusive conflito, histórico, importação e exportação.
- **0.11-03 Dependências e licenças.** `cargo audit`, `pnpm audit` e lista de licenças.
- **0.11-04 Desempenho final.** Metas de `03-arquitetura.md` medidas nos dois computadores do dono.
- **0.11-05 Versão candidata.** Publicar `1.0.0-rc.1`; o dono usa uma semana nos dois computadores.
- **0.11-06 Versão 1.0.0.** Corrigir P0 e P1 encontrados; publicar `1.0.0`.

**Pronto quando.** Nenhuma regra sem evidência, nenhuma alteração perdida na semana de uso e o "pode publicar" do dono.

## 5. O que o dono precisa fazer ou decidir, e quando

| Quando | O quê | Situação |
|---|---|---|
| Antes da v0.1 | Informar a versão do Nextcloud dele e liberar uma pasta de testes no servidor | Feito em 15/12/2026: Nextcloud 35.0.4; pasta de testes `DoNote-testes` (nome confirmado em 16/12/2026) |
| Antes da v0.2 | Confirmar os padrões por tipo de computador (D25) | Feito em 15/12/2026; o tempo para trancar saiu com a D65 |
| Fim de cada entrega | Aprovar a demonstração | A cada entrega; sem aprovação, a próxima não começa |
| Antes da v0.6 | Ter acesso à pasta do Obsidian e mantê-la intacta | Pendente; sem isso, a importação real espera |
| Antes da v0.7 | Confirmar se a política de TI do trabalho permite instalar software pessoal | Feito em 15/12/2026: permite |
| Até a v0.10 | Revisar as propostas visuais e de movimento (D31 a D44) | Pendente; sem revisão, seguem as propostas atuais |
| Fim da v0.11 | Aprovar a 1.0 depois da semana de uso | Pendente; sem aprovação, a 1.0 não sai |

## 6. Riscos

| Risco | Chance | Impacto | Quando aparece | Plano |
|---|---|---|---|---|
| O WebView guarda cópias do texto fora da pasta de notas | Baixa | Médio | v0.1 | Prova 0.1-03 e canário desde o início (D68) |
| Prévia ao vivo sem mudar a altura das linhas é difícil no CodeMirror | Baixa (provado na 0.1-09) | Alto | v0.1 | Prova 0.1-09 passou no Chromium e no WebKit (`03-arquitetura.md`); a alternativa "Mostrar sempre o Markdown" como padrão não é necessária |
| A rede do trabalho bloqueia o Nextcloud do dono | Baixa | Alto | v0.7 | A cópia local deixa usar o app sem conexão; as alterações sobem em casa |
| O SmartScreen ou o antivírus do trabalho bloqueia o instalador sem assinatura (a TI permite software pessoal, mas a proteção automática pode barrar) | Baixa | Alto | v0.2 | Testar a instalação no notebook já na v0.2, com uma pasta de teste; se bloquear, levar ao dono a opção de assinatura de código no Windows |
| ETag de pasta não muda no servidor do dono | Baixa | Médio | v0.1 | Verificação periódica com `Depth: 1`, mais pesada, só em `notes/` |
| Notificações não funcionam com o app sem assinatura no macOS | Média | Médio | v0.8 | Prova no início da v0.8; alternativas para o dono |
| Mudança feita no Obsidian ou no navegador quebra a sincronização (nomes, pastas, front matter) | Média | Médio | v0.3 e v0.7 | Testes com uma pasta de exemplo do Obsidian; arquivos desconhecidos nunca são alterados (D69) |
| Desempenho cai com muitas notas | Baixa | Médio | v0.4 | Medição com 5.000 notas; índice de busca guardado na cópia local, se preciso |
| O escopo cresce com ideias novas | Alta | Médio | Sempre | Tudo fora do escopo vai para `docs/backlog.md` e é decidido com o dono no fim da entrega |

## 7. Depois da v1

Em ordem de prioridade, a confirmar com o dono depois da 1.0:

1. Assinatura e notarização da Apple, para o app abrir sem passar por Privacidade e Segurança.
2. Importar arquivos JEX do Joplin.
3. Certificado autoassinado com fixação na primeira conexão.
4. Fórmulas (KaTeX) e diagramas (Mermaid).
5. Criptografia de ponta a ponta, se o dono mudar de ideia (o código da 0.1-08 está no PR #4).
