# Plano futuro: cópia criptografada completa do cofre (D29)

Fora da v1. Implementar só quando o dono pedir, depois que a fila criptografada de alterações (D28) estiver em uso. Sai como versão MINOR (por exemplo, 1.1.0), porque não muda o formato do cofre (`14-versoes.md`).

## Problema

Hoje, se o DoNote abre numa rede que inspeciona HTTPS (ou sem internet), não há o que mostrar: as notas só existem no Nextcloud. A fila de alterações (D28) só cobre o caso em que o app abriu numa rede segura e depois perdeu o acesso.

## Proposta

Uma opção por computador, desligada por padrão: **"Guardar uma cópia criptografada do cofre neste computador"**. Ligada, o DoNote mantém no disco um espelho dos arquivos do cofre, exatamente como estão no servidor (mesmos nomes aleatórios, mesmo conteúdo cifrado com age). Sem a senha do cofre, o espelho é ilegível, como o próprio servidor.

O princípio "nada de nota no computador" passa a ser, com a opção ligada, "nada de nota legível no computador". O app deixa isso claro ao ligar a opção.

## Como funciona

**Espelho.** Pasta `<dados do app>/mirror/<id do cofre>/` com a mesma estrutura do cofre (`donote-vault.json`, `identity.age`, `notebooks.age`, `index.age`, `notes/`, `attachments/`) e um `state.json` com o ETag de cada arquivo no último contato com o servidor. Nada é decifrado no disco.

**Com o servidor acessível.** Funciona como na v1. Cada arquivo baixado ou enviado também é gravado no espelho. Anexos entram no espelho só depois de abertos uma vez (opção "incluir todos os anexos" para quem quiser).

**Sem o servidor** (rede insegura, sem internet, servidor fora do ar). O desbloqueio usa `identity.age` do espelho, e as notas são decifradas do espelho para a memória. A barra de status mostra "Sem servidor: cópia de hoje, 14:32". Edições vão para a fila (D28) e para o espelho.

**Na volta do servidor.**
1. Envia a fila na ordem, com `If-Match`.
2. Compara os ETags do servidor com `state.json` e baixa o que mudou em outro computador.
3. Conflitos seguem as regras da v1 (cópia de conflito, nunca sobrescreve).
4. Atualiza `state.json`.

**Apagar o espelho.** Ao desligar a opção, ao sair da conta ou pelo botão "Apagar a cópia deste computador": apaga a pasta inteira. Opção extra: apagar sozinho após N dias sem contato com o servidor (padrão 30).

## Riscos novos e mitigações

| Risco | Mitigação |
|---|---|
| Quem copiar o espelho pode tentar adivinhar a senha do cofre fora do app, sem limite de tentativas | O scrypt torna cada tentativa lenta; ao ligar a opção, o app exige senha com força alta e recomenda trocar a senha se ela for fraca |
| O espelho revela quantidade e tamanho das notas e datas de modificação | Igual ao servidor; documentar na tela da opção |
| Espelho desatualizado leva a mais conflitos | Mostrar a idade da cópia; sincronizar logo na volta do servidor |
| `identity.age` trocado por um invasor no disco | Mesma conferência da chave pública contra `donote-vault.json` guardado no espelho e no servidor; divergência bloqueia o uso |
| Disco cheio | Limite de tamanho configurável; anexos são os primeiros a sair |

## Etapas

1. **Espelho somente leitura com servidor acessível:** gravar no espelho o que é baixado; teste de que cada arquivo é idêntico ao do servidor.
2. **Desbloqueio sem servidor:** abrir o cofre a partir do espelho, em modo leitura.
3. **Edição sem servidor:** edições vão para a fila e para o espelho.
4. **Reconciliação:** envio da fila, download das mudanças, conflitos, `state.json`. Testes de integração com dois clientes e quedas de rede simuladas.
5. **Interface e configurações:** opção por computador com explicação, indicador de idade da cópia, "Apagar a cópia", apagar automático.
6. **Auditoria:** teste do canário com a opção ligada (nenhum texto em claro no espelho), teste de que nada sobra após "Apagar a cópia".

**Pronto quando:** no notebook do trabalho numa rede que inspeciona HTTPS, o dono abre o DoNote, lê e edita notas, e as edições chegam ao Mac depois que o notebook passa por uma rede segura, sem perda e sem texto legível no disco.

## Decisões a tomar quando chegar a hora

- Padrão da opção no Mac pessoal (provavelmente ligada) e no notebook do trabalho.
- Prazo do apagamento automático.
- Se anexos entram todos no espelho ou só os já abertos.
