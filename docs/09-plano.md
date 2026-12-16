# 09. Plano de desenvolvimento

Este plano diz o que construir, em que ordem e quando cada parte está pronta. Substitui o antigo roteiro. O Claude Code executa; o dono aprova o início e o fim de cada entrega. Numeração das versões, changelog e publicação: `14-versoes.md`.

## 1. O resultado da v1

**Problema.** O dono quer as mesmas notas pessoais no Mac e no notebook Windows do trabalho, sem que nenhuma fique legível no disco do notebook. Os apps que ele conhece guardam as notas em claro no computador.

**Resultado esperado.** O dono usa o DoNote todos os dias nos dois computadores, com as notas que hoje estão no Obsidian, sem texto legível no notebook do trabalho e sem perder uma linha.

| Métrica | Meta | Como medir | Entrega que prova |
|---|---|---|---|
| Texto de nota legível no disco | Zero | Teste do canário em toda versão; busca manual de trechos de notas reais no notebook depois de uma semana de uso | v0.11 |
| Alterações perdidas | Zero | Testes de fila (D28) e de conflito; anotação do dono durante a versão candidata | v0.7 e v0.11 |
| Do desbloqueio até a lista visível | Até 3 s com 1.000 notas | Teste de desempenho com cofre sintético | v0.4 e v0.11 |
| Abrir nota / resultados da busca | Até 100 ms / até 150 ms | Mesmo teste | v0.4 |
| Primeiro uso | Concluído pelo dono sozinho em até 5 minutos | Demonstração | v0.2 |
| Migração | Todas as notas, imagens e cadernos do Obsidian no cofre | Contagem antes e depois; 20 notas comparadas à mão | v0.6 |
| Adoção | Duas semanas de uso diário nos dois computadores sem voltar a outro app | Relato do dono | 1.0.0 |

## 2. Como a ordem foi decidida

1. **Risco primeiro.** O que pode inviabilizar o projeto (o WebView gravar em disco, o login, a rede do trabalho, o editor com prévia ao vivo) é provado na v0.1, antes de qualquer tela definitiva.
2. **Os dados ficam seguros antes de qualquer recurso.** Salvar, fila criptografada e conflito mínimo chegam juntos na v0.3. Nenhuma entrega posterior começa com uma falha P0 aberta (`14-versoes.md`, seção 8).
3. **Cada entrega é uma fatia inteira.** Núcleo, interface, textos, animações, testes e documentação da mesma funcionalidade saem juntos, e o dono consegue testar de ponta a ponta. Nada de "a interface vem depois".
4. **Valor na ordem do uso real.** Escrever, encontrar, trazer o que ele já tem, usar nos dois computadores; depois tarefas, histórico e acabamento.
5. **Dependência técnica vence quando conflita com valor.** Anexos vêm antes da importação porque as notas do Obsidian têm imagens.
6. **Uso real aos poucos.** No Mac com notas de teste a partir da v0.3; no Mac com as notas reais a partir da v0.6; no notebook do trabalho só depois do portão de segurança da v0.7 (D52).

### Mapa das entregas

| Versão | Nome | O que o dono passa a conseguir | Tamanho |
|---|---|---|---|
| v0.1 | Fundação | Nada visível: o projeto se prova viável | G |
| v0.2 | Cofre | Criar o cofre, guardar a chave, desbloquear e trancar | M |
| v0.3 | Escrever | Escrever e organizar notas no Mac, com salvamento seguro | GG |
| v0.4 | Encontrar | Achar qualquer nota pelo teclado; tags e links | G |
| v0.5 | Anexos | Imagens e PDFs dentro das notas | M |
| v0.6 | Trazer e levar | Importar as notas do Obsidian; exportar. Passa a usar no Mac com notas reais | M |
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

**Por que agora.** Se o WebView gravar conteúdo no disco de um jeito que não se desliga, ou se a prévia ao vivo não for possível sem mexer na altura das linhas, o projeto muda de forma. Melhor saber antes de construir telas.

