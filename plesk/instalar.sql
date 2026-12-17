-- Executar uma vez na base de dados escolhida para o jogo.
IF OBJECT_ID(N'dbo.RD_Salas', N'U') IS NULL
BEGIN
 CREATE TABLE dbo.RD_Salas(
    Numero varchar(10) NOT NULL CONSTRAINT PK_RD_Salas PRIMARY KEY,
    Estado nvarchar(max) NULL,
    CriadaUtc datetime2(0) NOT NULL DEFAULT SYSUTCDATETIME(),
    AlteradaUtc datetime2(0) NOT NULL DEFAULT SYSUTCDATETIME()
 );
END;
-- A conta da aplicação precisa de SELECT, INSERT e UPDATE nesta tabela.
-- Estado NULL significa que a sala foi eliminada e o número está reservado.
