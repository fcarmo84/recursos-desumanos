# Recursos Desumanos | jogos.p2025.pt

Pacote para um site independente em Plesk Windows, IIS integrado, ASP.NET clássico em VB.NET e SQL Server. Não requer Node.js, Cloudflare ou GitHub Pages em produção. A pasta site já contém os JavaScript necessários quando usas o ZIP de instalação.

## 1. Subdomínio

- No Plesk, adiciona o subdomínio jogos a p2025.pt. Seleciona alojamento de site com uma pasta própria e vazia. Confirma a raiz documental que o painel mostra. Mantém a raiz do domínio principal intacta.
- Ativa ASP.NET 4.x com pipeline integrado e .NET Framework 4.7.2 ou 4.8 instalado. Confirma o registo DNS de jogos, o certificado válido para jogos.p2025.pt e o redirecionamento para HTTPS. A API recusa pedidos HTTP. Usa uma pasta de aplicação independente, sem herdar regras de redirecionamento do site principal.
- A versão 4.0.30319 nos cabeçalhos, por si só, não identifica a revisão do Framework instalada.

## 2. SQL Server

No Plesk, confirma a criação de Jogosp2025 no servidor .\MSSQLSERVER2019 com o utilizador jogosp2025 limitado a essa base. Corrige os nomes no modelo se o fornecedor usar outro nome final. Não é necessário abrir acesso remoto. O script atua na base selecionada e não cria bases nem utilizadores.

Escolhe um dos seguintes caminhos.

- **Automático**. A primeira criação de sala com o código correto executa o ficheiro local site/App_Data/instalar.sql se faltar alguma das quatro tabelas e RD_INSTALAR estiver a 1. A conta tem de poder criar tabelas no esquema dbo. Depois de confirmar o funcionamento, muda RD_INSTALAR para 0 e retira o SQL de App_Data. A edição do ficheiro de configuração pode reiniciar a aplicação. Faz isto antes do jantar.
- **Manual**. Executa instalar.sql na base de dados do jogo com uma conta autorizada. A atualização não apaga perguntas nem substitui personalizações. Para importar perguntas novas numa instalação com todas as tabelas já criadas, volta a executar o script manualmente. Desativa RD_INSTALAR no ficheiro privado. O resultado de uma instalação nova são seis linhas com 40 perguntas cada. O ficheiro verificar.sql é opcional.

| Tabela | Conteúdo | Permissões em funcionamento |
| --- | --- | --- |
| RD_Categorias | Seis grupos e estado de ativação | SELECT |
| RD_Perguntas | Texto e estado de cada pergunta | SELECT |
| RD_Salas | Participantes, grupos, acessos, respostas e totais da ronda em JSON | SELECT, INSERT, UPDATE |
| RD_Rondas | Histórico agregado de perguntas, respostas e votos por sala | SELECT, INSERT, UPDATE, DELETE |

O código da categoria determina as regras de voto. Para editar perguntas, altera Texto ou Ativa e recarrega o painel do apresentador. Uma pergunta em curso conserva o texto inicial. As escolhas não são guardadas numa tabela que relacione votante e escolhido. Ao eliminar uma sala, o histórico de rondas é apagado e o número da sala fica reservado.

## 3. Configuração privada

Extrai o ZIP no teu computador. No PowerShell local, na pasta extraída, executa `.\configurar.ps1`. Introduz a palavra-passe SQL quando pedida e guarda o código de criação que aparece no fim. O utilitário prepara site/App_Data/privado.config sem enviar a senha pela rede. Se preferires, edita o ficheiro manualmente e substitui ambos os campos SUBSTITUIR.

- RD_SQL deve conter o servidor, base de dados e conta SQL do alojamento. Usa o nome de servidor indicado pelo fornecedor e um certificado SQL válido. Se houver erro de certificado, confirma com o alojamento qual o nome correto e a cadeia de confiança.
- RD_CODIGO deve ser um código aleatório privado de pelo menos 16 caracteres. Este código permite criar salas e não é o número público do convite.
- Em XML, escreve &amp; em vez de um & literal e &quot; em vez de aspas dentro de um atributo. Nunca publiques o ficheiro preenchido no repositório, em mensagens ou em pastas públicas.
- Carrega apenas o CONTEÚDO da pasta site para a raiz do subdomínio. Web.config, Global.asax e Inicio.aspx devem ficar nesse nível. Mantém App_Code e App_Data com esses nomes. Não coloques instalar.sql ou teste.ps1 na raiz pública.
- Em atualizações, mantém a configuração privada já existente. O ZIP contém apenas um modelo. Se já instalaste a versão de 240 perguntas, atualiza os ficheiros do site exceto App_Data. Não precisas de repetir o SQL. Atualiza a página nos telemóveis.

