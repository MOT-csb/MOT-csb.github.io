// 保存：この端末（localStorage）と、Claudeのアカウント（db）。どちらにもないときはファイルだけ
const Store=(()=>{
  const K='msxspr:',L={};let ls=null;try{ls=window.localStorage;ls.setItem(K+'t','1');ls.removeItem(K+'t')}catch(e){ls=null}
  let col=null,cloud='wait',remote=new Map(),busy=false,again=false,h={},ready=false,full=false;
  // L[id]={id,name,base,pend,dirty,updated,data}
  if(ls)for(let i=0;i<ls.length;i++){const k=ls.key(i);if(k.startsWith(K+'p:'))try{const e=JSON.parse(ls.getItem(k));if(e&&e.id&&e.data)L[e.id]=e}catch(e){}}
  const put=e=>{if(!ls)return;try{ls.setItem(K+'p:'+e.id,JSON.stringify(e));full=false}catch(x){full=true}},drop=id=>{delete L[id];try{ls&&ls.removeItem(K+'p:'+id)}catch(e){}};
  const b64=u=>{let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s)},ub=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  const pipe=async(b,t)=>new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(t)).arrayBuffer());
  async function squeeze(o){const s=JSON.stringify(o);if(!self.CompressionStream)return{enc:'raw',data:s};return{enc:'df',data:b64(await pipe(s,new CompressionStream('deflate-raw')))}}
  async function open(d){return JSON.parse(d.enc==='df'?new TextDecoder().decode(await pipe(ub(d.data),new DecompressionStream('deflate-raw'))):d.data)}
  async function sync(){
    if(!col||!ready)return;if(busy){again=true;return}busy=true;
    try{
      for(const[id,d]of remote){if(d.kind!=='project')continue;const e=L[id];
        if(e&&(d.rev===e.base||d.rev===e.pend))continue;
        let data;try{data=await open(d);unpack(data)}catch(x){continue}
        const e2=L[id];if(e2&&e2.dirty){ // 両方で直していた：こちらの分は別の作品として残す
          const n={...e2,id:uid(),name:e2.name+'（この端末の分）',base:null,pend:null};n.data={...n.data,id:n.id,name:n.name};L[n.id]=n;put(n);L[id]={id,name:d.name,base:d.rev,dirty:false,updated:d.updated,data};put(L[id]);h.fork&&h.fork(id,n.id)}
        else{L[id]={id,name:d.name,base:d.rev,dirty:false,updated:d.updated,data};put(L[id]);h.adopt&&h.adopt(id)}}
      for(const e of Object.values(L)){if(e.base&&!e.dirty&&!remote.has(e.id)){drop(e.id);h.gone&&h.gone(e.id)}}
      for(const id of Object.keys(L)){const e=L[id];if(!e||!e.dirty)continue;
        const rev=uid(),at=e.updated,s=await squeeze(e.data);if(L[id]!==e)continue;e.pend=rev;put(e);const doc={kind:'project',name:e.name,rev,updated:at,...s};
        try{await col.doc(id).set(doc);remote.set(id,doc);e.base=rev;e.pend=null;if(e.updated===at)e.dirty=false;put(e);cloud='ok'}
        catch(x){cloud=x&&(x.code==='quota_exceeded'||x.code==='invalid_argument')?'full':'fail';if(cloud==='fail')setTimeout(sync,15000)}}
    }finally{busy=false;h.state&&h.state();if(again){again=false;sync()}}}
  let lt=0,ct=0;
  return{
    init(hooks){h=hooks;(async()=>{
      try{const c=window.claude;if(!c||!c.use){cloud='none';h.state();return}
        const[db,user]=await Promise.all([c.use('db'),c.use('user')]);const id=user&&await user.id();
        if(!db||!id){cloud='none';h.state();return}
        col=db.collection('data/users/'+id);
        const tm=setTimeout(()=>{if(!ready){cloud='slow';h.state()}},10000);
        col.onSnapshot(s=>{if(s.metadata.fromCache)return;clearTimeout(tm);remote=new Map(s.docs.map(d=>[d.id,d.data()]));const first=!ready;ready=true;if(cloud!=='full')cloud='ok';sync().then(()=>{if(first)h.first&&h.first();h.list&&h.list()})},()=>{clearTimeout(tm);col=null;cloud='none';h.state()});
      }catch(e){cloud='none';h.state()}})()},
    save(o){const e=L[o.id]||(L[o.id]={id:o.id,base:null});e.name=o.name;e.data=o;e.dirty=true;e.updated=Date.now();
      clearTimeout(lt);lt=setTimeout(()=>{put(e);h.state()},300);clearTimeout(ct);ct=setTimeout(sync,2500);h.state()},
    flush(){for(const e of Object.values(L))if(e.dirty)put(e);sync()},
    get:id=>L[id],list:()=>Object.values(L).sort((a,b)=>b.updated-a.updated),
    async del(id){const e=L[id];drop(id);if(col&&remote.has(id))try{remote.delete(id);await col.doc(id).delete()}catch(x){cloud='fail'}h.state();return e},
    undel(e){e.base=e.pend=null;e.dirty=true;L[e.id]=e;put(e);sync()},
    cur(id){try{if(id===undefined)return ls&&ls.getItem(K+'cur');ls&&ls.setItem(K+'cur',id)}catch(e){}return null},
    async addVer(o,label,auto){const v={kind:'version',pid:o.id,name:label,auto:!!auto,updated:Date.now(),...await squeeze(o)},id='v-'+o.id+'-'+v.updated.toString(36);
      if(col&&ready){await col.doc(id).set(v);const old=[...remote].filter(([,d])=>d.kind==='version'&&d.pid===o.id&&d.auto).sort((a,b)=>b[1].updated-a[1].updated).slice(20);for(const[i]of old)col.doc(i).delete().catch(()=>{})}
      else if(ls){const a=JSON.parse(ls.getItem(K+'v:'+o.id)||'[]');a.unshift(v);ls.setItem(K+'v:'+o.id,JSON.stringify(a.slice(0,12)))}else throw 0},
    vers(pid){const r=[...remote.entries()].filter(([,d])=>d.kind==='version'&&d.pid===pid).map(([id,d])=>({id,...d}));try{for(const v of JSON.parse(ls&&ls.getItem(K+'v:'+pid)||'[]'))r.push(v)}catch(e){}return r.sort((a,b)=>b.updated-a.updated)},
    open,state:id=>({cloud,ready,local:!!ls&&!full,full,dirty:!!(L[id]&&L[id].dirty),known:!!L[id]})}
})();
