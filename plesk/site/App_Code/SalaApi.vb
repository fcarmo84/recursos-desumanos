Option Strict On
Option Explicit On
Option Infer On
Imports System
Imports System.Collections.Generic
Imports System.Configuration
Imports System.Data
Imports System.Data.SqlClient
Imports System.IO
Imports System.Linq
Imports System.Security.Cryptography
Imports System.Text
Imports System.Text.RegularExpressions
Imports System.Web
Imports System.Web.Script.Serialization

Public Class JogadorRD
    Public Property Id As String
    Public Property Nome As String
    Public Property Chave As String
    Public Property Grupo As String = "T"
    Public Property ParId As String = ""
    Public Property Espera As Boolean
    Public Property Saida As Boolean
    Public Property Vitorias As Integer
End Class

Public Class ResultadoRD
    Public Property name As String
    Public Property n As Integer
End Class

Public Class LugarRD
    Public Property id As String
    Public Property name As String
    Public Property n As Integer
    Public Property total As Integer
    Public Property label As String
    Public Property rank As Integer
End Class

Public Class EstadoRD
    Public Property Jogo As String = "rd"
    Public Property Excluidas As New List(Of String)()
    Public Property ParesAdultos As Boolean
    Public Property AceitouJuri As Boolean
    Public Property JuriAte As Long
    Public Property Julgado As String = ""
    Public Property Jurados As New List(Of String)()
    Public Property Inocentes As Integer
    Public Property Titulo As String
    Public Property Admin As String
    Public Property Projetor As String
    Public Property Fechada As Boolean
    Public Property Fase As String = "lobby"
    Public Property Carta As String = ""
    Public Property Texto As String = ""
    Public Property Ronda As String = ""
    Public Property Duracao As Long = 30000L
    Public Property Grande As Boolean
    Public Property Semi As Boolean
    Public Property LeitorId As String = ""
    Public Property Lidas As New List(Of String)()
    Public Property Leitores As New List(Of String)()
    Public Property Passaram As New List(Of String)()
    Public Property Fim As Long
    Public Property Dupla As Boolean
    Public Property Pessoas As New List(Of JogadorRD)()
    Public Property Votaram As New List(Of String)()
    Public Property Sintonia As New Dictionary(Of String, Integer)()
    Public Property Pontos As New Dictionary(Of String, Integer)()
    Public Property Orador As String = ""
    Public Property Ouvidos As New List(Of String)()
    Public Property Podio As New List(Of LugarRD)()
    Public Property Topo As New List(Of ResultadoRD)()
End Class

