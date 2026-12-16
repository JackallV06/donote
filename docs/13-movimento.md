# 13. Movimento

Este documento substitui a antiga seção 6 de `06-ui.md`. Diz o que anima, como, em quanto tempo e o que fica parado. Há duas referências executáveis:

- `docs/telas/movimento/prototipo.html`: a tela principal com todas as animações deste documento. Abra no navegador; tem câmera lenta (×5), modo reduzido e tema.
- `docs/telas/movimento/motion.css`: o CSS de referência. Vai para `src/styles/motion.css` sem mudar nenhum valor.

Quando implementar: cada entrega de `09-plano.md` implementa as animações dos componentes que cria; a v0.10 confere o catálogo inteiro. Regra para o Claude Code: só existe a animação que está no catálogo da seção 4. Elemento sem linha no catálogo fica sem animação até o dono decidir (é a regra 7 do `CLAUDE.md` aplicada ao movimento).

## 1. Para que o movimento serve aqui

O movimento mostra o que mudou e de onde veio, e confirma que uma ação pegou. Cinco perguntas decidem cada caso, nesta ordem:

1. Quantas vezes por dia a pessoa faz isso? Ação de alta frequência não anima (seção 3).
2. A ação veio de um atalho de teclado repetido? Atalho é sinal de pressa: a paleta aberta por ⌘K aparece no mesmo quadro.
3. Algo aparece, some ou muda de lugar? Entra desacelerando e sai acelerando, e a saída é mais curta que a entrada.
4. Dá para fazer só com `transform` e `opacity`? Se não, procure outro jeito antes de usar uma exceção da seção 6.
5. Com movimento reduzido, a informação continua na tela? Texto, ícone ou cor têm de dizer o mesmo que o movimento.

## 2. Tempos e curvas

| Token | Valor | Uso |
|---|---|---|
| `--d-micro` | 100 ms | hover, pressionar, troca de cor, dica, saída de menu e de popover |
| `--d-fast` | 150 ms | entrada de menu e popover, interruptor, marca da tarefa, saída de diálogo e de aviso temporário |
| `--d-base` | 200 ms | diálogo, aviso temporário, faixa, item que sai da lista, controle segmentado |
| `--d-slow` | 260 ms | painel lateral, barra lateral, modo foco, passos do primeiro uso, imagem em tela cheia, barra de progresso |
| `--d-decay` | 900 ms | destaque de fundo que se apaga (item novo, item que voltou, destino de link) |

| Curva | Valor | Uso |
|---|---|---|
| `--e-enter` | `cubic-bezier(.16, 1, .3, 1)` | tudo que entra ou aparece |
| `--e-exit` | `cubic-bezier(.4, 0, 1, 1)` | tudo que sai ou some |
| `--e-move` | `cubic-bezier(.65, 0, .35, 1)` | algo que já está na tela e muda de lugar ou de tamanho |
| `ease` | | hover e troca de cor |
| `linear` | | indicador giratório |

Nenhuma animação disparada pela pessoa passa de 260 ms. Duas exceções: o destaque que se apaga (900 ms, não segura nada nem esconde nada) e o tremor da senha errada (400 ms, acontece raramente). Os valores ficam no limite baixo da faixa que a pesquisa recomenda porque o DoNote é ferramenta de uso diário e contínuo (fontes em `12-pesquisa.md`).

## 3. O que nunca anima

- Digitar, mover o cursor, selecionar texto, rolar com roda ou trackpad.
- Os marcadores do live preview aparecendo e sumindo (e sem mudar a altura da linha, D37).
- Trocar de nota (clique ou setas), de caderno, de vista (Todas as notas, Tarefas, Lixeira) e de seção nas Configurações.
- Setas na lista e na árvore, Tab, e o anel de foco.
- Expandir e recolher caderno: os filhos aparecem e somem de uma vez (só a seta gira, ver catálogo).
- Paleta de comandos e Ir para nota abertas ou fechadas por atalho (⌘K, ⌘P, Esc), e a lista de resultados filtrando enquanto se digita.
- Buscar na nota: Enter e ⇧Enter pulam para o próximo resultado sem rolagem suave.
- Abrir o app: a primeira tela aparece pronta, sem entradas em cascata.
- Abrir a janela de Configurações (a animação de janela é do sistema operacional).
- Trancar o cofre (seção 5, regra 8).

## 4. Catálogo