- **0.1-01 Esqueleto do app.** Tauri 2, React, TypeScript e Vite, na estrutura de pastas do `CLAUDE.md`. CI no GitHub Actions gerando instaladores para macOS (Apple Silicon e Intel) e Windows x64. Script `pnpm release:version`, `CHANGELOG.md` e `docs/backlog.md`.
  Aceite: o CI gera os instaladores; o app abre a janela "DoNote" com webview anônima, CSP restrita, fontes empacotadas, DevTools desligado em release, menu de contexto padrão desligado e atalhos do navegador desligados (D46).
- **0.1-02 Teste do canário.** Tela provisória que mostra e edita um texto canário só na memória; varredura das pastas de `04-cofre-e-seguranca.md` no macOS e no Windows, em CI.
  Aceite: o canário passa nos dois sistemas; um teste de controle que grava o canário de propósito num arquivo reprova.
- **0.1-03 O que o WebView grava.** Investigar e documentar o que o WebView2 e o WKWebView gravam em modo anônimo; desligar relatórios de falha (Z6); proteção contra captura de tela (Z13); cópia protegida na área de transferência (Z9).
  Aceite: `04-cofre-e-seguranca.md` atualizado com o que foi confirmado, desligado ou é impossível. O que não puder ser desligado vira decisão para o dono, com opções.
- **0.1-04 Nextcloud de teste.** `tests/nextcloud/compose.yml` com o Nextcloud 35.0.4, a versão do servidor do dono.
  Aceite: sobe com um comando; o "[verificar]" da imagem em `05-nextcloud-webdav.md` resolvido.
- **0.1-05 Login Flow v2.** Janela anônima, consulta a cada 2 s, keyring, revogação ao sair (`05-nextcloud-webdav.md`).
  Aceite: login e revogação funcionam no Nextcloud de teste e no servidor real do dono (só na pasta de testes), nos dois sistemas; a senha de aplicativo some do Nextcloud depois de revogada.
- **0.1-06 Cliente WebDAV.** PROPFIND (`Depth` 0 e 1), GET, PUT com `If-Match` e `If-None-Match`, MKCOL, DELETE; erros mapeados conforme `05`.
  Aceite: testes de integração para cada operação e cada erro; confirmado no servidor do dono que o ETag da pasta muda quando um arquivo dentro muda (ou registrado o plano alternativo).
- **0.1-07 Redes que inspecionam HTTPS.** Só `webpki-roots`; distinguir "rede insegura" de "sem rede".
  Aceite: com um proxy de inspeção local em teste (por exemplo, mitmproxy com autoridade instalada no sistema), o cliente recusa e devolve o erro "rede insegura"; sem rede, devolve "sem conexão".
- **0.1-08 Criptografia age.** Cifrar e decifrar arquivos; identidade protegida por senha (scrypt).
  Aceite: arquivo cifrado pelo DoNote abre com a ferramenta `age` e vice-versa; o scrypt leva cerca de 1 s no Mac e no Windows pessoal do dono. A medição no notebook do trabalho fica para a 0.7-06 (D56).
- **0.1-09 Prova do editor.** CodeMirror 6 com prévia ao vivo mínima (títulos, ênfases, listas, lista de tarefas). Limite de esforço: uma história; o objetivo é saber se dá, não acabar o editor.
  Aceite: mostrar e esconder marcadores não muda a altura da linha (D37); digitar numa nota de 50 mil caracteres sem atraso perceptível. Se não der, levar ao dono a alternativa "Mostrar sempre o Markdown" como padrão, com prós e contras.

**Fora desta entrega.** Qualquer tela definitiva.

**Demonstração.** O app abre nos dois computadores; o dono entra no Nextcloud dele pelo app; o Claude Code mostra o relatório das provas (o que passou, o que mudou nas diretrizes, o que precisa de decisão).

**Pronto quando.** Canário passando nos dois sistemas; login no servidor real; todos os "[verificar na v0.1]" resolvidos; resultado das provas do editor e das redes registrado.

### v0.2 Cofre

**Objetivo.** O dono cria o cofre no Nextcloud dele, guarda a chave de recuperação, desbloqueia e tranca.