Public Class SalaApi
    Implements IHttpHandler

    Private ReadOnly json As New JavaScriptSerializer()
    Private body As Dictionary(Of String, Object)
    Private Class Aviso
        Inherits Exception
        Public Sub New(m As String)
            MyBase.New(m)
        End Sub
    End Class

    Public ReadOnly Property IsReusable As Boolean Implements IHttpHandler.IsReusable
        Get
            Return False
        End Get
    End Property

    Private Function Campo(k As String) As String
        Dim v As Object = Nothing
        If body.TryGetValue(k,v) AndAlso TypeOf v Is String Then Return DirectCast(v,String)
        Return ""
    End Function

    Private Shared Function ChaveNova() As String
        Dim b(31) As Byte
        Using rng As RandomNumberGenerator = RandomNumberGenerator.Create()
            rng.GetBytes(b)
        End Using
        Return BitConverter.ToString(b).Replace("-","").ToLowerInvariant()
    End Function

    Private Shared Function Hash(raw As String) As String
        Using h As SHA256 = SHA256.Create()
            Return Convert.ToBase64String(h.ComputeHash(Encoding.UTF8.GetBytes(raw)))
        End Using
    End Function

    Private Shared Function Agora() As Long
        Return DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()
    End Function

    Private etapaRD As String = "pedido"
    Private criacaoValidada As Boolean = False

    Private Function DiagnosticoRD(falha As Exception) As String
        If Not criacaoValidada Then
            If etapaRD="configuração" AndAlso TypeOf falha Is ConfigurationErrorsException Then Return "RD-CONFIG · Não foi possível ler a configuração da aplicação."
            Return "Serviço indisponível. Confirma a configuração do servidor."
        End If
        Dim prefixo As String = "RD · " & etapaRD & " · "
        Dim erroSql As SqlException = TryCast(falha,SqlException)
        If erroSql Is Nothing Then
            If etapaRD="configuração SQL" Then Return prefixo & "Confirma o formato de RD_SQL em privado.config."
            Return prefixo & falha.GetType().Name
        End If
        Dim descricao As String = "Falha na operação SQL."
        Select Case erroSql.Number
            Case -2146893019
                descricao="Certificado SQL sem cadeia de confiança reconhecida pelo servidor web."
            Case -2146893022
                descricao="Confirma o nome do servidor e o certificado SQL com o alojamento."
            Case 18456,18452
                descricao="Autenticação recusada. Confirma o utilizador SQL e o acesso à base."
            Case 4060,4064,916
                descricao="Confirma o nome da base e a associação do utilizador."
            Case 229,262
                descricao="Permissão SQL insuficiente para esta operação."
            Case 208,207
                descricao="Confirma a base selecionada e as tabelas e colunas do jogo."
            Case 2,26,40,53,11001,10061
                descricao="Confirma o endereço e a instância SQL a partir do alojamento."
            Case -2,258
                descricao="Tempo limite SQL excedido."
            Case Else
                Dim detalhe As String=erroSql.Message.ToLowerInvariant()
                If detalhe.Contains("certific") OrElse detalhe.Contains("ssl provider") OrElse detalhe.Contains("tls") Then descricao="Verifica a negociação TLS e o certificado SQL com o alojamento."
        End Select
        Return prefixo & "SQL " & erroSql.Number.ToString() & " · " & descricao
    End Function

    Public Sub ProcessRequest(ctx As HttpContext) Implements IHttpHandler.ProcessRequest
        Dim req = ctx.Request
        Dim res = ctx.Response
        res.ContentType = "application/json"
        res.ContentEncoding = Encoding.UTF8
        res.Cache.SetCacheability(HttpCacheability.NoCache)
        res.Cache.SetNoStore()
        Try
            If Not req.IsSecureConnection Then Throw New Aviso("Usa o endereço HTTPS.")
            If req.HttpMethod <> "POST" OrElse req.ContentLength > 4096 OrElse Not req.ContentType.StartsWith("application/json", StringComparison.OrdinalIgnoreCase) Then Throw New Aviso("Pedido inválido.")
            Dim origem = req.Headers("Origin")
            If Not String.IsNullOrEmpty(origem) AndAlso Not String.Equals(origem,req.Url.GetLeftPart(UriPartial.Authority),StringComparison.OrdinalIgnoreCase) Then Throw New Aviso("Origem inválida.")
            Using rd As New StreamReader(req.InputStream, Encoding.UTF8)
                Dim dados = rd.ReadToEnd()
                If dados.Length > 2048 Then Throw New Aviso("Pedido demasiado grande.")
                body = json.Deserialize(Of Dictionary(Of String,Object))(dados)
            End Using
            res.Write(json.Serialize(Executar()))
        Catch ex As Aviso
            res.Write(json.Serialize(New With {.[error]=ex.Message}))
        Catch ex As Exception
            res.Write(json.Serialize(New With {.[error]=DiagnosticoRD(ex)}))
        End Try
    End Sub

    Private Shared Function Letras(jogo As String) As String
        Select Case jogo
            Case "rd"
                Return "ABCDEF"
            Case "amigos"
                Return "MNOP"
            Case "adultos"
                Return "GHIJKL"
            Case "dois"
                Return "QRST"
            Case "familia"
                Return "UVWX"
            Case Else
                Throw New Aviso("Jogo inválido.")
        End Select
    End Function

    Private Shared Function EmPar(s As EstadoRD) As Boolean
        Return s.Carta.StartsWith("F") OrElse s.Jogo="dois" OrElse (s.ParesAdultos AndAlso Not s.Carta.StartsWith("L"))
    End Function

    Private Shared Function Proprio(s As EstadoRD) As Boolean
        Return s.Carta.StartsWith("B") OrElse s.Jogo<>"rd"
    End Function

    Private Sub Idade(jogo As String)
        If jogo="adultos" AndAlso (Not body.ContainsKey("adult") OrElse Not Object.Equals(body("adult"),True)) Then Throw New Aviso("Confirma que tens pelo menos 18 anos.")
    End Sub

    Private Const CatalogoSql As String = "SELECT p.Codigo,p.Texto FROM dbo.RD_Perguntas p JOIN dbo.RD_Categorias c ON c.Codigo=p.Categoria WHERE p.Ativa=1 AND c.Ativa=1 AND CHARINDEX(p.Categoria,@cats)>0"

    Private Const PerguntaSql As String = "SELECT p.Texto FROM dbo.RD_Perguntas p JOIN dbo.RD_Categorias c ON c.Codigo=p.Categoria WHERE p.Ativa=1 AND c.Ativa=1 AND p.Codigo=@c"

    Private Shared Function TextoDaCarta(cn As SqlConnection,tx As SqlTransaction,codigo As String) As String
        Using consulta As New SqlCommand(PerguntaSql,cn,tx)
            consulta.Parameters.Add("@c",SqlDbType.VarChar,3).Value=codigo
            Return TryCast(consulta.ExecuteScalar(),String)
        End Using
    End Function

    Private Function Cartas(cn As SqlConnection,jogo As String) As Object
        Dim itens As New Dictionary(Of String,String)()
        Using cmd As New SqlCommand(CatalogoSql & " ORDER BY p.Codigo",cn)
            cmd.Parameters.Add("@cats",SqlDbType.VarChar,6).Value=Letras(jogo)
            Using leitor = cmd.ExecuteReader()
                While leitor.Read()
                    itens.Add(leitor.GetString(0),leitor.GetString(1))
                End While
            End Using
        End Using
        Return New With {.questions=itens,.game=jogo}
    End Function

    Private Sub GravarRonda(cn As SqlConnection, tx As SqlTransaction, numero As String, s As EstadoRD, op As String)
        Using cmd As New SqlCommand("",cn,tx)
            cmd.Parameters.Add("@n",SqlDbType.VarChar,10).Value=numero
            If op="delete" Then
                cmd.CommandText="DELETE FROM dbo.RD_Rondas WHERE Numero=@n"
                cmd.ExecuteNonQuery()
                Return
            End If
            If op="start" OrElse op="lobby" Then
                cmd.CommandText="UPDATE dbo.RD_Rondas SET FimUtc=SYSUTCDATETIME(),Situacao=CASE WHEN Situacao='vote' THEN 'cancel' ELSE Situacao END WHERE Numero=@n AND FimUtc IS NULL"
                cmd.ExecuteNonQuery()
            End If
            If op="start" Then
                cmd.Parameters.Add("@c",SqlDbType.VarChar,3).Value=s.Carta
                Dim texto=TextoDaCarta(cn,tx,s.Carta)
                If String.IsNullOrEmpty(texto) Then Throw New Aviso("Pergunta indisponível. Atualiza o painel.")
                s.Texto=texto
                cmd.Parameters.Add("@p",SqlDbType.NVarChar,400).Value=texto
                cmd.Parameters.Add("@d",SqlDbType.Bit).Value=s.Dupla
                cmd.Parameters.Add("@f",SqlDbType.VarChar,10).Value=s.Fase
                cmd.CommandText="INSERT dbo.RD_Rondas(Ronda,Numero,Pergunta,Texto,Comparacao,Situacao) VALUES(@r,@n,@c,@p,@d,@f)"
            ElseIf op="show" OrElse op="vote" Then
                cmd.Parameters.Add("@a",SqlDbType.Int).Value=s.Votaram.Count
                cmd.Parameters.Add("@v",SqlDbType.Int).Value=s.Pontos.Values.Sum()
                cmd.CommandText="UPDATE dbo.RD_Rondas SET Respostas=@a,Votos=@v" & If(op="show",",Situacao='result',FimUtc=SYSUTCDATETIME()","") & " WHERE Ronda=@r AND Numero=@n"
            Else
                Return
            End If
            cmd.Parameters.Add("@r",SqlDbType.Char,64).Value=s.Ronda
            cmd.ExecuteNonQuery()
        End Using
    End Sub

    Private Function Executar() As Object
        Dim op = Campo("op")
        Dim numero = Campo("room")
        If op = "create" Then
            etapaRD="configuração"
            Dim pin = ConfigurationManager.AppSettings("RD_CODIGO")
            If String.IsNullOrWhiteSpace(pin) OrElse pin.Length < 16 OrElse Campo("code") <> pin Then Throw New Aviso("Código de criação inválido.")
            criacaoValidada=True
            numero = Campo("number")
            If numero = "" Then numero = (10000000 + (Convert.ToInt32(ChaveNova().Substring(0,7),16) Mod 90000000)).ToString()
        End If
        If op<>"catalog" AndAlso Not Regex.IsMatch(numero,"\A[0-9]{4,10}\z") Then Throw New Aviso("Usa entre 4 e 10 algarismos.")
        etapaRD="configuração SQL"
        Using cn As New SqlConnection(ConfigurationManager.AppSettings("RD_SQL"))
            etapaRD="ligação SQL"
            cn.Open()
            etapaRD="catálogo"
            If op="catalog" OrElse op="info" Then
                If op="catalog" AndAlso numero="" Then Return Cartas(cn,"rd")
                If Not Regex.IsMatch(numero,"\A[0-9]{4,10}\z") Then Throw New Aviso("Sala inválida.")
                Using busca As New SqlCommand("SELECT Estado FROM dbo.RD_Salas WHERE Numero=@n",cn)
                    busca.Parameters.Add("@n",SqlDbType.VarChar,10).Value=numero
                    Dim registo=TryCast(busca.ExecuteScalar(),String)
                    If registo Is Nothing Then Throw New Aviso("Sala inexistente ou encerrada.")
                    Dim salaInfo=json.Deserialize(Of EstadoRD)(registo)
                    If op="info" Then Return New With {.game=salaInfo.Jogo}
                    If Hash(Campo("key"))<>salaInfo.Admin Then Throw New Aviso("Sessão inválida.")
                    Return Cartas(cn,salaInfo.Jogo)
                End Using
            End If
            If op="create" AndAlso ConfigurationManager.AppSettings("RD_INSTALAR")="1" Then
                Using chk As New SqlCommand("SELECT COUNT(*) FROM sys.tables WHERE schema_id=SCHEMA_ID('dbo') AND name IN ('RD_Salas','RD_Categorias','RD_Perguntas','RD_Rondas')",cn)
                    If CInt(chk.ExecuteScalar())<4 Then
                        Dim script = HttpContext.Current.Server.MapPath("~/App_Data/instalar.sql")
                        If Not File.Exists(script) Then Throw New Aviso("Falta executar instalar.sql na base do jogo.")
                        Try
                            Using init As New SqlCommand(File.ReadAllText(script,Encoding.UTF8),cn)
                                init.CommandTimeout=30
                                init.ExecuteNonQuery()
                            End Using
                        Catch ex As SqlException
                            Throw New Aviso("Instalação SQL não concluída. Executa instalar.sql com uma conta autorizada. Erro SQL " & ex.Number.ToString() & ".")
                        End Try
                    End If
                End Using
            End If
            etapaRD="transação"
            Using tx = cn.BeginTransaction()
                Dim escrever = (op<>"read" AndAlso op<>"project")
                Dim modo = " WITH (UPDLOCK,HOLDLOCK)"
                Using cmd As New SqlCommand("SELECT Estado FROM dbo.RD_Salas" & modo & " WHERE Numero=@n",cn,tx)
                    cmd.Parameters.Add("@n", SqlDbType.VarChar,10).Value = numero
                    etapaRD="leitura de RD_Salas"
                    Dim raw = cmd.ExecuteScalar()
                    Dim s As EstadoRD = Nothing
                    Dim resposta As Object
                    If op="create" Then
                        If raw IsNot Nothing Then Throw New Aviso("Número já usado. Escolhe outro.")
                        etapaRD="preparação da sala"
                        Dim segredo = ChaveNova()
                        Dim titulo = Campo("title").Trim()
                        If titulo.Length < 1 OrElse titulo.Length > 60 Then Throw New Aviso("Indica um título até 60 caracteres.")
                        s = New EstadoRD With {.Admin=Hash(segredo),.Titulo=titulo,.Projetor=ChaveNova()}
                        If Campo("game")<>"" Then s.Jogo=Campo("game")
                        Idade(s.Jogo)
                        Using ativo As New SqlCommand(CatalogoSql,cn,tx)
                            ativo.Parameters.Add("@cats",SqlDbType.VarChar,6).Value=Letras(s.Jogo)
                            If ativo.ExecuteScalar() Is Nothing Then Throw New Aviso("Jogo sem perguntas ativas. Executa jogos.sql na base do jogo.")
                        End Using
                        Dim anfitriao=Regex.Replace(Campo("hostName").Normalize().Trim(),"\s+"," ")
                        If anfitriao.Length>30 OrElse (Campo("hostName")<>"" AndAlso anfitriao="") Then Throw New Aviso("Indica um nome até 30 caracteres.")
                        If anfitriao<>"" Then s.Pessoas.Add(New JogadorRD With {.Id=Guid.NewGuid().ToString("N"),.Nome=anfitriao,.Chave=s.Admin})
                        resposta = New With {.room=numero,.key=segredo}
                        cmd.CommandText="INSERT INTO dbo.RD_Salas(Numero,Estado) VALUES(@n,@s)"
                    Else
                        If raw Is Nothing OrElse Convert.IsDBNull(raw) Then Throw New Aviso("Sala inexistente ou encerrada.")
                        s = json.Deserialize(Of EstadoRD)(DirectCast(raw,String))
                        If op="delete" AndAlso s.Admin=Hash(Campo("key")) Then
                            GravarRonda(cn,tx,numero,s,op)
                            s=Nothing
                            resposta=New With {.deleted=True}
                        Else
                            Dim anterior=s.Fase
                            Dim textoAnterior=s.Texto
                            resposta=Jogar(s,op,cn,tx,numero)
                            If s.Fase<>anterior OrElse s.Texto<>textoAnterior Then escrever=True
                        End If
                        cmd.CommandText="UPDATE dbo.RD_Salas SET Estado=@s,AlteradaUtc=SYSUTCDATETIME() WHERE Numero=@n"
                    End If
                    If escrever Then
                        etapaRD="serialização da sala"
                        cmd.Parameters.Add("@s",SqlDbType.NVarChar,-1).Value=If(s Is Nothing,DirectCast(DBNull.Value,Object),DirectCast(json.Serialize(s),Object))
                        etapaRD="gravação em RD_Salas"
                        cmd.ExecuteNonQuery()
                    End If
                    etapaRD="confirmação SQL"
                    tx.Commit()
                    Return resposta
                End Using
            End Using
        End Using
    End Function

    Private Shared Function ParDe(s As EstadoRD,p As JogadorRD) As JogadorRD
        If p Is Nothing OrElse String.IsNullOrEmpty(p.ParId) Then Return Nothing
        Return s.Pessoas.Find(Function(t) t.Id=p.ParId AndAlso t.ParId=p.Id)
    End Function

    Private Shared Function ParChave(p As JogadorRD) As String
        Return If(String.CompareOrdinal(p.Id,p.ParId)<0,p.Id & "-" & p.ParId,p.ParId & "-" & p.Id)
    End Function

    Private Shared Function Acertou(s As EstadoRD,p As JogadorRD) As Boolean
        Return (s.Pontos.ContainsKey("*" & p.Id) AndAlso s.Pontos("*" & p.Id)=2) OrElse (s.Pontos.ContainsKey("*" & p.ParId) AndAlso s.Pontos("*" & p.ParId)=2)
    End Function

    Private Shared Function PodeVotar(s As EstadoRD, p As JogadorRD) As Boolean
        If p Is Nothing OrElse p.Espera Then Return False
        If s.Carta.StartsWith("L") Then Return p.Id<>s.LeitorId
        If EmPar(s) Then Return ParDe(s,p) IsNot Nothing
        If s.Carta.StartsWith("A") Then Return p.Grupo="T"
        If s.Carta.StartsWith("C") AndAlso Not s.Dupla Then Return p.Grupo="C"
        Return True
    End Function

    Private Shared Function Candidato(s As EstadoRD,p As JogadorRD) As Boolean
        If p Is Nothing OrElse p.Espera OrElse s.Carta="" Then Return False
        Dim cat = s.Carta.Substring(0,1)
        If "ACD".Contains(cat) AndAlso p.Vitorias>=2 Then Return False
        If cat="A" OrElse cat="C" Then Return p.Grupo="T"
        If cat="D" Then Return p.Grupo="C"
        Return True
    End Function

    Private Shared Sub Revelar(s As EstadoRD)
        If s.Carta.StartsWith("L") Then
            Dim sim As Integer
            Dim nao As Integer
            s.Pontos.TryGetValue("*sim",sim)
            s.Pontos.TryGetValue("*nao",nao)
            s.Topo.Add(New ResultadoRD With {.name="Acredito",.n=sim})
            s.Topo.Add(New ResultadoRD With {.name="Estás a inventar",.n=nao})
            s.Fase="result"
            Return
        End If
        If EmPar(s) Then
            Dim acertos As Integer=0
            For Each participante In s.Pessoas
                If ParDe(s,participante) IsNot Nothing AndAlso String.CompareOrdinal(participante.Id,participante.ParId)<0 AndAlso Acertou(s,participante) Then
                    Dim codigo=ParChave(participante)
                    Dim pontos As Integer
                    s.Sintonia.TryGetValue(codigo,pontos)
                    s.Sintonia(codigo)=pontos+1
                    acertos+=1
                End If
            Next
            s.Topo.Add(New ResultadoRD With {.name="Duplas em sintonia",.n=acertos})
            s.Fase="result"
            Return
        End If
        Dim vencedores As New HashSet(Of String)()
        Dim grupos As String() = If(s.Dupla,New String() {"T","C"},New String() {"*"})
        For Each g As String In grupos
            Dim tituloGrupo = If(g="T","Equipa",If(g="C","Acompanhantes",""))
            Dim lista As New List(Of LugarRD)()
            Dim soma As Integer=0
            For Each jogador In s.Pessoas
                Dim pontos As Integer
                If s.Pontos.TryGetValue(g & jogador.Id,pontos) AndAlso pontos>0 Then
                    soma+=pontos
                    lista.Add(New LugarRD With {.id=jogador.Id,.name=jogador.Nome,.n=pontos,.label=tituloGrupo})
                End If
            Next
            Dim posicao As Integer=0
            Dim lugar As Integer=0
            Dim anterior As Integer=-1
            For Each item In lista.OrderByDescending(Function(x) x.n)
                posicao+=1
                If item.n<>anterior Then lugar=posicao
                If lugar>3 Then Exit For
                anterior=item.n
                item.rank=lugar
                item.total=soma
                s.Podio.Add(item)
                If lugar=1 Then
                    s.Topo.Add(New ResultadoRD With {.name=If(g="*","",tituloGrupo & " · ") & item.name,.n=item.n})
                    If vencedores.Add(item.id) AndAlso "ACD".Contains(s.Carta.Substring(0,1)) Then
                        Dim vencedor=s.Pessoas.Find(Function(p) p.Id=item.id)
                        vencedor.Vitorias+=1
                    End If
                End If
            Next
        Next
        s.Fase="result"
    End Sub

    Private Shared Function IndiceSorteado(tamanho As Integer) As Integer
        Return Convert.ToInt32(ChaveNova().Substring(0,7),16) Mod tamanho
    End Function

    Private Shared Sub SortearLeitor(s As EstadoRD)
        Dim disponiveis=s.Pessoas.FindAll(Function(p) Not p.Espera AndAlso Not p.Saida AndAlso Not s.Passaram.Contains(p.Id) AndAlso (Not EmPar(s) OrElse ParDe(s,p) IsNot Nothing))
        If disponiveis.Count=0 Then
            s.LeitorId=""
            s.Fim=0
            Return
        End If
        Dim novos=disponiveis.FindAll(Function(p) Not s.Leitores.Contains(p.Id))
        If novos.Count=0 Then
            s.Leitores=New List(Of String)(s.Passaram)
            novos=disponiveis
        End If
        s.LeitorId=novos(IndiceSorteado(novos.Count)).Id
        s.Leitores.Add(s.LeitorId)
        s.Fim=0
    End Sub

    Private Function SortearCarta(s As EstadoRD,cn As SqlConnection,tx As SqlTransaction) As String
        Dim filtro=Campo("deck")
        Dim permitidas=Letras(s.Jogo)
        If filtro="" OrElse filtro="mix" OrElse (s.Jogo="rd" AndAlso filtro="ABCD") Then filtro=If(s.Jogo="rd","ABCD",If(s.Jogo="adultos","GH",permitidas))
        If Not Regex.IsMatch(filtro,"\A[A-X]{1,6}\z") OrElse Not permitidas.Contains(filtro) Then Throw New Aviso("Baralho indisponível neste jogo.")
        Dim validas As New List(Of String)()
        For Each cat As Char In filtro
            s.Carta=cat.ToString()
            If s.Pessoas.Exists(Function(p) PodeVotar(s,p) AndAlso s.Pessoas.Exists(Function(t) t.Id<>p.Id AndAlso Candidato(s,t))) Then validas.Add(s.Carta)
        Next
        Dim opcoes As New List(Of String)()
        Using cmd As New SqlCommand(CatalogoSql,cn,tx)
            cmd.Parameters.Add("@cats",SqlDbType.VarChar,6).Value=permitidas
            Using rd=cmd.ExecuteReader()
                While rd.Read()
                    Dim cod=rd.GetString(0)
                    If validas.Contains(cod.Substring(0,1)) AndAlso Not s.Lidas.Contains(cod) AndAlso Not s.Excluidas.Contains(cod) Then opcoes.Add(cod)
                End While
            End Using
        End Using
        If opcoes.Count=0 Then Throw New Aviso("Sem cartas disponíveis. Revê os grupos ou muda de baralho.")
        Return opcoes(IndiceSorteado(opcoes.Count))
    End Function

    Private Function Jogar(s As EstadoRD,op As String,cn As SqlConnection,tx As SqlTransaction,numero As String) As Object
        Dim assinatura = Hash(Campo("key"))
        Dim gestor = s.Admin=assinatura
        Dim proj = op="project" AndAlso Campo("key")<>"" AndAlso s.Projetor=Campo("key")
        Dim pessoa = s.Pessoas.Find(Function(p) p.Chave=assinatura)
        Dim token As String = Nothing
        Dim instante = Agora()
        If op="join" AndAlso pessoa Is Nothing Then
            Idade(s.Jogo)
            If s.Fechada OrElse gestor Then Throw New Aviso("Entradas fechadas. Fala com a organização.")
            Dim nome = Regex.Replace(Campo("name").Normalize().Trim(),"\s+"," ")
            If nome.Length<1 OrElse nome.Length>30 Then Throw New Aviso("Indica um nome até 30 caracteres.")
            If s.Pessoas.Count>=150 Then Throw New Aviso("Sala cheia.")
            If s.Pessoas.Exists(Function(p) String.Equals(p.Nome,nome,StringComparison.OrdinalIgnoreCase)) Then Throw New Aviso("Nome repetido. Acrescenta uma inicial.")
            token=ChaveNova()
            pessoa=New JogadorRD With {.Id=Guid.NewGuid().ToString("N"),.Nome=nome,.Chave=Hash(token),.Espera=(s.Fase<>"lobby")}
            s.Pessoas.Add(pessoa)
        End If
        If Not gestor AndAlso Not proj AndAlso pessoa Is Nothing Then Throw New Aviso("Sessão inválida.")
        ' Recupera apenas a ronda atual se a versão anterior guardou o código como texto.
        If (op="read" OrElse proj) AndAlso s.Carta<>"" AndAlso s.Texto=s.Carta Then
            Dim recuperado=TextoDaCarta(cn,tx,s.Carta)
            If Not String.IsNullOrWhiteSpace(recuperado) AndAlso recuperado<>s.Carta Then
                Using reparar As New SqlCommand("UPDATE dbo.RD_Rondas SET Texto=@texto WHERE Numero=@sala AND Ronda=@ronda AND Texto=Pergunta",cn,tx)
                    reparar.Parameters.Add("@sala",SqlDbType.VarChar,10).Value=numero
                    reparar.Parameters.Add("@ronda",SqlDbType.Char,64).Value=s.Ronda
                    reparar.Parameters.Add("@texto",SqlDbType.NVarChar,400).Value=recuperado
                    reparar.ExecuteNonQuery()
                End Using
                s.Texto=recuperado
            End If
        End If
        Dim leitura = s.Semi AndAlso s.Fase="vote" AndAlso s.Fim=0
        If Not leitura AndAlso s.Semi AndAlso s.Fase="vote" AndAlso instante>=s.Fim AndAlso (op="read" OrElse proj) Then
            Revelar(s)
            GravarRonda(cn,tx,numero,s,"show")
        ElseIf op="judge" OrElse op="juryVote" Then
            If s.Jogo<>"adultos" OrElse s.Fase<>"result" OrElse Campo("round")<>s.Ronda Then Throw New Aviso("Ronda indisponível.")
            If op="judge" Then
                If Not gestor OrElse Not s.AceitouJuri OrElse s.Orador="" OrElse instante<s.Fim OrElse s.JuriAte<>0 Then Throw New Aviso("Veredito indisponível.")
                s.Julgado=s.Orador
                s.JuriAte=instante+10000L
            Else
                If pessoa Is Nothing OrElse pessoa.Espera OrElse pessoa.Id=s.Julgado OrElse s.Jurados.Contains(pessoa.Id) OrElse instante>=s.JuriAte Then Throw New Aviso("Voto indisponível.")
                If Campo("id")<>"sim" AndAlso Campo("id")<>"nao" Then Throw New Aviso("Escolha inválida.")
                s.Jurados.Add(pessoa.Id)
                If Campo("id")="sim" Then s.Inocentes+=1
            End If
        ElseIf op="reply" OrElse op="finishReply" OrElse op="decline" Then
            If s.Fase<>"result" OrElse Campo("round")<>s.Ronda Then Throw New Aviso("A ronda já mudou.")
            If instante<s.JuriAte Then Throw New Aviso("Aguarda o veredito.")
            Dim indicado=Campo("id")
            If op="reply" Then
                If Not gestor OrElse (s.Orador<>"" AndAlso instante<s.Fim) OrElse s.Ouvidos.Contains(indicado) OrElse Not s.Podio.Exists(Function(x) x.rank=1 AndAlso x.id=indicado) Then Throw New Aviso("Direito de resposta indisponível.")
                s.AceitouJuri=False
                s.Orador=indicado
                s.Ouvidos.Add(indicado)
                s.Fim=instante+30000L
            Else
                If s.Orador="" OrElse indicado<>s.Orador OrElse instante>=s.Fim OrElse (Not gestor AndAlso (pessoa Is Nothing OrElse pessoa.Id<>s.Orador)) Then Throw New Aviso("Resposta indisponível.")
                s.AceitouJuri=(s.Jogo="adultos" AndAlso op="finishReply" AndAlso pessoa IsNot Nothing AndAlso pessoa.Id=s.Orador)
                If Not s.AceitouJuri Then s.Orador=""
                s.Fim=instante
            End If
        ElseIf op="partner" Then
            Dim destino=Campo("id")
            If pessoa Is Nothing OrElse s.Fase<>"lobby" OrElse (destino<>"" AndAlso (pessoa.Id=destino OrElse Not s.Pessoas.Exists(Function(p) p.Id=destino))) Then Throw New Aviso("Par indisponível.")
            pessoa.ParId=destino
        ElseIf op="pass" OrElse op="ready" Then
            If Not leitura OrElse Campo("round")<>s.Ronda OrElse (Not gestor AndAlso (pessoa Is Nothing OrElse pessoa.Id<>s.LeitorId)) Then Throw New Aviso("A leitura já mudou.")
            If s.Carta.StartsWith("L") AndAlso op="ready" AndAlso s.LeitorId<>"" AndAlso (pessoa Is Nothing OrElse pessoa.Id<>s.LeitorId) Then Throw New Aviso("Só quem conta a história pode abrir esta votação.")
            If op="pass" Then
                If s.LeitorId="" Then Throw New Aviso("Todos passaram.")
                s.Passaram.Add(s.LeitorId)
                SortearLeitor(s)
            Else
                If s.Carta.StartsWith("L") AndAlso s.LeitorId="" AndAlso pessoa IsNot Nothing Then s.LeitorId=pessoa.Id
                s.Fim=instante+s.Duracao
            End If
        ElseIf op="vote" Then
            If leitura OrElse s.Fase<>"vote" OrElse instante>=s.Fim OrElse Campo("round")<>s.Ronda OrElse Not PodeVotar(s,pessoa) OrElse s.Votaram.Contains(pessoa.Id) Then Throw New Aviso("Voto indisponível.")
            If Not body.ContainsKey("target") OrElse Not TypeOf body("target") Is String Then Throw New Aviso("Escolha inválida.")
            Dim alvo = Campo("target")
            If alvo<>"" Then
                Dim candidatoVoto = s.Pessoas.Find(Function(p) p.Id=alvo)
                If s.Carta.StartsWith("L") Then
                    If alvo<>"sim" AndAlso alvo<>"nao" Then Throw New Aviso("Escolha inválida.")
                ElseIf EmPar(s) Then
                    If alvo<>pessoa.Id AndAlso alvo<>pessoa.ParId Then Throw New Aviso("Escolha inválida.")
                ElseIf Not Candidato(s,candidatoVoto) OrElse (alvo=pessoa.Id AndAlso Not Proprio(s)) Then
                    Throw New Aviso("Escolha inválida.")
                End If
                Dim indice = If(s.Dupla,pessoa.Grupo,"*") & alvo
                Dim total As Integer
                s.Pontos.TryGetValue(indice,total)
                s.Pontos(indice)=total+1
            End If
            s.Votaram.Add(pessoa.Id)
        ElseIf op<>"read" AndAlso op<>"join" AndAlso Not proj Then
            If Not gestor Then Throw New Aviso("Apenas o apresentador pode fazer isso.")
            If op<>"lock" AndAlso op<>"group" AndAlso op<>"remove" AndAlso s.Fase="result" AndAlso s.Orador<>"" AndAlso instante<s.Fim Then Throw New Aviso("Termina primeiro o direito de resposta.")
            If instante<s.JuriAte Then Throw New Aviso("Aguarda o veredito.")
            Dim sorteio=(op="draw")
            If sorteio Then op="start"
            If op="skip" Then
                If s.Fase<>"vote" OrElse Campo("round")<>s.Ronda OrElse (s.Semi AndAlso Not leitura AndAlso instante>=s.Fim) Then Throw New Aviso("Ronda terminada.")
                op="lobby"
            End If
            Select Case op
                Case "exclude"
                    Dim excluir=Campo("id")
                    If s.Fase<>"lobby" OrElse Not Regex.IsMatch(excluir,"\A[A-X][0-9]{2}\z") OrElse Not Letras(s.Jogo).Contains(excluir.Substring(0,1)) Then Throw New Aviso("Carta indisponível.")
                    If Not s.Excluidas.Remove(excluir) Then s.Excluidas.Add(excluir)
                Case "extend"
                    If s.Fase<>"vote" OrElse Campo("round")<>s.Ronda OrElse instante>=s.Fim Then Throw New Aviso("Ronda terminada.")
                    If Not leitura Then s.Duracao+=15000L
                    s.Fim+=15000L
                Case "lobby","start"
                    If op="start" AndAlso s.Fase="vote" Then Throw New Aviso("Termina primeiro a votação.")
                    s.Pessoas.RemoveAll(Function(p) p.Saida)
                    For Each participante In s.Pessoas
                        participante.Espera=False
                    Next
                    If s.Carta<>"" AndAlso Not s.Lidas.Contains(s.Carta) Then s.Lidas.Add(s.Carta)
                    Select Case Campo("seconds")
                        Case "15","30","45","60"
                            s.Duracao=CLng(Campo("seconds"))*1000L
                        Case Else
                            s.Duracao=30000L
                    End Select
                    s.Grande=(s.Pessoas.Count>10)
                    s.AceitouJuri=False
                    s.JuriAte=0
                    s.Julgado=""
                    s.Jurados.Clear()
                    s.Inocentes=0
                    s.ParesAdultos=s.Jogo="adultos" AndAlso body.ContainsKey("pairsMode") AndAlso Object.Equals(body("pairsMode"),True)
                    s.Semi=sorteio
                    s.LeitorId=""
                    s.Passaram.Clear()
                    s.Topo.Clear()
                    s.Orador=""
                    s.Podio.Clear()
                    s.Ouvidos.Clear()
                    s.Votaram.Clear()
                    s.Pontos.Clear()
                    s.Dupla=False
                    s.Carta=""
                    s.Texto=""
                    s.Fase="lobby"
                    s.Fim=0
                    If op="start" Then
                        Dim carta=If(sorteio,SortearCarta(s,cn,tx),Campo("card"))
                        If Not Regex.IsMatch(carta,"\A[A-X][0-9]{2}\z") OrElse Not Letras(s.Jogo).Contains(carta.Substring(0,1)) OrElse s.Excluidas.Contains(carta) Then Throw New Aviso("Carta inválida.")
                        s.Carta=carta
                        If carta.StartsWith("L") Then s.Semi=True
                        s.Ronda=ChaveNova()
                        If Not s.Lidas.Contains(carta) Then s.Lidas.Add(carta)
                        s.Dupla=Not sorteio AndAlso carta.StartsWith("C") AndAlso body.ContainsKey("compare") AndAlso Object.Equals(body("compare"),True)
                        s.Fase="vote"
                        If EmPar(s) AndAlso Not s.Pessoas.Exists(Function(p) ParDe(s,p) IsNot Nothing) Then Throw New Aviso("Formem uma dupla na sala de espera.")
                        If s.Fase="vote" AndAlso Not s.Pessoas.Exists(Function(p) PodeVotar(s,p) AndAlso s.Pessoas.Exists(Function(t) t.Id<>p.Id AndAlso Candidato(s,t))) Then Throw New Aviso("Revê os grupos. Faltam votantes ou candidatos.")
                        s.Fim=instante+s.Duracao
                        If s.Semi Then SortearLeitor(s)
                    End If
                Case "show"
                    If leitura OrElse s.Fase<>"vote" Then Throw New Aviso("Não há votação em curso.")
                    Revelar(s)
                Case "lock","group","remove"
                    If op="lock" Then
                        s.Fechada=Not s.Fechada
                    Else
                        Dim membro=s.Pessoas.Find(Function(p) p.Id=Campo("id"))
                        If membro Is Nothing Then Throw New Aviso("Participante inexistente.")
                        If op="group" Then
                            If s.Fase<>"lobby" AndAlso Not membro.Espera Then Throw New Aviso("Muda o grupo na sala de espera.")
                            membro.Grupo=If(membro.Grupo="T","C","T")
                        Else
                            If membro Is pessoa Then Throw New Aviso("O moderador não pode retirar-se.")
                            If s.Fase="lobby" OrElse membro.Espera Then
                                s.Pessoas.Remove(membro)
                            Else
                                membro.Saida=True
                                If leitura AndAlso s.LeitorId=membro.Id Then SortearLeitor(s)
                            End If
                        End If
                    End If
                Case Else
                    Throw New Aviso("Operação inválida.")
            End Select
        End If
        If op="start" OrElse op="show" OrElse op="vote" OrElse op="lobby" Then GravarRonda(cn,tx,numero,s,op)
        leitura=s.Semi AndAlso s.Fase="vote" AndAlso s.Fim=0
        Dim escolhido=s.Pessoas.Find(Function(p) p.Id=s.LeitorId)
        Dim minhaVez=leitura AndAlso If(s.LeitorId="",gestor,pessoa IsNot Nothing AndAlso pessoa.Id=s.LeitorId)
        Dim ocultar=leitura AndAlso Not minhaVez
        Dim lista As New List(Of Object)()
        Dim escolhas As List(Of Object)=Nothing
        Dim votou = pessoa IsNot Nothing AndAlso s.Votaram.Contains(pessoa.Id)
        If pessoa IsNot Nothing AndAlso pessoa.Espera Then
            Return New With {.game=s.Jogo,.phase="waiting",.title=s.Titulo,.who=pessoa.Nome,.count=s.Pessoas.Count,.[left]=0,.token=token}
        End If
        If gestor Then
            For Each membro In s.Pessoas
                lista.Add(New With {.id=membro.Id,.name=membro.Nome,.[group]=membro.Grupo,.self=(membro Is pessoa),.waiting=membro.Espera,.leaving=membro.Saida})
            Next
        End If
        Dim parceiro=ParDe(s,pessoa)
        Dim membros As List(Of Object)=Nothing
        Dim totalPares As Integer=0
        Dim saldo As Integer=0
        If parceiro IsNot Nothing Then s.Sintonia.TryGetValue(ParChave(pessoa),saldo)
        If pessoa IsNot Nothing AndAlso s.Fase="lobby" Then membros=New List(Of Object)()
        For Each registo In s.Pessoas
            If membros IsNot Nothing AndAlso registo IsNot pessoa Then membros.Add(New With {.id=registo.Id,.name=registo.Nome})
            If ParDe(s,registo) IsNot Nothing AndAlso String.CompareOrdinal(registo.Id,registo.ParId)<0 Then totalPares+=1
        Next
        If Not leitura AndAlso s.Fase="vote" AndAlso instante<s.Fim AndAlso Not votou AndAlso PodeVotar(s,pessoa) Then
            escolhas=New List(Of Object)()
            If s.Carta.StartsWith("L") Then
                escolhas.Add(New With {.id="sim",.name="Acredito"})
                escolhas.Add(New With {.id="nao",.name="Estás a inventar"})
            ElseIf EmPar(s) Then
                escolhas.Add(New With {.id=pessoa.Id,.name="Eu"})
                escolhas.Add(New With {.id=parceiro.Id,.name="O meu par · " & parceiro.Nome})
            Else
            If Proprio(s) Then escolhas.Add(New With {.id=pessoa.Id,.name=pessoa.Nome,.self=True})
            For Each membro In s.Pessoas
                If membro IsNot pessoa AndAlso Candidato(s,membro) Then escolhas.Add(New With {.id=membro.Id,.name=membro.Nome})
            Next
            End If
        End If
        Dim fala=s.Fase="result" AndAlso s.Orador<>"" AndAlso instante<s.Fim
        Dim resultados=s.Fase="result" AndAlso Not EmPar(s)
        Dim nomeOrador As String=""
        If fala Then nomeOrador=s.Pessoas.Find(Function(p) p.Id=s.Orador).Nome
        Dim emJuri=instante<s.JuriAte
        Dim veredito=s.JuriAte>0 AndAlso Not emJuri
        Dim julgado=s.Pessoas.Find(Function(p) p.Id=s.Julgado)
        Dim autor=s.Pessoas.Find(Function(p) p.Id=s.Orador)
        Dim podeJulgar=emJuri AndAlso pessoa IsNot Nothing AndAlso Not pessoa.Espera AndAlso pessoa.Id<>s.Julgado AndAlso Not s.Jurados.Contains(pessoa.Id)
        Return New With {.game=s.Jogo,.narrator=(s.Carta.StartsWith("L") AndAlso pessoa IsNot Nothing AndAlso pessoa.Id=s.LeitorId),.pairedMode=EmPar(s),.confess=(s.Carta.StartsWith("L") AndAlso (Not leitura OrElse minhaVez OrElse gestor)),.excluded=If(gestor,s.Excluidas,Nothing),
            .jury=emJuri,.canJudge=podeJulgar,.defendant=If(julgado Is Nothing,"",julgado.Nome),
            .judgeName=If(s.AceitouJuri AndAlso s.Jogo="adultos" AndAlso gestor AndAlso Not fala AndAlso autor IsNot Nothing AndAlso s.JuriAte=0,autor.Nome,""),
            .yes=If(veredito,s.Inocentes,0),.no=If(veredito,s.Jurados.Count-s.Inocentes,0),
            .podium=s.Podio,.replied=If(gestor,s.Ouvidos,New List(Of String)()),
            .speaker=nomeOrador,.speakerId=If(fala,s.Orador,""),.myReply=(fala AndAlso pessoa IsNot Nothing AndAlso pessoa.Id=s.Orador),
            .validVotes=If(resultados,s.Pontos.Values.Sum(),0),.eligibleCount=If(resultados,s.Pessoas.FindAll(Function(p) PodeVotar(s,p)).Count,0),
            .large=s.Grande,.members=membros,.chosen=If(pessoa Is Nothing,"",pessoa.ParId),.paired=If(parceiro Is Nothing,"",parceiro.Nome),.pairs=totalPares,.score=saldo,
            .hit=(s.Fase="result" AndAlso EmPar(s) AndAlso parceiro IsNot Nothing AndAlso Acertou(s,pessoa)),.title=s.Titulo,.prompt=If(ocultar,"",s.Texto),.[lock]=s.Fechada,.phase=If(leitura,"reading",s.Fase),.card=If(ocultar,"",s.Carta),.round=s.Ronda,
            .[auto]=s.Semi,.reader=If(leitura AndAlso escolhido IsNot Nothing,escolhido.Nome,""),.mine=minhaVez,
            .compare=s.Dupla,.[left]=Math.Max(0L,If(emJuri,s.JuriAte,s.Fim)-instante),.top=s.Topo,.roster=lista,.options=escolhas,
            .count=s.Pessoas.Count,.votes=s.Votaram.Count,.voted=votou,.token=token,
            .who=If(pessoa Is Nothing,"",pessoa.Nome),.[group]=If(pessoa Is Nothing,"",pessoa.Grupo),
            .displayKey=If(gestor,s.Projetor,Nothing)}
    End Function
End Class