"Reduzido" é o comportamento com movimento reduzido (seção 7). Durações sem curva indicada usam `--e-enter` na entrada e `--e-exit` na saída.

### Resposta ao toque

| Elemento | Quando | O que acontece | Entrada | Saída | Reduzido |
|---|---|---|---|---|---|
| Botões, itens de lista, de menu e de navegação | hover | cor de fundo | 100 ms `ease` | 100 ms `ease` | igual |
| Botão e botão de ícone | pressionar | escala 0,97 | 100 ms | 100 ms | sem escala |
| Dica (tooltip) | 600 ms de hover | opacidade | 100 ms | some no mesmo quadro | igual |
| Dica (tooltip) | foco do teclado, ou outra dica fechada há menos de 300 ms | aparece no mesmo quadro, sem atraso | 0 | 0 | igual |

### Camadas

| Elemento | Quando | O que acontece | Entrada | Saída | Reduzido |
|---|---|---|---|---|---|
| Menu suspenso, popover (prazo, etiquetas, filtros) | abrir | opacidade e escala de 0,96 para 1, a partir do gatilho | 150 ms | 100 ms, só opacidade | só opacidade, 100 ms |
| Menu de contexto | abrir | igual, a partir do ponto do clique | 150 ms | 100 ms | só opacidade, 100 ms |
| Submenu | abrir | opacidade | 100 ms | 100 ms | igual |
| Paleta e Ir para nota | pelo botão Buscar da barra lateral | opacidade, 4 px de cima e escala 0,98 | 150 ms | some no mesmo quadro ao executar ou com Esc; esmaece 100 ms ao clicar fora | só opacidade |
| Diálogo | abrir | fundo esmaece; caixa com opacidade e escala de 0,96 para 1, do centro | 200 ms | 150 ms, caixa vai a 0,98 | só opacidade |
| Aviso temporário | aparecer | opacidade e 8 px de baixo | 200 ms | 150 ms, 4 px para baixo | só opacidade |
| Aviso temporário | um novo substitui o atual | o atual some no mesmo quadro; o novo entra | 200 ms | 0 | só opacidade |
| Faixa (rede inspecionada, alterações na fila, conflito, cofre de outro computador) | aparecer | altura cresce de 0 e o conteúdo abaixo desce junto; opacidade | 200 ms `--e-move` | 150 ms | o espaço abre de uma vez; só opacidade |
| Painel lateral (histórico, informações) | abrir | painel: opacidade e 24 px da direita; a coluna do editor se acomoda (View Transition) | 260 ms | 200 ms, 16 px para a direita | só opacidade |
| Lista em sobreposição (janela estreita, D34) | abrir | opacidade e 12 px da esquerda; fundo esmaece | 200 ms | 150 ms | só opacidade |

### Layout (View Transitions)

| Elemento | Quando | O que acontece | Entrada | Saída | Reduzido |
|---|---|---|---|---|---|
| Barra lateral | ⌘\ ou menu Visualizar | a barra esmaece e anda 24 px para a esquerda; lista e editor ocupam o espaço | 260 ms | 200 ms | esmaecimento cruzado, 100 ms |
| Modo foco | ⌘⇧\ ou Esc | barra lateral e lista esmaecem; a coluna do editor vai até o centro | 260 ms `--e-move` | 260 ms `--e-move` | esmaecimento cruzado, 100 ms |
| Tema | trocar (Configurações, paleta ou sistema) | a janela inteira faz esmaecimento cruzado | 250 ms | | 100 ms |
| Imagem da nota | clicar | a imagem cresce do lugar dela até o centro; fundo esmaece | 260 ms | 200 ms, volta ao lugar | esmaecimento cruzado, 100 ms |

### Listas e árvore

| Elemento | Quando | O que acontece | Entrada | Saída | Reduzido |
|---|---|---|---|---|---|
| Nota nova (⌘N, botão +) | criar | nada desliza; o item novo começa com fundo `--accent-soft` que se apaga | 900 ms `ease` | | igual (cor não é movimento) |
| Item que sai da lista (Lixeira, movido, filtrado) | sair | o item esmaece e anda 8 px para a esquerda; os de baixo sobem (FLIP) | | 100 ms + 200 ms `--e-move` | some e os de baixo sobem de uma vez |
| Item que volta (Desfazer) | voltar | reaparece no lugar, com o destaque que se apaga | 900 ms | | igual |
| Caderno de destino na barra lateral | depois de mover | destaque que se apaga na linha; o contador troca no mesmo quadro | 900 ms | | igual |
| Seta do caderno | expandir e recolher | gira 90° | 150 ms `--e-move` | 150 ms | troca de posição sem girar |
| Item arrastado (nota para caderno, caderno na árvore) | arrastar | acompanha o ponteiro sem atraso, com sombra; alvo válido realça no mesmo quadro | 0 | solto fora de alvo: volta à origem em 200 ms `--e-move` | volta no mesmo quadro |