**Por que agora.** Tudo o que vem depois precisa de um cofre aberto, e a senha e a chave são a base da segurança.

- **0.2-01 Configurações locais.** Arquivo do `tauri-plugin-store` só com as chaves permitidas (Z1), com versão (`14-versoes.md`).
  Aceite: teste que recusa gravar qualquer chave fora da lista.
- **0.2-02 Primeiro uso, passos 1 a 5.** Boas-vindas, tipo de computador (D25, com os padrões de `07-ux.md`), servidor, login, pasta do cofre (`Acesso-01` a `Acesso-05`), com os erros de `07-ux.md`.
  Aceite: cada tela confere com a imagem; o aviso de pasta compartilhada aparece; "Continuar" só ativa com a escolha feita.
- **0.2-03 Criar o cofre.** `donote-vault.json`, identidade, `identity.age`, `notebooks.age` com o caderno "Notas", `index.age` vazio; senha (`Acesso-06`, regras D30) e chave de recuperação (`Acesso-07`).
  Aceite: senha curta, vazada ou fraca não passa, com o texto certo; a chave decifra `identity.age` com `age -d`; ninguém avança sem marcar "Guardei a chave…".
- **0.2-04 Desbloquear.** `Acesso-10` e os erros de `Acesso-12`: senha incorreta (com o tremor), sem conexão, rede insegura, cofre alterado (conferência do `recipient`), cofre de versão mais nova.
  Aceite: cada erro com o texto de `07-ux.md`; com o `recipient` adulterado, o app não grava nada.
- **0.2-05 Trancar.** ⌘L, botão do rodapé, inatividade (com "Tranca em 1 min"), bloqueio de tela do sistema, suspensão. Zera a identidade e recarrega a webview, sem animação (D40).
  Aceite: teste de que, no quadro seguinte a ⌘L, não há texto do cofre no DOM; cada gatilho tranca nos dois sistemas.
- **0.2-06 Segundo computador.** Escolher uma pasta que já tem cofre leva ao desbloqueio, sem criar outro.
  Aceite: teste de integração com dois clientes no mesmo cofre.
- **0.2-07 Senha e chave depois do primeiro uso.** Trocar a senha (com a atual ou com a chave), recuperar com a chave (`Acesso-11`), ver a chave de novo (diálogo de `Comp-25`).
  Aceite: trocar a senha altera só `identity.age`.
- **0.2-08 Configurações, primeira parte.** Janela de configurações com Conta e Segurança no que já existe (`Config-27`, `Config-28`): lembrar o login, sair da conta (revoga), trancar após, trancar ao bloquear a tela, esconder em capturas, limpar a área de transferência.
  Aceite: cada opção aplica na hora (D31); "Sair da conta" revoga a senha de aplicativo no servidor.

**Fora desta entrega.** Notas e cadernos visíveis; importação (o passo 8 do primeiro uso leva a um estado provisório "Cofre criado").

**Demonstração.** O dono cria o cofre real no Mac, guarda a chave no gerenciador de senhas, tranca e desbloqueia. O fluxo de segundo computador é demonstrado no notebook do trabalho com um cofre de teste: a TI permite a instalação, e D52 só impede notas reais lá antes da v0.7.

**Pronto quando.** Cofre criado pelo DoNote abre com `age -d` e a chave de recuperação; primeiro uso concluído pelo dono em até 5 minutos.

### v0.3 Escrever

**Objetivo.** O dono escreve e organiza notas no Mac, com a certeza de que nada se perde.

**Por que agora.** É o uso principal do app. Junto vêm todas as proteções contra perda de dados, inclusive o conflito mínimo, porque, a partir daqui, há texto do dono no cofre.

- **0.3-01 Carregar o cofre.** `notebooks.age` e `index.age` primeiro; depois PROPFIND em `notes/` e download só do que mudou (`03-arquitetura.md`).
  Aceite: lista visível em até 3 s com 1.000 notas de teste.