## 4. Testar antes do encontro

Abre https://jogos.p2025.pt/admin e cria uma sala. Para um ensaio automático a partir de um computador com PowerShell, executa .\teste.ps1 na pasta extraída. O teste pede o código sem o mostrar. Cria uma sala temporária, testa a participação do moderador, entradas tardias, votos, sorteio, tempos e duplas e elimina os dados da sala de teste.

Testa também com dois telemóveis em redes distintas. Verifica se os endereços diretos funcionam ao atualizar a página. Um erro 404 em /s1234 quando /Inicio.aspx funciona aponta para a configuração de encaminhamento do IIS. Um erro 500 ao abrir o site requer consulta dos registos do Plesk, da versão do Framework e da configuração privada. Não atives erros detalhados para o público.

## 5. Jantar

Cria a sala antes ou no próprio encontro. Deixa o número vazio para gerar oito algarismos ou escolhe entre quatro e dez. O identificador público pode ser adivinhado. Prefere o automático.

Guarda a ligação de gestão em Participantes e gestão → Guardar acesso privado. Essa ligação dá controlo total da sala. Não partilhes com os convidados.

1. Ao criar a sala, marca **Também quero participar** e escreve o teu nome para jogar e moderar no mesmo ecrã. Deixa a opção desmarcada se quiseres apenas moderar. Partilha o convite por mensagem ou mostra o QR. Cada pessoa entra com o nome. Durante a ronda, toca em **Moderador** para recolher ou expandir a barra. Em **Participantes e gestão** podes bloquear ou permitir entradas. Quem chegar durante uma ronda participa na seguinte. Podes mudar o grupo de quem está em espera. Se retirares um participante ativo, sai na próxima ronda e os votos já registados mantêm-se.
2. **À mesa** é a opção inicial. Uma sala reúne todas as mesas, incluindo acompanhantes. Todos podem ler, votar ou passar. Neste baralho podes votar em ti com «Eu» ou escolher outra pessoa. Há um voto por ronda e não há limite de vitórias. A pesquisa surge acima de dez opções. Só tens de marcar acompanhantes na gestão se usares as regras específicas de grupo.
3. Toca em **Próxima ronda** para sortear uma pergunta inédita e uma pessoa. O sorteio percorre os participantes antes de repetir leitores. Só a pessoa sorteada vê a pergunta durante a leitura. Pode ler em voz alta e abrir a votação ou passar a vez. Se todos passarem, a votação abre na mesma.
4. A leitura automática dura 15 segundos até 10 pessoas e 45 segundos a partir de 11. Podes escolher qualquer um destes tempos. A resposta dura 15, 30, 45 ou 60 segundos, inicialmente 30. A gestão permite trocar o leitor, abrir a votação, acrescentar 15 segundos à fase atual, fechar e revelar ou saltar a pergunta. Saltar cancela a pontuação e volta à espera. A pergunta fica fora dos sorteios seguintes.
5. O resultado aparece em cada telemóvel quando o tempo terminar e a aplicação consultar a sala. Os empates são partilhados. A ronda seguinte só começa quando quiseres. Em escolha manual, usa **Fechar e revelar** no fim da votação.
6. Para **A dois**, cada membro da dupla escolhe o nome do outro na sala de espera. A dupla fica confirmada quando ambos o fazem. Seleciona o baralho F na gestão. Cada um responde «Eu» ou «O meu par». Se os dois indicarem a mesma pessoa, a dupla ganha um ponto. Cada dupla vê o próprio total. A sala vê quantas acertaram.
7. No fim, volta à sala de espera e elimina a sala na gestão se já não for necessária.

## Pódio e direito de resposta

Nos baralhos A a E, o pódio mostra os três primeiros lugares e todos os empatados. Se dois jogadores partilharem o primeiro lugar, o seguinte fica em terceiro. As percentagens usam todos os votos válidos do respetivo grupo. A contagem distingue quem passou de quem não respondeu. A comparação em C mostra dois pódios.

Em cada ronda, o moderador pode dar 30 segundos a cada vencedor, uma vez por pessoa. A resposta é falada na sala. O jogo não grava áudio. Quem recebe a palavra pode passar ou terminar no telemóvel. O moderador também pode terminar. Quando o tempo acaba, a aplicação volta ao pódio e aguarda a próxima ronda. O baralho F conserva a pontuação das duplas.

Para atualizar, segue o ficheiro 00-COMECAR-AQUI.txt. Preserva a configuração existente.
