from pathlib import Path
import json,re
base=Path(__file__).resolve().parent
items=json.loads((base.parent/'docs/questions.js').read_text(encoding='utf-8').split('=',1)[1])
assert set(items)=={f'{c}{i:02}' for c in 'ABCDEF' for i in range(1,41)}
assert len(set(items.values()))==240 and all(0<len(t)<=400 and t.endswith('?') for t in items.values())
sql="""-- Recursos Desumanos | SQL Server 2019 | executar na base do jogo.
-- Sem CREATE DATABASE, DROP, TRUNCATE, GO ou dados de acesso.
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF DB_ID()<=4 THROW 51000, 'Selecione a base de dados da aplicação.', 1;
BEGIN TRY
 BEGIN TRANSACTION;
 IF OBJECT_ID(N'dbo.RD_Categorias',N'U') IS NULL
 CREATE TABLE dbo.RD_Categorias(
   Codigo char(1) NOT NULL PRIMARY KEY,
   Nome nvarchar(60) NOT NULL,
   Ativa bit NOT NULL DEFAULT(1)
 );
 IF OBJECT_ID(N'dbo.RD_Perguntas',N'U') IS NULL
 CREATE TABLE dbo.RD_Perguntas(
   Codigo varchar(3) NOT NULL PRIMARY KEY,
   Categoria char(1) NOT NULL REFERENCES dbo.RD_Categorias(Codigo),
   Texto nvarchar(400) NOT NULL CHECK(LEN(Texto)>0),
   Ativa bit NOT NULL DEFAULT(1),
   CONSTRAINT CK_RD_Codigo CHECK(LEFT(Codigo,1)=Categoria AND LEN(Codigo)=3 AND RIGHT(Codigo,2) LIKE '[0-9][0-9]')
 );
 IF OBJECT_ID(N'dbo.RD_Salas',N'U') IS NULL
 CREATE TABLE dbo.RD_Salas(
   Numero varchar(10) NOT NULL PRIMARY KEY,
   Estado nvarchar(max) NULL CHECK(Estado IS NULL OR ISJSON(Estado)=1),
   CriadaUtc datetime2(0) NOT NULL DEFAULT SYSUTCDATETIME(),
   AlteradaUtc datetime2(0) NOT NULL DEFAULT SYSUTCDATETIME()
 );
 IF OBJECT_ID(N'dbo.RD_Rondas',N'U') IS NULL
 CREATE TABLE dbo.RD_Rondas(
   Ronda char(64) NOT NULL PRIMARY KEY,
   Numero varchar(10) NOT NULL REFERENCES dbo.RD_Salas(Numero),
   Pergunta varchar(3) NOT NULL REFERENCES dbo.RD_Perguntas(Codigo),
   Texto nvarchar(400) NOT NULL,
   Comparacao bit NOT NULL,
   InicioUtc datetime2(0) NOT NULL DEFAULT SYSUTCDATETIME(),
   FimUtc datetime2(0) NULL,
   Situacao varchar(10) NOT NULL CHECK(Situacao IN ('vote','pair','result','cancel')),
   Respostas int NOT NULL DEFAULT(0),
   Votos int NOT NULL DEFAULT(0),
   CHECK(Votos BETWEEN 0 AND Respostas)
 );
 IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.RD_Rondas') AND name='IX_RD_Sala')
 CREATE INDEX IX_RD_Sala ON dbo.RD_Rondas(Numero,InicioUtc);
 INSERT dbo.RD_Categorias(Codigo,Nome)
 SELECT v.Codigo,v.Nome FROM (VALUES
 ('A',N'No trabalho'),('B',N'À mesa'),('C',N'Lá em casa'),
 ('D',N'Convidados'),('E',N'Brinde final'),('F',N'A dois')
 ) v(Codigo,Nome) WHERE NOT EXISTS(SELECT 1 FROM dbo.RD_Categorias c WITH (UPDLOCK,HOLDLOCK) WHERE c.Codigo=v.Codigo);
 DECLARE @lote TABLE(Codigo varchar(3) PRIMARY KEY, Texto nvarchar(400) NOT NULL);
 INSERT @lote(Codigo,Texto) VALUES
"""
sql+=',\n'.join(" ('%s',N'%s')"%(k,t.replace("'","''")) for k,t in items.items())
sql+=""";
 INSERT dbo.RD_Perguntas(Codigo,Categoria,Texto)
 SELECT l.Codigo,LEFT(l.Codigo,1),l.Texto FROM @lote l
 WHERE NOT EXISTS(SELECT 1 FROM dbo.RD_Perguntas p WITH (UPDLOCK,HOLDLOCK) WHERE p.Codigo=l.Codigo);
 IF (SELECT COUNT(*) FROM @lote l INNER JOIN dbo.RD_Perguntas p ON p.Codigo=l.Codigo)<>240
 THROW 51001, 'Catálogo incompleto.', 1;
 COMMIT TRANSACTION;
END TRY
BEGIN CATCH
 IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
 THROW;
END CATCH;
SELECT DB_NAME() AS BaseDados,c.Codigo,c.Nome,COUNT(p.Codigo) AS Total,
 SUM(CASE WHEN p.Ativa=1 AND c.Ativa=1 THEN 1 ELSE 0 END) AS Ativas
 FROM dbo.RD_Categorias c LEFT JOIN dbo.RD_Perguntas p ON c.Codigo=p.Categoria
 GROUP BY c.Codigo,c.Nome,c.Ativa ORDER BY c.Codigo;
"""
(base/'instalar.sql').write_text(sql,encoding='utf-8')