- **0.3-02 Tela principal.** `App-13` e `App-14`: barra lateral, lista e editor, regras de espaço (`06-ui.md`, seção 1), tema claro e escuro seguindo o sistema, barra de status.
  Aceite: confere com as imagens; a lista sai do layout e vira camada quando falta espaço.
- **0.3-03 Cadernos.** Criar, renomear, mover (menu "Mover para…" e arrastar), excluir com notas (diálogo de `Comp-25`), reordenar, contagem; teclado no padrão Tree View.
  Aceite: excluir caderno com notas leva tudo para a lixeira e diz quantas; navegação completa pelo teclado.
- **0.3-04 Notas e editor.** Criar (⌘N), título, prévia ao vivo com todos os elementos de `Comp-23` menos anexos, modo leitura (⌘E), duplicar, copiar link, ordenação da lista.
  Aceite: D37 respeitada em todos os elementos; nota de 50 mil caracteres sem atraso.
- **0.3-05 Salvar.** Envio 1 s depois da última tecla e ao trocar de nota, trancar ou fechar; PUT com `If-Match` ou `If-None-Match`; `index.age` no máximo a cada 10 s; estados da barra de status de `07-ux.md`; "Salvando…" só depois de 1 s e por no mínimo 500 ms (D36).
  Aceite: testes de cada estado; nenhum PUT sem `If-Match` ou `If-None-Match`.
- **0.3-06 Fila criptografada (D28).** Memória e disco, gravação atômica, ordem de criação, a mais nova substitui a anterior, envio com o cofre trancado, retomada ao abrir, fila de outro cofre.
  Aceite: cada arquivo da fila decifra para o conteúdo da nota; a pasta `outbox/` fica vazia depois do envio; derrubar o app no meio da gravação não corrompe a fila.
- **0.3-07 Sem rede e rede insegura.** Faixas, estados e "Tentar agora" (`07-ux.md`); novas tentativas em 2, 4, 8… até 60 s.
  Aceite: com o proxy de inspeção de teste, a faixa "Rede insegura" aparece e as alterações vão para a fila.
- **0.3-08 Conflito mínimo (D14, D51).** PUT com 412 vira cópia de conflito com a tag `conflito` e a faixa de `App-20`, ainda sem a comparação lado a lado; verificação periódica (30 s em foco, 2 min em segundo plano); nota aberta sem alteração pendente recarrega mantendo o cursor; nota apagada em outro computador (404).
  Aceite: teste de integração com dois clientes editando a mesma nota: as duas versões existem depois.
- **0.3-09 Lixeira básica.** Mover para a lixeira, restaurar, vista Lixeira só leitura (`App-21`, sem esvaziar).
  Aceite: nota na lixeira some da contagem do caderno e volta ao restaurar.
- **0.3-10 Avisos temporários e Desfazer.** Textos de `07-ux.md`; ⌘Z e menu Editar desfazem mover, lixeira e renomear.
  Aceite: cada aviso com o texto da tabela; um por vez; 6 s com pausa no hover.
- **0.3-11 Menus do app.** Menus de `07-ux.md` com os itens que já funcionam. Item de entrega futura não aparece.
  Aceite: todo item visível funciona e mostra o atalho certo em cada sistema.

**Fora desta entrega.** Busca, tags, anexos, tarefas, histórico, comparação de conflito, importação.

**Demonstração.** O dono escreve três notas no Mac; desliga o Wi-Fi no meio de uma frase e vê "1 alteração aguardando envio"; fecha o app; religa o Wi-Fi; abre e encontra tudo. O Claude Code simula outro computador editando a mesma nota e mostra a cópia de conflito.

**Depois desta entrega.** O dono pode usar o DoNote no Mac com notas novas ou de teste. As notas do Obsidian continuam onde estão até a v0.6.

### v0.4 Encontrar

**Objetivo.** O dono acha qualquer nota em segundos, sem tirar as mãos do teclado.

**Por que agora.** Sem busca, o app não aguenta o volume das notas reais que chegam na v0.6.

