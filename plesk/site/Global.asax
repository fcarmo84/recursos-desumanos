<%@ Application Language="VB" %>
<script runat="server">
Sub Application_BeginRequest(sender As Object, e As EventArgs)
    Dim path As String = Request.Url.AbsolutePath
    If path = "/" OrElse System.Text.RegularExpressions.Regex.IsMatch(path, "^/(admin|[st][0-9]{4,10})/?$") Then
        Context.RewritePath("~/Inicio.aspx", False)
    ElseIf path = "/api" OrElse path = "/api/" Then
        Context.RewritePath("~/api.ashx", False)
    End If
End Sub
</script>
