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
    Public Property Vitorias As Integer
End Class

Public Class ResultadoRD
    Public Property name As String
    Public Property n As Integer
End Class

Public Class EstadoRD
    Public Property Titulo As String
    Public Property Admin As String
    Public Property Projetor As String
    Public Property Fechada As Boolean
    Public Property Fase As String = "lobby"
    Public Property Carta As String = ""
    Public Property Texto As String = ""
    Public Property Ronda As String = ""
    Public Property Fim As Long
    Public Property Dupla As Boolean
    Public Property Pessoas As New List(Of JogadorRD)()
    Public Property Votaram As New List(Of String)()
    Public Property Pontos As New Dictionary(Of String, Integer)()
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
            res.Write(json.Serialize(New With {.[error]="Serviço indisponível. Confirma a configuração do servidor."}))
        End Try
    End Sub

    Private Const CatalogoSql As String = "SELECT p.Codigo,p.Texto FROM dbo.RD_Perguntas p JOIN dbo.RD_Categorias c ON c.Codigo=p.Categoria WHERE p.Ativa=1 AND c.Ativa=1"

    Private Function Cartas(cn As SqlConnection) As Object
        Dim itens As New Dictionary(Of String,String)()
        Using cmd As New SqlCommand(CatalogoSql & " ORDER BY p.Codigo",cn)
            Using leitor = cmd.ExecuteReader()
                While leitor.Read()
                    itens.Add(leitor.GetString(0),leitor.GetString(1))
                End While
            End Using
        End Using
        Return New With {.questions=itens}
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
                cmd.CommandText=CatalogoSql & " AND p.Codigo=@c"
                Dim texto=TryCast(cmd.ExecuteScalar(),String)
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
            Dim pin = ConfigurationManager.AppSettings("RD_CODIGO")
            If String.IsNullOrWhiteSpace(pin) OrElse pin.Length < 16 OrElse Campo("code") <> pin Then Throw New Aviso("Código de criação inválido.")
            numero = Campo("number")
            If numero = "" Then numero = (10000000 + (Convert.ToInt32(ChaveNova().Substring(0,7),16) Mod 90000000)).ToString()
        End If
        If op<>"catalog" AndAlso Not Regex.IsMatch(numero,"\A[0-9]{4,10}\z") Then Throw New Aviso("Usa entre 4 e 10 algarismos.")
        Using cn As New SqlConnection(ConfigurationManager.AppSettings("RD_SQL"))
            cn.Open()
            If op="catalog" Then Return Cartas(cn)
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
            Using tx = cn.BeginTransaction()
                Dim modo = If(op="read" OrElse op="project",""," WITH (UPDLOCK,HOLDLOCK)")
                Using cmd As New SqlCommand("SELECT Estado FROM dbo.RD_Salas" & modo & " WHERE Numero=@n",cn,tx)
                    cmd.Parameters.Add("@n", SqlDbType.VarChar,10).Value = numero
                    Dim raw = cmd.ExecuteScalar()
                    Dim s As EstadoRD = Nothing
                    Dim resposta As Object
                    If op="create" Then
                        If raw IsNot Nothing Then Throw New Aviso("Número já usado. Escolhe outro.")
                        Dim segredo = ChaveNova()
                        Dim titulo = Campo("title").Trim()
                        If titulo.Length < 1 OrElse titulo.Length > 60 Then Throw New Aviso("Indica um título até 60 caracteres.")
                        s = New EstadoRD With {.Admin=Hash(segredo),.Titulo=titulo,.Projetor=ChaveNova()}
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
                            resposta=Jogar(s,op,cn,tx,numero)
                        End If
                        cmd.CommandText="UPDATE dbo.RD_Salas SET Estado=@s,AlteradaUtc=SYSUTCDATETIME() WHERE Numero=@n"
                    End If
                    If modo<>"" Then
                        cmd.Parameters.Add("@s",SqlDbType.NVarChar,-1).Value=If(s Is Nothing,DirectCast(DBNull.Value,Object),DirectCast(json.Serialize(s),Object))
                        cmd.ExecuteNonQuery()
                    End If
                    tx.Commit()
                    Return resposta
                End Using
            End Using
        End Using
    End Function

    Private Shared Function PodeVotar(s As EstadoRD, p As JogadorRD) As Boolean
        If p Is Nothing Then Return False
        If s.Carta.StartsWith("A") Then Return p.Grupo="T"
        If s.Carta.StartsWith("C") AndAlso Not s.Dupla Then Return p.Grupo="C"
        Return True
    End Function

    Private Shared Function Candidato(s As EstadoRD,p As JogadorRD) As Boolean
        If p Is Nothing OrElse s.Carta="" Then Return False
        Dim cat = s.Carta.Substring(0,1)
        If "ABCD".Contains(cat) AndAlso p.Vitorias>=2 Then Return False
        If cat="A" OrElse cat="C" Then Return p.Grupo="T"
        If cat="D" Then Return p.Grupo="C"
        Return True
    End Function

    Private Shared Sub Revelar(s As EstadoRD)
        Dim vencedores As New HashSet(Of String)()
        Dim grupos As String() = If(s.Dupla,New String() {"T","C"},New String() {"*"})
        For Each g As String In grupos
            Dim maior As Integer = 0
            Dim etiqueta = If(g="T","Equipa · ",If(g="C","Acompanhantes · ",""))
            For Each jogador In s.Pessoas
                Dim pontos As Integer
                If s.Pontos.TryGetValue(g & jogador.Id,pontos) Then maior=Math.Max(maior,pontos)
            Next
            If maior=0 Then Continue For
            For Each jogador In s.Pessoas
                Dim pontos As Integer
                If s.Pontos.TryGetValue(g & jogador.Id,pontos) AndAlso pontos=maior Then
                    s.Topo.Add(New ResultadoRD With {.name=etiqueta & jogador.Nome,.n=maior})
                    If vencedores.Add(jogador.Id) AndAlso Not s.Carta.StartsWith("E") Then jogador.Vitorias+=1
                End If
            Next
        Next
        s.Fase="result"
    End Sub

    Private Function Jogar(s As EstadoRD,op As String,cn As SqlConnection,tx As SqlTransaction,numero As String) As Object
        Dim assinatura = Hash(Campo("key"))
        Dim gestor = s.Admin=assinatura
        Dim proj = op="project" AndAlso Campo("key")<>"" AndAlso s.Projetor=Campo("key")
        Dim pessoa = s.Pessoas.Find(Function(p) p.Chave=assinatura)
        Dim token As String = Nothing
        Dim instante = Agora()
        If op="join" AndAlso pessoa Is Nothing Then
            If s.Fechada OrElse s.Fase<>"lobby" Then Throw New Aviso("Entradas fechadas. Fala com a organização.")
            Dim nome = Regex.Replace(Campo("name").Normalize().Trim(),"\s+"," ")
            If nome.Length<1 OrElse nome.Length>30 Then Throw New Aviso("Indica um nome até 30 caracteres.")
            If s.Pessoas.Count>=150 Then Throw New Aviso("Sala cheia.")
            If s.Pessoas.Exists(Function(p) String.Equals(p.Nome,nome,StringComparison.OrdinalIgnoreCase)) Then Throw New Aviso("Nome repetido. Acrescenta uma inicial.")
            token=ChaveNova()
            pessoa=New JogadorRD With {.Id=Guid.NewGuid().ToString("N"),.Nome=nome,.Chave=Hash(token)}
            s.Pessoas.Add(pessoa)
        End If
        If Not gestor AndAlso Not proj AndAlso pessoa Is Nothing Then Throw New Aviso("Sessão inválida.")
        If op="vote" Then
            If s.Fase<>"vote" OrElse instante>=s.Fim OrElse Campo("round")<>s.Ronda OrElse Not PodeVotar(s,pessoa) OrElse s.Votaram.Contains(pessoa.Id) Then Throw New Aviso("Voto indisponível.")
            If Not body.ContainsKey("target") OrElse Not TypeOf body("target") Is String Then Throw New Aviso("Escolha inválida.")
            Dim alvo = Campo("target")
            If alvo<>"" Then
                Dim candidatoVoto = s.Pessoas.Find(Function(p) p.Id=alvo)
                If Not Candidato(s,candidatoVoto) OrElse alvo=pessoa.Id Then Throw New Aviso("Escolha inválida.")
                Dim indice = If(s.Dupla,pessoa.Grupo,"*") & alvo
                Dim total As Integer
                s.Pontos.TryGetValue(indice,total)
                s.Pontos(indice)=total+1
            End If
            s.Votaram.Add(pessoa.Id)
        ElseIf op<>"read" AndAlso op<>"join" AndAlso Not proj Then
            If Not gestor Then Throw New Aviso("Apenas o apresentador pode fazer isso.")
            Select Case op
                Case "lobby","start"
                    If op="start" AndAlso s.Fase="vote" Then Throw New Aviso("Termina primeiro a votação.")
                    s.Topo.Clear()
                    s.Votaram.Clear()
                    s.Pontos.Clear()
                    s.Dupla=False
                    s.Carta=""
                    s.Texto=""
                    s.Fase="lobby"
                    s.Fim=0
                    If op="start" Then
                        Dim carta=Campo("card")
                        If Not Regex.IsMatch(carta,"\A[A-F][0-9]{2}\z") Then Throw New Aviso("Carta inválida.")
                        s.Carta=carta
                        s.Ronda=ChaveNova()
                        s.Dupla=carta.StartsWith("C") AndAlso body.ContainsKey("compare") AndAlso Object.Equals(body("compare"),True)
                        s.Fase=If(carta.StartsWith("F"),"pair","vote")
                        If s.Fase="vote" AndAlso Not s.Pessoas.Exists(Function(p) PodeVotar(s,p) AndAlso s.Pessoas.Exists(Function(t) t.Id<>p.Id AndAlso Candidato(s,t))) Then Throw New Aviso("Revê os grupos. Faltam votantes ou candidatos.")
                        s.Fim=instante+30000
                    End If
                Case "show"
                    If s.Fase<>"vote" Then Throw New Aviso("Não há votação em curso.")
                    Revelar(s)
                Case "lock","group","remove"
                    If s.Fase<>"lobby" Then Throw New Aviso("Volta à sala de espera.")
                    If op="lock" Then
                        s.Fechada=Not s.Fechada
                    Else
                        Dim membro=s.Pessoas.Find(Function(p) p.Id=Campo("id"))
                        If membro Is Nothing Then Throw New Aviso("Participante inexistente.")
                        If op="group" Then
                            membro.Grupo=If(membro.Grupo="T","C","T")
                        Else
                            s.Pessoas.Remove(membro)
                        End If
                    End If
                Case Else
                    Throw New Aviso("Operação inválida.")
            End Select
        End If
        If op="start" OrElse op="show" OrElse op="vote" OrElse op="lobby" Then GravarRonda(cn,tx,numero,s,op)
        Dim lista As New List(Of Object)()
        Dim escolhas As List(Of Object)=Nothing
        Dim votou = pessoa IsNot Nothing AndAlso s.Votaram.Contains(pessoa.Id)
        If gestor AndAlso s.Fase="lobby" Then
            For Each membro In s.Pessoas
                lista.Add(New With {.id=membro.Id,.name=membro.Nome,.[group]=membro.Grupo})
            Next
        End If
        If s.Fase="vote" AndAlso instante<s.Fim AndAlso Not votou AndAlso PodeVotar(s,pessoa) Then
            escolhas=New List(Of Object)()
            For Each membro In s.Pessoas
                If membro IsNot pessoa AndAlso Candidato(s,membro) Then escolhas.Add(New With {.id=membro.Id,.name=membro.Nome})
            Next
        End If
        Return New With {.title=s.Titulo,.prompt=s.Texto,.[lock]=s.Fechada,.phase=s.Fase,.card=s.Carta,.round=s.Ronda,
            .compare=s.Dupla,.[left]=Math.Max(0L,s.Fim-instante),.top=s.Topo,.roster=lista,.options=escolhas,
            .count=s.Pessoas.Count,.votes=s.Votaram.Count,.voted=votou,.token=token,
            .who=If(pessoa Is Nothing,"",pessoa.Nome),.[group]=If(pessoa Is Nothing,"",pessoa.Grupo),
            .displayKey=If(gestor,s.Projetor,Nothing)}
    End Function
End Class