### Tarefas

| Elemento | Quando | O que acontece | Entrada | Saída | Reduzido |
|---|---|---|---|---|---|
| Caixa da tarefa | marcar | a cor preenche (150 ms); a marca é desenhada (150 ms); a caixa cresce 8% e volta (200 ms) | 200 ms | desmarcar: cor e marca somem em 100 ms | cor e marca, sem crescer e sem desenhar |
| Texto da tarefa | marcar | o risco cresce da esquerda para a direita; a cor vai para `--text-muted` | 200 ms | desmarcar: 150 ms | risco aparece de uma vez |
| Item na vista Tarefas | marcar | fica no lugar por 1,2 s (clicar de novo desmarca, sem aviso); depois sai como item que sai da lista e o contador de Concluídas muda | 1,2 s de espera | 100 ms + 200 ms | sai sem deslizar depois de 1,2 s |

Dentro da nota, a linha da tarefa marcada fica onde está.

### Estado e progresso

| Elemento | Quando | O que acontece | Entrada | Saída | Reduzido |
|---|---|---|---|---|---|
| Texto da barra de status | mudar | esmaecimento cruzado; a contagem ("há 3 s") muda sem animação | 150 ms | | igual |
| "Salvando…" | envio passa de 1 s | aparece e fica no mínimo 500 ms, mesmo que o envio termine antes | 150 ms | | igual |
| Ícone de salvo | envio termina | a nuvem fica parada; a marca dentro dela é desenhada | 200 ms | | marca aparece de uma vez |
| Indicador giratório | 300 ms depois do início | gira | 700 ms por volta, `linear` | | 1,4 s por volta (é essencial, só fica mais lento) |
| Barra de progresso | avançar | o preenchimento cresce até o novo valor (`scaleX`) | 260 ms | | salta para o valor |
| Botão Copiar do bloco de código | copiar | o ícone troca para a marca por esmaecimento | 150 ms | volta depois de 1,5 s | igual |

### Acesso e primeiro uso

| Elemento | Quando | O que acontece | Entrada | Saída | Reduzido |
|---|---|---|---|---|---|
| Desbloqueio | senha errada | o cartão treme na horizontal (8, −7, 4, −2 px); "Senha incorreta. Confira se o Caps Lock está ligado." aparece sob o campo; o campo é limpo e continua focado; dá para digitar durante o tremor | 400 ms `--e-move` | | sem tremor; mensagem e borda `--danger` |
| Desbloqueio | senha certa | a tela de desbloqueio esmaece e o app aparece por baixo | 200 ms | | igual |
| Trancar (⌘L, inatividade, bloqueio de tela do sistema, suspensão) | trancar | o conteúdo some no mesmo quadro e a tela de desbloqueio aparece pronta | 0 | 0 | igual |
| Primeiro uso | Continuar | o cartão atual sai 16 px para a esquerda e esmaece; o próximo entra 16 px da direita; o segmento do indicador preenche da esquerda | 260 ms | 150 ms | só opacidade, 100 ms |
| Primeiro uso | Voltar | igual, na direção oposta | 260 ms | 150 ms | só opacidade, 100 ms |
| Entrar no Nextcloud (Acesso-04) | senha de app recebida | o indicador giratório vira uma marca desenhada; o passo avança sozinho 600 ms depois | 200 ms | | marca aparece de uma vez |

### Rolagem e controles

| Elemento | Quando | O que acontece | Entrada | Saída | Reduzido |
|---|---|---|---|---|---|
| Ir para título, link para nota ou âncora, resultado da busca completa | pular | rolagem suave até o alvo e destaque que se apaga nele | rolagem do sistema + 900 ms | | rolagem instantânea; destaque igual |
| Interruptor | ligar e desligar | a bolinha desliza; a cor do trilho muda | 150 ms `--e-move` | 150 ms | só a cor |
| Controle segmentado | trocar | o fundo da opção escolhida desliza até ela | 200 ms `--e-move` | | troca de uma vez |
| Rádio e caixa nas Configurações | marcar | cor e anel, sem crescer | 150 ms | 100 ms | igual |
| Etiqueta adicionada à nota | adicionar | opacidade e escala de 0,96 para 1 | 150 ms | remover: 100 ms, só opacidade | só opacidade |

