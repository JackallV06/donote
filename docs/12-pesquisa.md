# Pesquisa de boas práticas de UI e UX

Pesquisa feita em 15/12/2026 para fundamentar `06-ui.md`, `07-ux.md`, `11-telas.md` e `13-movimento.md`. Cada linha diz o que a fonte recomenda e onde isso entrou no DoNote.

| Tema | O que a fonte recomenda | Onde entrou |
|---|---|---|
| Heurísticas de usabilidade (Nielsen Norman Group) | Manter o usuário informado sobre o estado do sistema, com retorno rápido; falar a língua do usuário; oferecer saída e desfazer; prevenir erros com bons padrões; reconhecer em vez de lembrar | Barra de status sempre visível; glossário sem jargão; "Desfazer" para ações reversíveis; paleta de comandos e atalhos visíveis nos menus |
| Limites de tempo de resposta (NN/g) | 0,1 s parece instantâneo; até 1 s mantém o fluxo de pensamento; até 10 s mantém a atenção, e acima disso é preciso mostrar progresso | Tabela "Tempo de resposta" em `07-ux.md`; regras de carregamento em `06-ui.md` |
| Mensagens de erro (NN/g) | Visíveis e perto do problema; linguagem comum; descrever o problema com precisão; dizer como resolver; não culpar o usuário; não mostrar erro antes de o erro acontecer | Tabela de erros; validação de campos só ao sair do campo ou enviar |
| Diálogos de confirmação (NN/g) | Confirmar só ações com consequência séria, sobretudo as que não se desfazem; não confirmar ações rotineiras; ser específico; preferir desfazer | Regra 3 de `07-ux.md`; botões que dizem o resultado ("Apagar 3 notas") |
| Interruptores vs. caixas (NN/g, Apple) | Interruptor aplica na hora, sem "Salvar"; caixa de seleção para escolhas confirmadas depois | Configurações sem botão Salvar; interruptor só onde o efeito é imediato |
| Configurações no macOS (Apple HIG) | Abrir por ⌘, a partir do menu do app; janela própria com seções; título da janela com o nome da seção; reabrir na última seção usada; minimizar e maximizar desativados | Janela de configurações (`06-ui.md`, seção 9; `11-telas.md`) |
| Configurações no Windows (Microsoft) | Poucas configurações com bons padrões; a mudança aparece na hora; comandos do uso diário não ficam nas configurações; seção "Sobre" | Cinco seções enxutas; "Sobre" em Geral; ações do dia a dia ficam na paleta e nos menus |
| Atalhos de teclado (Apple HIG) | Respeitar os atalhos padrão do sistema e não reaproveitá-los; atalhos próprios só para ações frequentes; mostrar atalhos nos menus | Regra 9 de `07-ux.md`; exceção registrada para ⌘P (impressão desligada) |
| Nomes de comandos (NN/g) | Verbo + objeto; nomes curtos e consistentes; reticências quando o comando pede mais informação | Guia de redação e regras de botões |
| Paleta de comandos (VS Code, Superhuman, SaaSFrame) | Abrir por ⌘K; mostrar recentes e ações comuns antes de digitar; agrupar por tipo; mostrar o atalho ao lado do comando; ensinar as teclas no rodapé; todo comando também como item de menu e atalho | App-18 e especificação da paleta |
| Árvore acessível (WAI-ARIA APG, MDN) | Navegação por setas, não por Tab; foco gerenciado em todos os itens; papéis `tree` e `treeitem` com nome acessível | Teclado da árvore em `07-ux.md`; papéis em `06-ui.md` |
| WCAG 2.2 (W3C) | Alvo de clique de pelo menos 24 × 24 px; foco não escondido por outras camadas; alternativa a arrastar; ajuda no mesmo lugar; não exigir digitação de memória na autenticação (permitir colar) | Seção de acessibilidade de `06-ui.md` |
| Avisos temporários (Red Hat, GOV.UK, Chrome) | Anunciar por região `aria-live` educada; não usar para informação essencial; conteúdo e ações também disponíveis fora do aviso | Avisos só para ações reversíveis; "Desfazer" também em ⌘Z |
| Salvamento automático (padrões de produtos SaaS) | O estado do salvamento precisa estar sempre visível; "Salvando… / Salvo" sem piscar a cada tecla; avisar sobre o que não foi salvo | Estados da barra de status; "Salvando…" só acima de 1 s |
| Estados vazios (NN/g) | Explicar por que está vazio, ensinar a função e oferecer o caminho direto para a ação principal | Tabela de estados vazios |
| Tema escuro (Material, Apple, Toptal) | Evitar preto puro e branco puro; reduzir saturação dos destaques; usar camadas de cinza para profundidade | Paleta "Noturna" em ardósia azulada, texto `#E4E7EC`, destaque azul-claro dessaturado |
| Senhas (NIST SP 800-63B rev. 4, de 2025) | Priorizar comprimento: mínimo de 15 caracteres quando a senha é o único fator; proibido impor regras de composição; conferir contra listas de senhas vazadas; sem troca periódica, dicas ou perguntas secretas | Regras da senha do cofre e D30, retiradas pela D65 (22/12/2026); fica como referência |
| Mostrar senha (Nielsen, Schneier, estudo CCS 2024) | Mascarar por padrão e oferecer a opção de mostrar, com as palavras "Mostrar" e "Ocultar" | Campo de senha com "Mostrar" |
| Prévia ao vivo (documentação e fórum do Obsidian) | A sintaxe aparece só onde está o cursor; usuários reclamam quando mostrar ou esconder os marcadores desloca linhas e faz o cursor pular | Regra de prévia ao vivo sem mudança de altura de linha (`07-ux.md`, Comp-23) |
| Duração de animações (NN/g) | A maioria entre 100 e 500 ms, conforme a complexidade e a distância percorrida; quanto mais frequente a animação, mais curta e sutil | Escala de 100 a 260 ms (`13-movimento.md`, seção 2; D38) |
| Entrada e saída (Material; Atlassian) | Quem sai acelera e leva um pouco menos de tempo; saída mais curta, mais rápida e menos dramática que a entrada | Curvas `--e-enter` e `--e-exit`; saídas 50 a 100 ms mais curtas |
| Frequência decide se anima (Emil Kowalski) | Atalhos e paleta de comandos, usados centenas de vezes por dia, não animam (o Raycast não anima); animações de interface abaixo de 300 ms; `transition` retoma de onde está, `@keyframes` recomeça do zero | `13-movimento.md`, seção 3 e regra 2 da seção 5; D39 |
| Movimento disparado por interação (WCAG 2.3.3) | Respeitar a preferência de reduzir movimento e tirar o que não é essencial; animação essencial pode ficar | `13-movimento.md`, seção 7; opção em Aparência (D41) |
| Animação que não bloqueia (Workday Canvas) | A interface responde à pessoa mesmo no meio de uma animação | Regra 1 da seção 5 de `13-movimento.md` |
| Indicador de ocupado (SAP Fiori) | Tempo mínimo de 500 ms na tela para não piscar | "Salvando…" fica no mínimo 500 ms |
| Desempenho de animação (web.dev) | Animar `transform` e `opacity`; evitar propriedades que recalculam layout | Seção 6 de `13-movimento.md` (exceções listadas) |
| Animação de componentes (Radix) | Entradas e saídas por `data-state`, com o elemento montado até a saída terminar; origem a partir do gatilho | Seção 8 de `13-movimento.md` |
| View Transitions (MDN) | Transição entre dois estados do DOM com fotos animadas por pseudo-elementos | Barra lateral, painel, modo foco, tema e imagem (D42) |

