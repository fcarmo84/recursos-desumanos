function roomRoute(address){
 const url=new URL(address)
 const direct=url.pathname.match(/\/[st](\d{4,10})\/?$/)
 const old=url.searchParams.get('sala')
 const room=direct?direct[1]:old&&/^(?:\d{4,10}|[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})$/.test(old)?old:null
 const path=direct?url.pathname.slice(0,direct.index+1):url.pathname.replace(/\/(admin|Inicio\.aspx)\/?$/i,"/").replace(/index\.html$/,'').replace(/\/?$/,'/')
 const base=url.origin+path
 const link=id=>base+(/^\d{4,10}$/.test(id)?'s'+id:'?sala='+encodeURIComponent(id))
 return {room,base,link}
}
