-- Consultas de leitura. Não devolve as chaves de acesso nem as escolhas individuais.
SELECT DB_NAME() AS BaseDados, SERVERPROPERTY('ProductVersion') AS Versao;
SELECT Codigo, Nome, Ativa FROM dbo.RD_Categorias ORDER BY Codigo;
SELECT Categoria, COUNT(*) AS Total, SUM(CONVERT(int,Ativa)) AS Ativas
FROM dbo.RD_Perguntas GROUP BY Categoria ORDER BY Categoria;
SELECT Codigo, Texto, Ativa FROM dbo.RD_Perguntas ORDER BY Codigo;
SELECT Numero, CriadaUtc, AlteradaUtc,
 CASE WHEN Estado IS NULL THEN N'Eliminada' ELSE JSON_VALUE(Estado,'$.Fase') END AS Fase
 FROM dbo.RD_Salas ORDER BY CriadaUtc DESC;
SELECT TOP (100) Numero,Pergunta,Situacao,InicioUtc,FimUtc,Respostas,Votos,Respostas-Votos AS Passaram
 FROM dbo.RD_Rondas ORDER BY InicioUtc DESC;
-- Exemplos opcionais, inativos por defeito.
-- UPDATE dbo.RD_Perguntas SET Ativa=0 WHERE Codigo='A17';
-- UPDATE dbo.RD_Perguntas SET Texto=N'Quem se lembra de todos os aniversários?' WHERE Codigo='B02';