- **0.4-01 Índice em memória.** Texto completo sem acento e sem maiúsculas, montado em segundo plano com "Indexando 340 de 1.000 notas" (Z1: nada no disco).
  Aceite: índice pronto em até 30 s com 1.000 notas; teste de que o índice não cria arquivo.
- **0.4-02 Paleta de comandos (⌘K).** Comandos e notas; vazia, mostra recentes (`App-18`). Abre sem animação pelo atalho (D39).
  Aceite: todo comando dos menus está na paleta; resultados em até 150 ms.
- **0.4-03 Ir para nota (⌘P).** Busca aproximada por título, com "Criar nota “termo”".
  Aceite: letras coincidentes em negrito; ⌘Enter cria.
- **0.4-04 Busca completa (⌘⇧F).** `App-17`: filtros digitáveis viram pílulas, termo marcado, "1 de 3 ocorrências".
  Aceite: cada filtro de `02-funcionalidades.md` tem teste; "financas" encontra "Finanças".
- **0.4-05 Buscar na nota (⌘F).** Faixa de ocorrências com setas; Enter pula sem rolagem suave.
- **0.4-06 Tags.** Campo com autocompletar e normalização; tags na barra lateral e filtro; renomear, mesclar e excluir (diálogos de `Comp-25`).
  Aceite: mesclar e excluir dizem quantas notas mudam; Desfazer funciona.
- **0.4-07 Links entre notas.** `[[` abre a lista; link continua valendo depois de renomear a nota; link para nota inexistente oferece criá-la.
- **0.4-08 Seleção múltipla e organização.** ⌘ e Shift clique, ⌘A, arrastar várias, "Mover para…" (⌘⇧M), estado "3 notas selecionadas".
  Aceite: alternativa sem arrastar para todo arrasto (WCAG 2.5.7).
- **0.4-09 Atalhos.** Todos os atalhos de `07-ux.md` das funções que já existem, pela tecla física (D45).
  Aceite: testados num teclado ABNT2 no Windows e no layout brasileiro do macOS.
- **0.4-10 Desempenho.** Gerador de cofre sintético com 1.000 e 5.000 notas.
  Aceite: metas de `03-arquitetura.md` com 1.000 notas; medição registrada com 5.000.

**Demonstração.** Com um cofre de 1.000 notas de teste, o dono encontra uma nota por uma palavra sem acento, filtra por tag e cria um link entre duas notas.

### v0.5 Anexos

**Objetivo.** Imagens e PDFs dentro das notas, sem arquivo temporário no disco.

**Por que agora.** A importação da v0.6 traz as imagens das notas do Obsidian como anexos.

- **0.5-01 Anexar.** Colar, arrastar e botão Anexar; "Enviando imagem… 64%"; limite de 50 MB com o texto de erro.
- **0.5-02 Protocolo `donote://`.** Anexos servidos da memória (Z4), com o limite de 200 MB em cache.
  Aceite: teste de que nenhum anexo passa por arquivo temporário; os menos usados saem primeiro.
- **0.5-03 Imagens.** Dentro da nota e em tela cheia, com a animação de elemento compartilhado de `13-movimento.md`.
- **0.5-04 Visualizador de PDF.** `App-22`, renderizado da memória.
- **0.5-05 Outros arquivos.** Cartão com nome e tamanho; "Salvar uma cópia…" com o aviso antes do seletor do sistema.
- **0.5-06 Arrastar para fora desligado (Z11).**
- **0.5-07 Envio em partes.** Acima de 10 MB, upload em partes do Nextcloud.
  Aceite: limites do servidor do dono conferidos e registrados.
- **0.5-08 Canário com anexos.** O roteiro do canário passa a incluir um PNG e um PDF.

**Demonstração.** O dono cola um print numa nota, anexa um PDF, abre os dois e confere no Nextcloud que só há arquivos `.age`.

### v0.6 Trazer e levar

**Objetivo.** As notas do Obsidian entram no cofre sem perda, e qualquer nota pode sair do DoNote num formato aberto.

**Por que agora.** É o momento em que o dono passa a usar o DoNote com as notas reais. Exportar vem junto porque garante o princípio 1 (as notas são dele, num formato aberto) antes de ele depender do app.