## 5. Regras para todas as animações

1. Nada espera a animação. Foco, dado salvo e comando executado acontecem no primeiro quadro; a animação acompanha. Nenhum controle fica desativado ou com `pointer-events: none` por causa de animação, salvo o próprio elemento que está saindo.
2. Animação interrompível. O que vai e volta rápido (hover, interruptor, painel aberto e fechado em seguida) usa `transition`, que retoma de onde está. `@keyframes` só para elemento que monta ou desmonta (`data-state` do Radix).
3. Origem certa. Menu e popover crescem a partir do gatilho; menu de contexto, do ponto do clique; diálogo, do centro da janela.
4. Saída mais curta que a entrada, sempre.
5. Só `transform` e `opacity`, salvo a lista da seção 6. Nunca `transition: all`.
6. O movimento nunca é o único sinal. O tremor vem com "Senha incorreta."; a marca da tarefa vem com risco e cor; o salvo vem com texto.
7. Nada se move sozinho: sem pulsar, sem esqueleto animado, sem carrossel, sem paralaxe, sem entrada em cascata, sem efeito de mola. O único passar do ponto do app é o crescimento de 8% da caixa da tarefa.
8. Trancar não anima. Nenhum quadro intermediário pode mostrar conteúdo de nota depois do pedido para trancar. Pelo mesmo motivo, uma View Transition em andamento é cancelada (`skipTransition()`) antes de trancar.
9. `will-change` só enquanto a animação roda, nunca fixo no CSS.
10. O tremor horizontal significa "senha recusada" e só aparece nesse caso. Nada mais no app treme.

## 6. Exceções a "só transform e opacity"

| Propriedade | Onde | Por que é aceitável |
|---|---|---|
| `background-color`, `color`, `border-color`, `box-shadow` | hover, seleção, interruptor, rádio, campo em foco, destaque que se apaga | elementos pequenos; só pintura, sem layout |
| `grid-template-rows` | faixas | bloco pequeno e raro; o que está abaixo precisa descer junto |
| `background-size` | risco da tarefa | uma linha de texto |
| `stroke-dashoffset` | marca da tarefa, marca do salvo, marca do Login Flow | ícone de 16 px |
| `width` | fundo que desliza no controle segmentado | elemento de posição absoluta; não empurra nada |

Painel lateral, barra lateral e modo foco mudam a largura das colunas. A largura não é animada: o layout muda de uma vez e a View Transition anima as fotos das colunas entre a posição antiga e a nova.

## 7. Movimento reduzido

- Liga quando o sistema pede (`prefers-reduced-motion: reduce`: no macOS, Acessibilidade > Tela > Reduzir movimento; no Windows, Acessibilidade > Efeitos visuais > Efeitos de animação desligado [verificar se o WebView2 repassa]) ou quando a pessoa escolhe "Reduzidas" em Configurações > Aparência > Animações (`Config-29`). A opção do app existe para quem quer menos movimento só no DoNote.
- O app escreve `data-motion="reduced"` no `<html>`. Todo o CSS de movimento obedece a esse atributo, e não à media query diretamente, para haver uma fonte só.
- Some: deslocamento, escala, giro, tremor, desenho de traço, rolagem suave.
- Vira esmaecimento de 100 ms `linear`: entradas e saídas de camadas, passos do primeiro uso, View Transitions.
- Fica como está: mudanças de cor e destaques que se apagam (a WCAG não conta cor e opacidade como movimento), indicador giratório (mais lento) e barra de progresso (salta para o valor).

## 8. Como implementar

