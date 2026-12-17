# Recursos Desumanos

Jogo em português para jantares de empresa. O apresentador cria a sala e imprime o convite. Os convidados leem o QR e escrevem o primeiro nome. A sala continua guardada quando se fecha o navegador.

## Instalação principal em jogos.p2025.pt

Para atualizar o catálogo a partir de docs/questions.js executa primeiro `python plesk/gerar_sql.py`. Segue o [guia Plesk Windows e SQL Server](plesk/LEIA-ME.md). Para gerar o pacote com os ficheiros partilhados de docs, executa `python plesk/empacotar.py` com Python 3. O ZIP é criado um nível acima da pasta do repositório. A configuração real do alojamento nunca é incluída. As instruções de GitHub Pages e Cloudflare abaixo são uma alternativa independente.

## Convites diretos

Ao criar a sala podes indicar 4 a 10 algarismos. Sem escolha, são gerados oito. Se escolheres 1234, o QR contém exatamente `https://fcarmo84.github.io/recursos-desumanos/s1234` na instalação pública. É um exemplo, não uma sala pré-criada. O convite abre diretamente o campo do nome. O número é público e pode ser adivinhado. Prefere o automático e fecha as entradas depois de verificar os nomes.

A página personalizada `docs/404.html` carrega o jogo nas rotas diretas do GitHub Pages. O servidor estático devolve HTTP 404 nessas rotas, mas o navegador apresenta o formulário em JavaScript no próprio endereço. Ao mudar o nome do repositório, atualiza o caminho base nessa página. Os convites antigos com `?sala=` continuam válidos. Ao eliminar uma sala, apenas o número fica reservado para que um convite antigo nunca abra outro jantar.

## Ensaio numa rede local

1. Extrai o projeto. Num computador com Node.js 22 ou 24, abre `iniciar.cmd` no Windows ou executa `node local.js` na pasta do projeto. Não precisas de instalar pacotes.
2. Guarda o código privado indicado no terminal. No computador do apresentador, abre o endereço da rede Wi-Fi mostrado, por exemplo `http://192.168.1.25:8787/`. Evita localhost no convite. Mantém o terminal aberto.
3. Liga um telemóvel à mesma rede e testa o endereço. O router tem de permitir comunicação entre clientes. Usa apenas numa rede privada de confiança, pois este servidor local usa HTTP.
4. Se mudares de rede ou de IP, abre no computador a ligação privada com o novo endereço, mantendo a parte a partir de `/s`. Volta a imprimir os convites. Para imprimir antes de chegar ao restaurante, prefere o endereço público definitivo.

As salas locais ficam em `.rd`. A versão online usa um armazenamento separado. Não sincronizes esta pasta com o GitHub. O teste `node test.js` cria uma sala temporária isolada, simula 90 entradas e verifica regras, persistência e eliminação.

## Publicação online

O GitHub Pages serve os ficheiros estáticos de `docs`. O Worker gere a criação de salas, os participantes e os votos. É necessária uma conta Cloudflare para esta configuração.

1. Confirma o endereço de origem em `wrangler.toml`. Inclui apenas o protocolo e o domínio, sem o caminho do projeto.
2. Na raiz do projeto, executa `npx wrangler login` e `npx wrangler deploy`. Até definires o segredo, o servidor recusa novas salas.
3. Executa `npx wrangler secret put CREATE_CODE` e introduz uma sequência privada longa e aleatória. Nunca coloques o código no GitHub, no QR ou no JavaScript público.
4. Copia o endereço HTTPS do Worker para `docs/config.js`, por exemplo `const API="https://rd-salas.exemplo.workers.dev"`. Guarda no ramo main.
5. No GitHub, em Settings → Pages, escolhe Deploy from a branch, main e /docs. O endereço previsto é https://fcarmo84.github.io/recursos-desumanos/ .
6. Abre o site público e testa a sala com dois telemóveis em redes diferentes antes de imprimir. Se o jantar for grande, testa a cobertura da sala e os limites de pedidos do serviço. As páginas abertas consultam a sala a cada 2,3 segundos.

## Preparação pelo apresentador

- Escreve o nome do jantar e o código de criação. Em Participantes e gestão, escolhe **Guardar acesso privado**. Guarda essa ligação fora do projetor. O fragmento privado permite gerir ou apagar a sala. O endereço visível terminado em #palco depende do navegador atual.
- Usa **Imprimir convite** ou **Copiar convite**. O QR é gerado no navegador e só contém a ligação de participação. Podes fechar e reabrir as entradas sem mudar o QR. As salas ficam guardadas até serem eliminadas.
- Cada pessoa entra como equipa. Na lista, toca em Equipa para mudar para Acompanhante. Nomes repetidos necessitam de uma inicial. Podes retirar uma entrada incorreta. Fecha as entradas antes da primeira votação. Para aceitar atrasados, volta à sala de espera e reabre as entradas.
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
| F · A dois | Duplas voluntárias | Placas físicas |

Começa em B01. Escolhe a pergunta e lança-a. Há 30 segundos para votar ou passar. O contador inclui quem passou. Só o apresentador revela o resultado. Os empates são partilhados e os vencedores de duas rondas A–D deixam de ser candidatos até aos brindes. A aplicação guarda totais e a lista de quem respondeu separadamente, sem tabela de escolhas individuais.

Em C06, experimenta a comparação entre colegas e acompanhantes. Em F, os pares levantam as placas ao mesmo tempo. EU + O MEU PAR vale um ponto porque ambos apontaram para a mesma pessoa. Mantém a contagem das duplas em papel. Termina com E16.

## Créditos

O gerador QR em docs/qr.js foi adaptado para o navegador a partir de vendor/QRCode de qrcode-terminal. Inclui os avisos de Kazuhiko Arase e a licença da distribuição em docs/LICENSE-QR.txt.
