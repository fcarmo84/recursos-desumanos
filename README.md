# Jogos P2025

A versão ASP.NET para Plesk inclui cinco jogos. Consulta [a atualização e as regras](plesk/JOGOS.md) e executa `python plesk/empacotar.py` para gerar os pacotes. A versão local e o Worker mantêm o jogo de empresa.

# Recursos Desumanos

Jogo em português para jantares de empresa. O moderador partilha a ligação da sala. Basta um telemóvel por participante. A sala continua guardada quando se fecha o navegador.

## Instalação principal em jogos.p2025.pt

Para atualizar o catálogo a partir de docs/questions.js executa primeiro `python plesk/gerar_sql.py`. Segue o [guia Plesk Windows e SQL Server](plesk/LEIA-ME.md). Para gerar o pacote com os ficheiros partilhados de docs, executa `python plesk/empacotar.py` com Python 3. O ZIP é criado um nível acima da pasta do repositório. A configuração real do alojamento nunca é incluída. As instruções de GitHub Pages e Cloudflare abaixo são uma alternativa independente.

## Convites diretos

Ao criar a sala podes indicar 4 a 10 algarismos. Sem escolha, são gerados oito. Se escolheres 1234, o QR contém exatamente `https://fcarmo84.github.io/recursos-desumanos/s1234` na instalação pública. É um exemplo, não uma sala pré-criada. O convite abre diretamente o campo do nome. O número é público e pode ser adivinhado. Prefere o automático e fecha as entradas depois de verificar os nomes.

A página personalizada `docs/404.html` carrega o jogo nas rotas diretas do GitHub Pages. O servidor estático devolve HTTP 404 nessas rotas, mas o navegador apresenta o formulário em JavaScript no próprio endereço. Ao mudar o nome do repositório, atualiza o caminho base nessa página. Os convites antigos com `?sala=` continuam válidos. Ao eliminar uma sala, apenas o número fica reservado para que um convite antigo nunca abra outro jantar.

## Ensaio numa rede local

1. Extrai o projeto. Num computador com Node.js 22 ou 24, abre `iniciar.cmd` no Windows ou executa `node local.js` na pasta do projeto. Não precisas de instalar pacotes.
2. Guarda o código privado indicado no terminal. No computador do apresentador, abre o endereço da rede Wi-Fi mostrado, por exemplo `http://192.168.1.25:8787/`. Evita localhost no convite. Mantém o terminal aberto.
3. Liga um telemóvel à mesma rede e testa o endereço. O router tem de permitir comunicação entre clientes. Usa apenas numa rede privada de confiança, pois este servidor local usa HTTP.
4. Se mudares de rede ou de IP, abre no computador a ligação privada com o novo endereço, mantendo a parte a partir de `/s`. Partilha o novo endereço público da sala.

As salas locais ficam em `.rd`. A versão online usa um armazenamento separado. Não sincronizes esta pasta com o GitHub. O teste `node test.js` cria uma sala temporária isolada, simula 90 entradas e verifica regras, persistência e eliminação.

## Publicação online

O GitHub Pages serve os ficheiros estáticos de `docs`. O Worker gere a criação de salas, os participantes e os votos. É necessária uma conta Cloudflare para esta configuração.

1. Confirma o endereço de origem em `wrangler.toml`. Inclui apenas o protocolo e o domínio, sem o caminho do projeto.
2. Na raiz do projeto, executa `npx wrangler login` e `npx wrangler deploy`. Até definires o segredo, o servidor recusa novas salas.
3. Executa `npx wrangler secret put CREATE_CODE` e introduz uma sequência privada longa e aleatória. Nunca coloques o código no GitHub, no QR ou no JavaScript público.
4. Copia o endereço HTTPS do Worker para `docs/config.js`, por exemplo `const API="https://rd-salas.exemplo.workers.dev"`. Guarda no ramo main.
5. No GitHub, em Settings → Pages, escolhe Deploy from a branch, main e /docs. O endereço previsto é https://fcarmo84.github.io/recursos-desumanos/ .
6. Abre o site público e testa a sala com dois telemóveis em redes diferentes antes do encontro. Se o jantar for grande, testa a cobertura da sala e os limites de pedidos do serviço. As páginas abertas consultam a sala a cada 2,3 segundos.

## Preparação pelo apresentador