- **0.6-01 Importar pasta.** Seletor de pasta, resumo (`Acesso-09`), problemas encontrados, conversão (subpastas viram cadernos; tags e datas do front matter; imagens viram anexos; `[[...]]` viram links `note:`), progresso, cancelar. Só lê do disco.
  Aceite: teste com uma pasta de exemplo do Obsidian e outra do Joplin; os originais não mudam.
- **0.6-02 Ensaio com as notas do dono.** Importar uma cópia da exportação real num cofre de teste.
  Aceite: mesma contagem de notas, anexos e cadernos; 20 notas sorteadas comparadas à mão pelo dono.
- **0.6-03 Exportar tudo.** Pasta .md com anexos e links relativos, com o aviso de que grava no computador.
- **0.6-04 Exportar uma nota.** Em .md e em PDF pela API do WebView (D48).
  Aceite: nenhum arquivo temporário criado na geração do PDF.
- **0.6-05 Primeiro uso completo.** Passo 8 ligado à importação; estado vazio "Cofre novo" com "Importar notas".

**Demonstração.** O dono importa as notas reais no cofre definitivo e confere as contagens.

**Antes desta entrega.** O dono tem a exportação do Obsidian e mantém a pasta original intacta até o fim da v1.

### v0.7 Dois computadores

**Objetivo.** O dono usa o DoNote também no notebook do trabalho, com as mesmas notas e sem perder nada quando edita nos dois.

**Por que agora.** É a promessa central do produto. Precisa estar completa e auditada antes dos recursos extras.

- **0.7-01 Comparar versões em conflito.** `App-20`: duas colunas, "Ficar com esta", "Decidir depois".
- **0.7-02 Mesclar cadernos.** `notebooks.age` mesclado por id, com marca de exclusão.
  Aceite: caderno apagado num computador não ressuscita; renomeado nos dois fica com o nome mais recente.
- **0.7-03 Cenários de dois computadores.** Testes de integração com dois clientes: edição simultânea; nota movida num e editada no outro; caderno apagado num e com nota nova no outro; fila de um computador chegando depois de mudanças do outro.
  Aceite: nenhum cenário perde texto.
- **0.7-04 Windows por inteiro.** Barra de título nativa, menus nativos (D33), atalhos Ctrl, instalador NSIS por usuário sem senha de administrador.
- **0.7-05 Portão de segurança.** Canário com todos os fluxos até aqui; evidência de cada regra Z já aplicável; sessão longa num Windows de teste seguida de busca de trechos no disco.
  Aceite: nenhuma ocorrência; tabela de evidências começada em `04-cofre-e-seguranca.md`.
- **0.7-06 Instalação no notebook do trabalho.** A TI permite (confirmado em 15/12/2026): instalar a versão aprovada, escolher "Computador do trabalho", login não lembrado, abrir o cofre definitivo.

**Demonstração.** O dono edita no Mac e vê no notebook; edita a mesma nota nos dois e resolve o conflito; se a rede do trabalho inspecionar HTTPS, vê a faixa e a fila.

**Pronto quando.** Portão de segurança aprovado e o DoNote instalado no notebook do trabalho.

### v0.8 Tarefas e lembretes

**Objetivo.** Qualquer nota vira tarefa com prazo e lembrete.

**Risco a provar primeiro.** Notificações do sistema com o app sem assinatura da Apple no macOS. Se não funcionarem, levar ao dono a alternativa (lembrete dentro do app, ou assinatura da Apple antes da v1).

