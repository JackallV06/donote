# Backlog

Ideias e defeitos que ficaram fora do escopo da entrega em andamento. O Claude Code acrescenta; o dono decide no fim de cada entrega o que entra na próxima, o que fica para depois da v1 e o que sai (`09-plano.md`, seção 3). Prioridades P0 a P3: `14-versoes.md`, seção 8.

| Data | Tipo | Prioridade | Descrição | Origem | Decisão do dono |
|---|---|---|---|---|---|
| 17/12/2026 | Teste | P2 | Teste manual da 0.1-05 no Mac adiado: instalar o `.dmg`, entrar com "Lembrar o login" desligado, conferir "DoNote (macOS)" no Nextcloud e o cancelamento do acesso ao fechar com ⌘Q. O canário do macOS continua obrigatório no CI (regra 8) | 0.1-05 | Adiado pelo dono (17/12/2026); em 23/12/2026 levado para a demonstração da v0.2 (D70) |
| 22/12/2026 | Ideia | P3 | Mensagem própria para certificado vencido ou de outro endereço no servidor do dono. Com a D67, o caso geral vira "certificado inválido" (texto proposto em `07-ux.md`); o núcleo já sabe separar vencido, de outro nome e sem autoridade conhecida | 0.1-07 | |
| 22/12/2026 | Tarefa | P1 | Levar a D67 ao código: confiar nas autoridades do sistema (por exemplo, `rustls-platform-verifier`) em vez de só `webpki-roots`; inverter o teste com o mitmproxy (agora o DoNote tem de conectar); renomear "rede insegura" para "certificado inválido" | D67 | Feito em 22/12/2026 |
| 22/12/2026 | Decisão | P2 | Textos novos marcados "[texto proposto na D65, a confirmar pelo dono]" em `07-ux.md` e o formato da pasta (D69, proposta) precisam do "sim" do dono antes da v0.2 | D65, D69 | Aprovados pelo dono (22/12/2026) |