- Escreve o nome do jantar e o código de criação. Em Participantes e gestão, escolhe **Guardar acesso privado**. Guarda essa ligação em privado. O fragmento privado permite gerir ou apagar a sala. O endereço visível terminado em #palco depende do navegador atual.
- Usa **Partilhar convite** ou **Copiar ligação**. O QR é gerado no navegador e só contém a ligação de participação. Podes fechar e reabrir as entradas sem mudar o QR. As salas ficam guardadas até serem eliminadas.
- Cada pessoa entra como equipa. Na lista, toca em Equipa para mudar para Acompanhante. Nomes repetidos necessitam de uma inicial. Podes retirar uma entrada incorreta. Enquanto as entradas estiverem abertas, quem chegar durante uma ronda entra em espera e joga na próxima.
- A participação é voluntária. Quem tiver o convite pode entrar quando a sala estiver aberta. A sessão fica no navegador. Um voto por sessão em cada ronda não garante uma identidade única por pessoa. Não peças dados sensíveis. Os nomes são visíveis nas listas de voto.
- Ao terminar, regressa à sala de espera e escolhe **Eliminar sala e dados**. O convite deixa de funcionar.

## Durante o jantar

| Baralho | Quem vota | Candidatos |
| --- | --- | --- |
| A · No trabalho | Equipa | Equipa |
| B · À mesa | Todos | Todos |
| C · Lá em casa | Acompanhantes ou ambos os grupos separadamente | Equipa |
| D · Convidados | Todos | Acompanhantes |
| E · Brinde final | Todos | Todos |
| F · A dois | Duplas voluntárias | O próprio ou o seu par |

1. Ao criar a sala, marca **Também quero participar** e escreve o teu nome para jogar e moderar no mesmo ecrã. Deixa a opção desmarcada se quiseres apenas moderar. Partilha o convite por mensagem ou mostra o QR. Cada pessoa entra com o nome. Durante a ronda, toca em **Moderador** para recolher ou expandir a barra. Em **Participantes e gestão** podes bloquear ou permitir entradas. Quem chegar durante uma ronda participa na seguinte. Podes mudar o grupo de quem está em espera. Se retirares um participante ativo, sai na próxima ronda e os votos já registados mantêm-se.
2. **À mesa** é a opção inicial. Uma sala reúne todas as mesas, incluindo acompanhantes. Todos podem ler, votar ou passar. Neste baralho podes votar em ti com «Eu» ou escolher outra pessoa. Há um voto por ronda e não há limite de vitórias. A pesquisa surge acima de dez opções. Só tens de marcar acompanhantes na gestão se usares as regras específicas de grupo.
3. Toca em **Próxima ronda** para sortear uma pergunta inédita e uma pessoa. O sorteio percorre os participantes antes de repetir leitores. Só a pessoa sorteada vê a pergunta durante a leitura. Pode ler em voz alta e abrir a votação ou passar a vez. Se todos passarem, o moderador recebe a pergunta e pode lê-la ou saltá-la.
4. A leitura não tem limite de tempo. Só o leitor ou o moderador pode abrir a votação. A votação dura 15, 30, 45 ou 60 segundos, inicialmente 30. A gestão permite trocar o leitor, abrir a votação, acrescentar 15 segundos à votação, fechar e revelar ou saltar a pergunta. Saltar cancela a pontuação e volta à espera. A pergunta fica fora dos sorteios seguintes.
5. O resultado aparece em cada telemóvel quando o tempo terminar e a aplicação consultar a sala. Os empates são partilhados. A ronda seguinte só começa quando quiseres. Em escolha manual, usa **Fechar e revelar** no fim da votação.
6. Para **A dois**, cada membro da dupla escolhe o nome do outro na sala de espera. A dupla fica confirmada quando ambos o fazem. Seleciona o baralho F na gestão. Cada um responde «Eu» ou «O meu par». Se os dois indicarem a mesma pessoa, a dupla ganha um ponto. Cada dupla vê o próprio total. A sala vê quantas acertaram.
7. No fim, volta à sala de espera e elimina a sala na gestão se já não for necessária.

Em A, C e D quem soma duas vitórias nesses baralhos deixa de ser candidato nesses três. A escolha manual de C permite comparar os votos da equipa e dos acompanhantes.

## Créditos

O gerador QR em docs/qr.js foi adaptado para o navegador a partir de vendor/QRCode de qrcode-terminal. Inclui os avisos de Kazuhiko Arase e a licença da distribuição em docs/LICENSE-QR.txt.

## Pódio e direito de resposta

Nos baralhos A a E, o pódio mostra os três primeiros lugares e todos os empatados. Se dois jogadores partilharem o primeiro lugar, o seguinte fica em terceiro. As percentagens usam todos os votos válidos do respetivo grupo. A contagem distingue quem passou de quem não respondeu. A comparação em C mostra dois pódios.

Em cada ronda, o moderador pode dar 30 segundos a cada vencedor, uma vez por pessoa. A resposta é falada na sala. O jogo não grava áudio. Quem recebe a palavra pode passar ou terminar no telemóvel. O moderador também pode terminar. Quando o tempo acaba, a aplicação volta ao pódio e aguarda a próxima ronda. O baralho F conserva a pontuação das duplas.
