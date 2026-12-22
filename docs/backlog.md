# Backlog

Ideias e defeitos que ficaram fora do escopo da entrega em andamento. O Claude Code acrescenta; o dono decide no fim de cada entrega o que entra na próxima, o que fica para depois da v1 e o que sai (`09-plano.md`, seção 3). Prioridades P0 a P3: `14-versoes.md`, seção 8.

| Data | Tipo | Prioridade | Descrição | Origem | Decisão do dono |
|---|---|---|---|---|---|
| 17/12/2026 | Teste | P2 | Teste manual da 0.1-05 no Mac adiado: instalar o `.dmg`, entrar com "Lembrar o login" desligado, conferir "DoNote (macOS)" no Nextcloud e o cancelamento do acesso ao fechar com ⌘Q. O canário do macOS continua obrigatório no CI (regra 8) | 0.1-05 | Adiado pelo dono (17/12/2026); fazer até a demonstração da v0.1 |
| 22/12/2026 | Ideia | P3 | Mensagem própria para certificado vencido ou de outro endereço no servidor do dono, que hoje aparece como "rede insegura" (D18). O núcleo já sabe separar os casos (`rustls` diz se o certificado venceu, é de outro nome ou não tem autoridade conhecida); falta o texto em `07-ux.md` e a decisão do dono | 0.1-07 | |
