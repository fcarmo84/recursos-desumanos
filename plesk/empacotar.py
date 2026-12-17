"""Executar a partir de qualquer pasta com Python 3."""
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
from xml.etree import ElementTree
root=Path(__file__).resolve().parent
site=root/'site'
for p in (root/'privado.exemplo.config',site/'Web.config'):
    ElementTree.parse(p)
with ZipFile(root.parent.parent/'Recursos-Desumanos-Plesk.zip','w',ZIP_DEFLATED) as z:
    z.writestr('00-COMECAR-AQUI.txt',b'\xef\xbb\xbf'+(root/'00-COMECAR-AQUI.txt').read_text(encoding='utf8').replace('\n','\r\n').encode())
    for f in ['Web.config','Inicio.aspx','Global.asax','api.ashx','App_Code/SalaApi.vb','config.js']:
        data=(site/f).read_bytes()
        if f.endswith('.vb'):data=b'\xef\xbb\xbf'+data
        z.writestr('site/'+f,data)
    for f in ['app.js','style.css','routes.js','qr.js','LICENSE-QR.txt']:
        z.write(root.parent/'docs'/f,'site/'+f)
    z.write(root/'privado.exemplo.config','site/App_Data/privado.config')
    z.writestr('site/App_Data/instalar.sql',(root/'instalar.sql').read_bytes())
    for f in ['JOGOS.md','jogos.sql','testar-jogos.ps1','instalar.sql','verificar.sql','LEIA-ME.md','teste.ps1','configurar.ps1']:
        z.writestr(f,b'\xef\xbb\xbf'+(root/f).read_bytes())

# Atualização para quem já instalou Recursos Desumanos. Mantém os segredos locais.
out=root.parent.parent
with ZipFile(out/'Recursos-Desumanos-Plesk.zip') as src, ZipFile(out/'Jogos-P2025-Site.zip','w',ZIP_DEFLATED) as z:
    for f in ['App_Code/SalaApi.vb','Inicio.aspx','app.js','style.css','config.js','routes.js','qr.js','LICENSE-QR.txt','api.ashx','Global.asax']:
        z.writestr(f,src.read('site/'+f))
for name in ['jogos.sql','testar-jogos.ps1']:
    (out/name).write_bytes(bytes.fromhex('efbbbf')+(root/name).read_bytes())
with ZipFile(out/'Jogos-P2025-Atualizacao.zip','w',ZIP_DEFLATED) as z:
    z.writestr('00-COMECAR-AQUI.txt',bytes.fromhex('efbbbf')+(root/'JOGOS.md').read_text(encoding='utf8').replace('\n','\r\n').encode())
    for name in ['jogos.sql','Jogos-P2025-Site.zip','testar-jogos.ps1']:
        z.write(out/name,name)
