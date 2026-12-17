"""Executar a partir de qualquer pasta com Python 3."""
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
from xml.etree import ElementTree
root=Path(__file__).resolve().parent
site=root/'site'
for p in (root/'privado.exemplo.config',site/'Web.config'):
    ElementTree.parse(p)
with ZipFile(root.parent.parent/'Recursos-Desumanos-Plesk.zip','w',ZIP_DEFLATED) as z:
    for f in ['Web.config','Inicio.aspx','Global.asax','api.ashx','App_Code/SalaApi.vb','config.js']:
        data=(site/f).read_bytes()
        if f.endswith('.vb'):data=b'\xef\xbb\xbf'+data
        z.writestr('site/'+f,data)
    for f in ['app.js','style.css','questions.js','routes.js','qr.js','LICENSE-QR.txt']:
        z.write(root.parent/'docs'/f,'site/'+f)
    z.write(root/'privado.exemplo.config','site/App_Data/privado.config')
    for f in ['instalar.sql','LEIA-ME.md','teste.ps1']:
        z.write(root/f,f)