## Fontes

- Nielsen Norman Group, "10 Usability Heuristics for User Interface Design": https://www.nngroup.com/articles/ten-usability-heuristics/
- Nielsen Norman Group, "Response Times: The 3 Important Limits": https://www.nngroup.com/articles/response-times-3-important-limits/
- Nielsen Norman Group, "Error-Message Guidelines": https://www.nngroup.com/articles/error-message-guidelines/
- Nielsen Norman Group, "Hostile Patterns in Error Messages": https://www.nngroup.com/articles/hostile-error-messages/
- Nielsen Norman Group, "Confirmation Dialogs Can Prevent User Errors": https://www.nngroup.com/articles/confirmation-dialog/
- Nielsen Norman Group, "Toggle-Switch Guidelines": https://www.nngroup.com/articles/toggle-switch-guidelines/
- Nielsen Norman Group, "UI Copy: UX Guidelines for Command Names and Keyboard Shortcuts": https://www.nngroup.com/articles/ui-copy/
- Nielsen Norman Group, "Designing Empty States in Complex Applications": https://www.nngroup.com/articles/empty-state-interface-design/
- Apple Human Interface Guidelines, Settings: https://developer.apple.com/design/human-interface-guidelines/settings
- Apple Human Interface Guidelines, Keyboards: https://developer.apple.com/design/human-interface-guidelines/keyboards
- Apple Human Interface Guidelines, Toggles: https://developer.apple.com/design/human-interface-guidelines/toggles
- Apple Human Interface Guidelines, Dark Mode: https://developer.apple.com/design/human-interface-guidelines/dark-mode
- Microsoft, "Guidelines for app settings": https://learn.microsoft.com/en-us/windows/apps/design/app-settings/guidelines-for-app-settings
- W3C, "What's New in WCAG 2.2": https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/
- W3C WAI-ARIA Authoring Practices, Tree View Pattern: https://www.w3.org/WAI/ARIA/apg/patterns/treeview/
- MDN, ARIA tree role: https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/tree_role
- NIST SP 800-63B-4, Passwords: https://pages.nist.gov/800-63-4/sp800-63b/passwords
- Visual Studio Code, Command Palette UX guidelines: https://code.visualstudio.com/api/ux-guidelines/command-palette
- Superhuman, "How to build a remarkable command palette": https://blog.superhuman.com/how-to-build-a-remarkable-command-palette/
- SaaSFrame, "Command Palette and Search Modal UX": https://www.saasframe.io/blog/saas-search-modal-ux-examples
- Red Hat Design System, acessibilidade de alertas e avisos temporários: https://ux.redhat.com/patterns/alert/accessibility/
- GOV.UK Home Office, notificações acessíveis: https://design.homeoffice.gov.uk/accessibility/interactivity/notifications
- Toptal, "Dark UI Design": https://www.toptal.com/designers/ui/dark-ui-design
- Obsidian Help, "Edit and read": https://obsidian.md/help/edit-and-read
- Hu et al., "Unmasking the Security and Usability of Password Masking" (CCS 2024): https://authenticationresearch.cc.gatech.edu/masking.html
- Nielsen Norman Group, "Executing UX Animations: Duration and Motion Characteristics": https://www.nngroup.com/articles/animation-duration/
- Material Design, Motion: movement e duration & easing: https://m1.material.io/motion/movement.html e https://m3.material.io/styles/motion/easing-and-duration
- Atlassian Design System, "Applying motion": https://atlassian.design/foundations/motion/applying-motion
- Emil Kowalski, padrões de animação: https://github.com/emilkowalski/skills
- W3C, Understanding SC 2.3.3 Animation from Interactions: https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions
- Workday Canvas, Motion tokens: https://canvas.workday.com/tokens/motion
- SAP Fiori, Timing: https://www.sap.com/design-system/fiori-design-web/v1-145/foundations/interaction/timing
- Radix Primitives, Animation: https://www.radix-ui.com/primitives/docs/guides/animation
- MDN, View Transition API: https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API
- web.dev, "How to create high-performance CSS animations": https://web.dev/articles/animations-guide
- Apple Human Interface Guidelines, Motion: https://developer.apple.com/design/human-interface-guidelines/motion
- Fluent 2, Motion: https://fluent2.microsoft.design/motion
- Versionamento Semântico 2.0.0: https://semver.org/lang/pt-BR/
- Keep a Changelog: https://keepachangelog.com/pt-BR/1.1.0/
- Conventional Commits: https://www.conventionalcommits.org/pt-br/v1.0.0/