- **0.8-01 Tarefa.** Transformar em tarefa e de volta (⌘⇧T), barra de tarefa, concluir (⌘⇧D) com "Tarefa concluída." e Desfazer.
- **0.8-02 Seletor de prazo e lembrete.** `App-15`, com o teclado do calendário.
- **0.8-03 Vista Tarefas.** `App-16`, grupos Vencidas, Hoje, Próximos 7 dias, Sem prazo, Concluídas; a tarefa concluída fica 1,2 s antes de sair (D44); "Nova tarefa" (⌘⇧N); filtros `tarefa:` e `prazo:`.
- **0.8-04 App residente.** Bandeja no Windows e barra de menus no macOS, com o menu do ícone; fechar a janela mantém o app; "Abrir o DoNote ao ligar o computador".
- **0.8-05 Lembretes.** Agenda só com horário e id, mantida com o cofre trancado (D23); notificação genérica (Z7); clique abre a tarefa, pedindo a senha se trancado; opção de mostrar o título com aviso.
  Aceite: lembrete dispara com o cofre trancado; o canário cobre o histórico de notificações.
- **0.8-06 Lembretes perdidos.** Faixa e diálogo depois do desbloqueio.

**Demonstração.** O dono cria uma tarefa com lembrete para dali a 2 minutos, tranca o cofre e recebe a notificação sem o título.

### v0.9 Histórico e lixeira

**Objetivo.** Voltar a uma versão antiga de qualquer nota e manter a lixeira sob controle.

- **0.9-01 Painel de histórico.** `App-19`: versões do Nextcloud, estados de carregando, sem versões e versões desligadas no servidor.
- **0.9-02 Ver e comparar.** Versão em leitura com a faixa e as diferenças em relação à atual.
- **0.9-03 Restaurar e copiar.** Restaurar grava como nova versão (D13), com aviso e Desfazer; copiar o texto de uma versão.
- **0.9-04 Lixeira completa.** Esvaziar e apagar para sempre (diálogos); prazo configurável com limpeza depois do desbloqueio; anexos órfãos apagados.
  Aceite: nada é apagado do servidor sem confirmação, salvo a limpeza do prazo escolhido.

**Demonstração.** O dono restaura uma versão de ontem de uma nota e esvazia a lixeira.

### v0.10 Acabamento

**Objetivo.** Tudo o que foi desenhado está no app, conferido, e o app é usável só pelo teclado e com leitor de tela.

- **0.10-01 Configurações completas.** `Config-27` a `Config-31`, inclusive Aparência (tema, tamanho do texto, largura da coluna, Animações, D41), Editor (mostrar Markdown, verificação ortográfica sem "Adicionar ao dicionário", Z10) e Geral (diagnóstico, versão, licenças).
- **0.10-02 Conferência das telas.** As 31 telas lado a lado com as imagens, nos dois temas.
- **0.10-03 Movimento.** Catálogo completo de `13-movimento.md` e modo reduzido, com os testes da seção 9 e os "[verificar na v0.10]".
- **0.10-04 Acessibilidade.** WCAG 2.2 AA (`06-ui.md`, seção 10) com VoiceOver e Narrador; zoom de 200%.
- **0.10-05 Ajuda, estados vazios e textos.** Diálogo de ajuda (Proteção e Atalhos), todos os estados vazios, revisão pelo guia de redação.
- **0.10-06 Modo foco e zoom.** ⌘⇧\ e ⌘+ ⌘− ⌘0.
- **0.10-07 Instaladores finais.** DMG e NSIS com ícone e nome definitivos.

**Demonstração.** O dono percorre um roteiro com as 31 telas e faz um dia de uso só pelo teclado.

### v0.11 Auditoria e versão 1.0

**Objetivo.** Provar as metas da seção 1 e publicar a 1.0.

- **0.11-01 Regras Z1 a Z16 com evidência.** Teste ou inspeção para cada uma, na tabela de `04-cofre-e-seguranca.md`.
- **0.11-02 Canário completo.** Todos os fluxos, inclusive conflito, histórico, importação e exportação.
- **0.11-03 Dependências e licenças.** `cargo audit`, `pnpm audit` e lista de licenças.
- **0.11-04 Desempenho final.** Metas de `03-arquitetura.md` medidas nos dois computadores do dono.
- **0.11-05 Versão candidata.** Publicar `1.0.0-rc.1`; o dono usa uma semana nos dois computadores; depois, busca de trechos de notas reais no disco do notebook com uma ferramenta de busca de texto.
- **0.11-06 Versão 1.0.0.** Corrigir P0 e P1 encontrados; publicar `1.0.0`.

