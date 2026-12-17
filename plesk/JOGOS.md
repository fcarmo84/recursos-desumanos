# Jogos P2025 | Atualização de cinco jogos

Aplica-se ao site Plesk Windows que já tem Recursos Desumanos. Mantém o mesmo domínio, o código privado de criação, os endereços /s e a configuração SQL. As salas existentes continuam em Recursos Desumanos. A edição é fixa por sala.

## Instalação entre partidas

1. Guarda uma cópia dos ficheiros atuais e uma cópia de segurança da base. No Plesk, extrai **Jogos-P2025-Site.zip** diretamente na raiz de jogos.p2025.pt. Autoriza a substituição dos ficheiros do jogo, retira o ZIP e mantém App_Data e Web.config. Evita deixar outros ficheiros .vb com a classe SalaApi em App_Code.
2. Abre https://jogos.p2025.pt/admin e atualiza com Ctrl + F5. Confirma que vês os cinco jogos e que a sala antiga abre. Antes do SQL só Recursos Desumanos tem perguntas. Publica sempre primeiro o novo site, pois a API antiga lia o catálogo completo.
3. No DBeaver, seleciona jogosp2025. Abre **jogos.sql** em UTF-8, seleciona o conteúdo completo e executa como um único lote com Ctrl + Enter. Se a ligação tiver confirmação manual, confirma a transação. Não coloques o SQL na pasta pública. O script acrescenta as categorias e perguntas em falta, mantém textos existentes e não altera as salas nem o histórico.
4. Num catálogo original, espera os totais indicados abaixo. Se anteriormente desativaste perguntas, a coluna Ativas pode ser inferior. O jogo só usa perguntas e categorias ativas.
5. Atualiza /admin, cria uma sala para cada edição a ensaiar e testa o convite noutro navegador. Opcionalmente, o ficheiro testar-jogos.ps1 pode ser executado no PowerShell local com `.\testar-jogos.ps1`. Cria cinco salas temporárias com nomes fictícios, uma de cada vez, e elimina-as no fim de cada teste. Os números ficam reservados. O ensaio espera um catálogo completo e requer o código de criação. Não contacta utilizadores reais.

## Edições

| Jogo | Códigos | Perguntas | Como jogar |
| --- | --- | ---: | --- |
| Recursos Desumanos | A–F | 240 | Mantém os grupos, comparação, brindes e duplas. |
| Entre Amigos | M–P | 60 | Votem em qualquer pessoa, incluindo em vocês próprios. |
| Sem Filtros | G–L | 240 | Exclusivo para adultos. Quem cria ou entra confirma ter 18 anos. É uma declaração do participante. |
| A Dois | Q–T | 60 | Na sala de espera escolham o nome um do outro. Cada dupla recebe um ponto quando ambos apontam para a mesma pessoa. |
| Em Família | U–X | 60 | Perguntas para várias idades. Cada pessoa pode ler, votar ou passar. |

## Sem Filtros

A mistura inicial usa apenas Aquecimento e Vergonhas. Para aumentar a intensidade, o moderador escolhe um baralho de cada vez. Em Escolha manual na sala de espera pode excluir ou repor uma carta para aquela sala. G a K permitem ativar o modo de duplas. Em L, Confessa ou passa, a pessoa sorteada conta uma história verdadeira ou inventada, ou passa. Só quem conta abre a votação. Os restantes podem votar ou passar. O jogo não grava áudio.

Nas rondas de votação individual de G a K, o vencedor pode recusar o direito de resposta. Se terminar a defesa com «Aceito o veredito», o moderador pode abrir uma votação de dez segundos. A pessoa em causa fica fora do júri. Há no máximo um veredito por ronda. Os resultados exibem totais, sem identificar o voto de cada um.

## Compatibilidade e recuperação

O ZIP de atualização pressupõe os ficheiros de base já instalados. Numa instalação nova segue primeiro o guia Plesk para Recursos Desumanos e depois executa jogos.sql. As versões locais Node e Worker continuam destinadas ao jogo de empresa. O site de cinco jogos é a versão ASP.NET do Plesk.

Se precisares de reverter, faz a reposição conjunta do site e da cópia da base do mesmo momento, preservando primeiro eventuais dados mais recentes. Evita executar a API antiga com as novas categorias ativas.
