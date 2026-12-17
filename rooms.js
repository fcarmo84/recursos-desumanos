// O número identifica a sala. Nunca autoriza o acesso de gestão.
export function idFor(requested,uuid){
 if(requested===undefined||requested==='')return String(10000000+(parseInt(uuid().slice(0,8),16)%90000000))
 if(typeof requested!=='string'||!/^\d{4,10}$/.test(requested))throw Error('Indica entre 4 e 10 algarismos.')
 return requested
}
export function validRoom(id){
 return typeof id==='string'&&/^(?:\d{4,10}|[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})$/.test(id)
}
export const taken='Este número já foi usado. Escolhe outro.'