- `src/styles/motion.css`: cópia de `docs/telas/movimento/motion.css` (tokens, quadros-chave, classes de estado). Os nomes de classe podem mudar para casar com os componentes; os valores não.
- `src/lib/motion.ts`:
  - `useMotionPreference()`: junta a media query (com `change` escutado) e a configuração; escreve `data-motion` no `<html>`; expõe `reduced`.
  - `withViewTransition(update)`: se `document.startViewTransition` não existir, chama `update()` e pronto; senão, `document.startViewTransition(() => flushSync(update))`. O app funciona igual sem View Transitions, só sem a transição. Com movimento reduzido a função é a mesma: o CSS tira os `view-transition-name` e sobra o esmaecimento cruzado da janela, em 100 ms.
  - `flip(container, mutate)`: mede as linhas visíveis, aplica a mudança, mede de novo e anima a diferença com `element.animate()` (só `transform`, 200 ms, `--e-move`). Na lista virtualizada (TanStack Virtual) só as linhas renderizadas animam.
  - `highlight(el)`: aplica o destaque que se apaga e o remove em `animationend`.
  - `DURATIONS` e `EASINGS`: os mesmos valores do `motion.css`, para as animações feitas em TypeScript (FLIP). Um teste unitário lê o `motion.css` e falha se os números divergirem. As esperas de comportamento (600 ms da dica, 1 s do "Salvando…", 500 ms mínimos, 1,2 s da tarefa, 1,5 s do Copiar) ficam em `src/lib/timing.ts` e não mudam com a câmera lenta.
- Radix: entradas e saídas por `data-state="open" | "closed"` com `@keyframes`; o Radix mantém o elemento montado até a animação de saída terminar. `transform-origin` com as variáveis do próprio Radix (`--radix-dropdown-menu-content-transform-origin`, `--radix-popover-content-transform-origin`, `--radix-context-menu-content-transform-origin`).
- `view-transition-name`: `dn-side` (barra lateral), `dn-list` (lista), `dn-editor` (fundo da coluna do editor), `dn-article` (área de rolagem da nota), `dn-tools` (botões à direita da barra de ferramentas), `dn-statusr` (lado direito da barra de status), `dn-panel` (painel lateral) e `dn-img`, posto só na imagem clicada durante a transição e retirado em seguida. Texto e botões têm nome próprio porque mudam de lugar sem mudar de tamanho; assim deslizam em vez de esticar. As fotos de `dn-editor` e `dn-list` usam `object-fit: none` ancorado no canto superior esquerdo, e a de `dn-article` ancorada no centro (a coluna de texto é centralizada), para nada esticar. A barra lateral anda só 24 px porque a foto da transição não é cortada pela janela.
- Durante uma View Transition, cliques e teclas continuam indo para o documento (regra 1 da seção 5) [verificar no WebView2 e no WKWebView na v0.10].
- Câmera lenta: em build de desenvolvimento, ⌘⌥⇧M (Ctrl+Alt+Shift+M) multiplica `--k` por 5. Não existe em release.
- Sem biblioteca de animação (Motion, AutoAnimate, GSAP, Lottie). CSS e Web Animations API cobrem o catálogo (D43).
- View Transitions de mesmo documento existem no Chromium (WebView2) e no WebKit a partir do Safari 18. No macOS, o WKWebView segue a versão do Safari instalada; em versões anteriores o app cai no caminho sem transição [verificar a versão mínima do macOS na v0.1 e registrar em `14-versoes.md`].

## 9. Testes

- Playwright com `reducedMotion: 'reduce'`: depois de abrir menu, diálogo, painel e marcar tarefa, `document.getAnimations()` só contém animações de opacidade ou cor.
- Para cada ação da seção 3 (trocar de nota, setas, ⌘K, ⌘P, Esc, digitar, ⌘L): logo depois da ação, `document.getAnimations().length === 0`.
- Durante o roteiro do protótipo, nenhuma animação passa de 260 ms, salvo `dn-highlight`, `dn-shake` e `dn-spin`.
- Trancar: no quadro seguinte a ⌘L, nenhum texto de nota está no DOM.
- Manual, nas duas plataformas (DevTools do WebView2 no Windows, Web Inspector do Safari no macOS): 60 quadros por segundo nas animações do catálogo num computador comum; nenhuma etapa de layout dentro de animação, salvo as exceções da seção 6.

## 10. Exemplos que serviram de modelo

- Raycast: o lançador abre e fecha sem animação porque é usado centenas de vezes por dia. Origem da regra da paleta por atalho.
- Things 3: a tarefa marcada continua um instante na lista antes de sair, o que dá tempo de desmarcar sem procurar um "Desfazer". Origem da espera de 1,2 s.
- macOS: o tremor da janela de login é o sinal consagrado de senha recusada. Por isso o DoNote usa o tremor só aí.
- Radix e Base UI: popovers que crescem a partir do gatilho.
- Fluent 2 e Material: saída acelerada e mais curta que a entrada.