**Pronto quando.** Nenhuma regra sem evidência, nenhum trecho de nota no disco e o "pode publicar" do dono.

## 5. O que o dono precisa fazer ou decidir, e quando

| Quando | O quê | Situação |
|---|---|---|
| Antes da v0.1 | Informar a versão do Nextcloud dele e liberar uma pasta de testes no servidor | Feito em 15/12/2026: Nextcloud 35.0.4; pasta de testes `DoNote-testes` (nome confirmado em 16/12/2026) |
| Antes da v0.2 | Confirmar a senha mínima de 15 caracteres (D30) e os padrões por tipo de computador (D25) | Feito em 15/12/2026: mantidas como estavam |
| Fim de cada entrega | Aprovar a demonstração | A cada entrega; sem aprovação, a próxima não começa |
| Antes da v0.6 | Ter a exportação do Obsidian e manter a pasta original intacta | Pendente; sem isso, a importação real espera |
| Antes da v0.7 | Confirmar se a política de TI do trabalho permite instalar software pessoal | Feito em 15/12/2026: permite |
| Até a v0.10 | Revisar as propostas visuais e de movimento (D31 a D44) | Pendente; sem revisão, seguem as propostas atuais |
| Fim da v0.11 | Aprovar a 1.0 depois da semana de uso | Pendente; sem aprovação, a 1.0 não sai |

## 6. Riscos

| Risco | Chance | Impacto | Quando aparece | Plano |
|---|---|---|---|---|
| O WebView grava no disco algo que não se desliga | Média | Muito alto | v0.1 | Prova 0.1-03 e canário desde o início; se acontecer, parar e levar opções ao dono |
| Prévia ao vivo sem mudar a altura das linhas é difícil no CodeMirror | Média | Alto | v0.1 | Prova 0.1-09; alternativa: "Mostrar sempre o Markdown" como padrão |
| A rede do trabalho inspeciona HTTPS e o DoNote não conecta lá | Alta | Médio | v0.7 | Previsto: faixa e fila (D18, D28); a cópia completa (D29) resolve depois da v1 |
| O SmartScreen ou o antivírus do trabalho bloqueia o instalador sem assinatura (a TI permite software pessoal, mas a proteção automática pode barrar) | Baixa | Alto | v0.2 (primeira instalação no notebook) | Testar a instalação já na v0.2, com cofre de teste; se bloquear, levar ao dono a opção de assinatura de código no Windows |
| ETag de pasta não muda no servidor do dono | Baixa | Médio | v0.1 | Verificação periódica com `Depth: 1`, mais pesada, só em `notes/` |
| Notificações não funcionam com o app sem assinatura no macOS | Média | Médio | v0.8 | Prova no início da v0.8; alternativas para o dono |
| A crate `age` muda de forma incompatível | Baixa | Alto | Qualquer atualização | Versão exata fixada; testes de interoperabilidade com a ferramenta `age` |
| Desempenho cai com muitas notas | Baixa | Médio | v0.4 | Medição com 5.000 notas; índice criptografado no servidor fica para depois da v1 |
| O escopo cresce com ideias novas | Alta | Médio | Sempre | Tudo fora do escopo vai para `docs/backlog.md` e é decidido com o dono no fim da entrega |
| Memória virtual do Windows copia notas para o disco | Alta | Médio | Sempre | Limite assumido e explicado na ajuda (`04-cofre-e-seguranca.md`) |

## 7. Depois da v1

Em ordem de prioridade, a confirmar com o dono depois da 1.0:

1. Cópia criptografada completa do cofre (D29, `10-futuro-copia-offline.md`), versão MINOR.
2. Assinatura e notarização da Apple, para o app abrir sem o "clique direito, Abrir".
3. Trocar a chave de recuperação, recifrando o cofre.
4. Importar arquivos JEX do Joplin.
5. Certificado autoassinado com fixação na primeira conexão.
6. Fórmulas (KaTeX) e diagramas (Mermaid).
7. Índice de busca criptografado no servidor, se o cofre passar de 5.000 notas.
