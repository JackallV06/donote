# Registro de decisões

Status possíveis: **decidido pelo dono** (só muda com autorização dele), **proposta** (escolha técnica do Claude; pode ser revista com justificativa), **pendente** (aguarda resposta do dono).

| # | Decisão | Status | Motivo |
|---|---|---|---|
| D01 | Notas em Markdown com metadados em YAML (front matter), um arquivo por nota | Decidido pelo dono (15/12/2026) | Escolheu "pastas e .md comuns" em vez do formato do Joplin. Com D05, os arquivos ficam cifrados e com nomes aleatórios, mas o conteúdo decifrado continua sendo Markdown comum |
| D02 | Nenhuma nota legível no computador, em nenhum dos dois; arquivos do cofre criptografados podem ficar no disco | Decidido pelo dono (15/12/2026; revisto no mesmo dia) | Evitar que anotações pessoais fiquem legíveis no computador do trabalho. A revisão permite a fila criptografada (D28) e a cópia completa futura (D29) |
| D03 | Recursos da v1 além de cadernos, tags e busca: anexos, tarefas com prazo e lembrete, histórico de versões, criptografia de ponta a ponta | Decidido pelo dono (15/12/2026) | |
| D04 | Editor com prévia ao vivo, como no Obsidian | Decidido pelo dono (15/12/2026) | |
| D05 | Criptografar tudo, inclusive títulos, nomes de arquivos e nomes de cadernos | Decidido pelo dono (15/12/2026); ocultar nomes é proposta | O dono escolheu "criptografar tudo" sabendo que as notas deixam de ser legíveis fora do DoNote. Nomes de arquivo com o título vazariam o conteúdo |
| D06 | Tauri 2 com React e TypeScript | Proposta | App leve; núcleo em Rust com controle de disco e memória; webview anônima. Electron avaliado e descartado (`03-arquitetura.md`) |
| D07 | Mesmo comportamento nos dois computadores na v1; acesso às notas sem servidor fica para a cópia criptografada completa (D29) | Proposta | Um comportamento só é mais simples de construir e testar |
| D08 | Criptografia age: identidade X25519 do cofre protegida por senha (scrypt); a chave de recuperação é a própria identidade | Proposta | Formato aberto, recuperável com a ferramenta `age`; trocar a senha não exige recifrar as notas |
| D09 | Ids UUID v4 | Proposta | UUID v7 embute a data de criação no nome do arquivo |
| D10 | Tags só nos metadados, não como `#tag` no texto | Proposta | Igual ao Joplin; evita confusão com títulos Markdown (`#`) |
| D11 | Sem editor lado a lado; existe modo leitura (⌘E) | Proposta | A prévia ao vivo cobre o caso de uso |
| D12 | Login pelo Login Flow v2, numa janela anônima do app | Proposta | Senha de aplicativo própria e revogável; sem sessão do Nextcloud salva no navegador do computador do trabalho |
| D13 | Histórico pelas versões do Nextcloud; restaurar salva o conteúdo antigo como nova versão | Proposta | Não duplica o que o servidor já faz; mantém um único fluxo de salvamento |
| D14 | Conflito nunca sobrescreve: a versão local vira uma cópia de conflito | Proposta | Princípio "nada se perde sem aviso" |
| D15 | Anexos de até 50 MB | Proposta | Tudo fica na memória; arquivos maiores pesariam no notebook do trabalho |
| D16 | Notificações de lembrete com texto genérico; título opcional, desligado | Proposta | Windows e macOS guardam o histórico de notificações em disco |
| D17 | Proteção contra captura de tela ligada por padrão | Decidido pelo dono (15/12/2026) | Efeito colateral: o DoNote some em capturas de tela e em compartilhamentos de tela (Teams, Zoom), inclusive os que o próprio dono fizer |
| D18 | Conexão só com certificados de autoridades públicas; o DoNote recusa redes que inspecionam HTTPS e avisa o usuário. Sem opção para liberar | Decidido pelo dono (15/12/2026) | Protege a senha de aplicativo, mas pode impedir o uso do DoNote na rede do trabalho. Alternativa: aceitar as autoridades do sistema e depender só da criptografia das notas, expondo a senha de aplicativo ao equipamento de inspeção |
| D19 | Sem conta separada no Nextcloud: o DoNote usa a conta principal do dono, com senha de aplicativo própria e revogável | Decidido pelo dono (15/12/2026) | A senha de aplicativo dá acesso à conta inteira; numa conta dedicada, só aos arquivos cifrados |
| D20 | Logs só em memória em release | Proposta | Política zero disco |
| D21 | Layout da direção A; tema claro com a paleta "Papel e musgo" e tema escuro com a paleta "Noturna" (da direção B) | Decidido pelo dono (15/12/2026) | Telas finais em `docs/telas/` e no canvas https://claude.ai/artifact/S3sxP9UMheBhoePaDzbYkq |
| D22 | Código em inglês; interface e documentação em português do Brasil | Proposta | |
| D23 | App residente na bandeja ou barra de menus para os lembretes; agenda de lembretes (só horário e id) mantida em memória com o cofre trancado | Proposta | Lembretes precisam do app em execução |
| D24 | ⌘K abre a paleta de comandos; inserir link é ⌘⇧K | Proposta | Convenção atual de apps de produtividade; difere do Joplin |
| D25 | Primeira execução pergunta se o computador é pessoal ou de trabalho e ajusta os padrões (lembrar login, tempo para trancar) | Decidido pelo dono (15/12/2026) | Mesmo app, padrões diferentes para o Mac e para o notebook do trabalho |
| D26 | Impressão desligada na v1; exportar PDF com aviso | Proposta | O sistema grava a fila de impressão em disco |
| D27 | Lixeira apaga itens com mais de 30 dias (prazo configurável: 7, 30, 90 dias ou nunca) | Proposta | Paridade com o Joplin |
| D28 | Alterações que não puderam ser enviadas (rede que inspeciona HTTPS, sem rede, servidor fora do ar) ficam guardadas criptografadas em disco e são enviadas numa rede segura; apagadas após o envio | Decidido pelo dono (15/12/2026); estender a sem rede e servidor fora do ar é proposta | Arquivos cifrados com age são ilegíveis sem a senha do cofre. Também elimina a perda de texto se o app fechar ou travar sem conexão |
| D29 | Cópia criptografada completa do cofre, para abrir as notas sem acesso ao servidor | Futuro, plano aprovado pelo dono (15/12/2026) | Plano em `docs/10-futuro-copia-offline.md` |
| D30 | Senha do cofre com no mínimo 15 caracteres, sem regras de composição, conferida contra lista de senhas vazadas, colar permitido | Decidido pelo dono (15/12/2026) | NIST SP 800-63B rev. 4 (`12-pesquisa.md`); a senha do cofre é o único fator que protege as notas |
| D31 | Configurações em janela própria, cinco seções, mudanças aplicadas na hora (sem botão Salvar), reabre na última seção | Proposta | Apple HIG (Settings), Microsoft (app settings), NN/g (interruptores) |
| D32 | Ordem dos botões igual no macOS e no Windows: ação principal à direita, Cancelar à esquerda dela | Proposta | Um comportamento só nos dois computadores do dono |
| D33 | Barra de menus nativa também no Windows, com os mesmos menus do macOS | Proposta | Descoberta dos comandos e dos atalhos nos dois sistemas |
| D34 | Quando falta largura, a lista de notas sai do layout e vira camada sobre o editor; o editor nunca fica com menos de 560 px | Proposta | Coluna de texto legível; painel de histórico sem espremer o editor |
| D35 | Avisos temporários só para ações reversíveis, 6 s, um por vez, com "Desfazer" também em ⌘Z | Proposta | Acessibilidade de avisos temporários (`12-pesquisa.md`) |
| D36 | "Salvando…" só aparece se o envio passar de 1 s | Proposta | Limites de tempo de resposta (NN/g); evita a barra piscando a cada tecla |
| D37 | Prévia ao vivo sem mudança de altura de linha ao mostrar marcadores | Proposta | Principal reclamação dos usuários do modo equivalente do Obsidian |
| D38 | Escala de movimento: 100, 150, 200 e 260 ms; entrada desacelera, saída acelera e é mais curta; nenhuma animação disparada pela pessoa passa de 260 ms (substitui os valores antigos de `06-ui.md`) | Proposta | NN/g, Material, Fluent, Atlassian (`12-pesquisa.md`); app de uso contínuo fica no limite baixo da faixa |
| D39 | Ações de alta frequência e atalhos repetidos não animam: trocar de nota, setas, paleta por ⌘K e ⌘P, digitar | Proposta | Animação em ação repetida centenas de vezes por dia faz o app parecer lento (Emil Kowalski; Raycast) |
| D40 | Trancar o cofre não anima: o conteúdo some no mesmo quadro | Proposta | Segurança: nenhum quadro intermediário mostra nota depois do pedido para trancar |
| D41 | Configuração "Animações" em Aparência: Seguir o sistema (padrão) ou Reduzidas | Proposta | WCAG 2.3.3 aceita a preferência do sistema ou uma opção do próprio app; com ela, dá para reduzir só no DoNote |
| D42 | Mudanças de layout (barra lateral, painel, modo foco, tema, imagem) com View Transitions; sem suporte, a mudança é instantânea | Proposta | Anima colunas sem animar largura; Chromium (WebView2) e WebKit do Safari 18 em diante |
| D43 | Sem biblioteca de animação: CSS e Web Animations API | Proposta | O catálogo inteiro cabe em CSS e num FLIP de 40 linhas; menos dependências |
| D44 | Tarefa concluída na vista Tarefas fica 1,2 s no lugar antes de sair | Proposta | Dá tempo de desmarcar sem procurar o Desfazer (modelo do Things 3) |
| D45 | Atalhos reconhecidos pela tecla física (`KeyboardEvent.code`), testados no teclado ABNT2 | Proposta | O dono usa teclado brasileiro; pelo caractere, atalhos com \\, números e Shift mudariam de tecla |
| D46 | Atalhos do próprio navegador embutido desligados (imprimir, salvar página, recarregar, buscar do navegador) | Proposta | Imprimir e salvar página gravariam conteúdo no disco por fora do app (Z12) |
| D47 | Versionamento semântico; antes da v1, cada entrega do plano é uma versão 0.x; commits no padrão Conventional Commits; versão publicada nunca é substituída | Proposta | `14-versoes.md`; changelog e histórico rastreáveis para o dono |
| D48 | Exportar PDF pela API de PDF do WebView, sem passar pela fila de impressão do sistema | Proposta | A fila de impressão grava em disco (D26); a API do WebView grava só no arquivo escolhido |
| D49 | Migração do formato do cofre só com confirmação do dono, depois de avisar que os dois computadores precisam estar atualizados; cofre de versão mais nova não abre | Proposta | O cofre é compartilhado por dois computadores que podem estar em versões diferentes |
| D50 | Sem atualização automática nem verificação de versão nova na v1 | Proposta | O app não fala com nenhum servidor além do Nextcloud; atualização manual pelo GitHub Releases |
| D51 | Ordem de construção: salvamento, fila criptografada e conflito mínimo (cópia de conflito) chegam juntos, antes de qualquer outro recurso; importação antes de tarefas e histórico | Proposta | Princípio "nada se perde sem aviso"; o roteiro antigo deixava conflitos para depois do uso nos dois computadores |
| D52 | O DoNote só vai para o notebook do trabalho depois do portão de segurança da v0.7 | Proposta | O notebook do trabalho é o motivo do projeto; o canário e a revisão das regras Z vêm antes de qualquer nota real lá |
| D53 | Ordem de precedência quando documentos divergem: decisões do dono, regras de segurança, textos das diretrizes, telas, protótipo de movimento | Proposta | `06-ui.md` e `11-telas.md` davam regras diferentes; agora há uma só, no `CLAUDE.md` |
| D54 | Identificador do app: `com.donote.desktop` | Decidido pelo dono (15/12/2026) | Neutro: a pasta de dados no notebook do trabalho não revela o usuário do GitHub. Não muda depois (define a pasta de dados e o nome no keyring) |
| D55 | O Nextcloud de teste em Docker roda só no GitHub Actions, não no computador de desenvolvimento | Decidido pelo dono (15/12/2026) | Evita instalar o Docker Desktop. Custo: testes de integração mais lentos (cada rodada no CI) |
| D56 | Na v0.1, nada roda no notebook do trabalho; a medição do scrypt "no notebook" (0.1-08) passa para a v0.7 (0.7-06). Os testes de Windows da v0.1 usam o computador Windows pessoal do dono | Proposta | Divergência: `09-plano.md` pedia a medição no notebook, mas o `CLAUDE.md` proíbe qualquer versão lá antes da v0.7 (D52); vale o `CLAUDE.md` (D53). O mesmo ponto volta na v0.2 (demonstração e risco do SmartScreen falam em instalar no notebook) e será levado ao dono no plano da v0.2 |
| D60 | Login Flow v2: o DoNote só aceita a página de login e o endereço de consulta no mesmo endereço (protocolo, servidor e porta) que o usuário digitou; o token nunca vai para outro lugar. A janela de login aceita qualquer site `https://` (para login único da empresa), nunca `http://` ou arquivo | Proposta | Se o Nextcloud estiver configurado com outro endereço público, o login falha com "Algo deu errado" e o caso precisa de ajuste. Conferir no servidor do dono (0.1-05) |
| D61 | Na v0.1, uma tela provisória de login (campo do endereço, "Lembrar o login", "Entrar", "Sair da conta") prova o Login Flow no servidor do dono. Usa os textos de `07-ux.md`; textos sem definição nas diretrizes ("Endereço do Nextcloud", "O DoNote só se conecta por https://.", "Não foi possível guardar o login neste computador.", "Algo deu errado. Tente de novo.") valem só nela e saem na v0.2 (Acesso-03 e Acesso-04) | Proposta | Regra 7 do `CLAUDE.md`: a v0.1 não tem telas definitivas, mas a demonstração pede que o dono entre no Nextcloud pelo app |
| D57 | No Windows, o núcleo bloqueia os despejos de memória do Crashpad do WebView2: antes de o navegador iniciar, troca as pastas `reports` e `attachments` por arquivos vazios; apaga qualquer `.dmp` ao abrir e ao fechar; se o bloqueio falhar, o app não abre | Proposta | Medido na 0.1-03: sem isso, uma falha da página grava a memória com o texto da nota; o WebView2 não tem opção para desligar o Crashpad e os parâmetros do Chromium não funcionam |
| D58 | Toda cópia do app passa pelo núcleo, com as marcas que excluem o texto do histórico e da nuvem (Windows) e dos gerenciadores de área de transferência (macOS); recortar só remove o texto depois da cópia confirmada | Proposta | Z9 e regra 5 |
| D59 | Tipos do IPC gerados pelo `tauri-specta` 2.0.0-rc.30, versão fixada: não existe versão estável para o Tauri 2 | Proposta | O `CLAUDE.md` pede o `tauri-specta`; a versão RC é a única compatível. O CI reprova tipos desatualizados |
| D62 | Repositório sem dado pessoal do dono: nos documentos ele é "o dono"; nome, profissão e preferências ficam em `CLAUDE.local.md`, que não é versionado; commits só com o e-mail noreply do GitHub | Decidido pelo dono (16/12/2026) | Permite tornar o repositório público sem expor quem o usa. Vale também para commits, PRs, issues e notas de release |

## Versões das dependências

Agora em `14-versoes.md`, seção 9.
