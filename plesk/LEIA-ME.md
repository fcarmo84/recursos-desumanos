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
- Em atualizações, mantém a configuração privada já existente. O ZIP contém apenas um modelo.

## 4. Testar antes de imprimir

Abre https://jogos.p2025.pt/admin e cria uma sala. Para um ensaio automático a partir de um computador com PowerShell, executa .\teste.ps1 na pasta extraída. O teste pede o código sem o mostrar. Cria uma sala temporária, testa duas entradas, uma votação e o projetor e elimina os dados da sala de teste.

Testa também com dois telemóveis em redes distintas. Verifica se os endereços diretos funcionam ao atualizar a página. Um erro 404 em /s1234 quando /Inicio.aspx funciona aponta para a configuração de encaminhamento do IIS. Um erro 500 ao abrir o site requer consulta dos registos do Plesk, da versão do Framework e da configuração privada. Não atives erros detalhados para o público.

## 5. Jantar

1. Cria a sala real com antecedência. Deixa o número vazio para gerar oito algarismos ou escolhe entre quatro e dez. O identificador público pode ser adivinhado. Prefere o automático.
2. Guarda a ligação de gestão em Participantes e gestão → Guardar acesso privado. Essa ligação dá controlo total da sala. Não partilhes com os convidados.
3. Imprime o convite. O QR aponta apenas para a sala, por exemplo https://jogos.p2025.pt/s1234 . A pessoa escreve só o nome. Se houver nomes repetidos, acrescenta uma inicial.
4. Abre o projetor pelo botão próprio ou copia a ligação do projetor para outro computador. A primeira abertura usa uma chave de leitura no fragmento da ligação, separada do convite e da chave de gestão. O endereço /t1234 sozinho não autoriza um novo dispositivo.
5. Cada participante entra como equipa. Marca os acompanhantes no painel de gestão e fecha as entradas. É possível reabri-las no intervalo.
6. Escolhe uma das 240 perguntas. A votação dura 30 segundos, com opção de passar. O apresentador revela o resultado. O grupo C permite comparar equipa e acompanhantes. As duplas F jogam com placas físicas.
7. Terminado o jantar, elimina a sala na gestão se não for necessária. Os participantes usam uma sessão por navegador. Não foram feitos testes de carga neste alojamento.
