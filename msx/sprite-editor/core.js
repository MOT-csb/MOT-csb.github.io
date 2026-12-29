// MSXスプライトエディターの中身（画面によらない部分）。ブラウザでもnodeでも動く
const TMS=['000000','000000','3EB849','74D07D','5955E0','8076F1','B95E51','65DBEF','DB6559','FF897D','CCC35E','DED087','3AA241','B766B5','CCCCCC','FFFFFF'].map(h=>[0,2,4].map(i=>parseInt(h.substr(i,2),16)));
const PAL2=[[0,0,0],[0,0,0],[1,6,1],[3,7,3],[1,1,7],[2,3,7],[5,1,1],[2,6,7],[7,1,1],[7,3,3],[6,6,1],[6,6,4],[1,4,1],[6,2,5],[5,5,5],[7,7,7]];
const PAL8=[[0,0,0],[0,0,2],[3,0,0],[3,0,2],[0,3,0],[0,3,2],[3,3,0],[3,3,2],[7,4,2],[0,0,7],[7,0,0],[7,0,7],[0,7,0],[0,7,7],[7,7,0],[7,7,7]];
// type 1＝TMS9918の決まり、2＝V9938の決まり。pal: tms固定 / edit / fixed。spr/atr はBIOSの標準の番地
const MODES={
  a1:{m:'MSX1',s:1,type:1,pal:'tms',spr:0x3800,atr:0x1B00,h:192},
  a2:{m:'MSX1',s:2,type:1,pal:'tms',spr:0x3800,atr:0x1B00,h:192},
  a3:{m:'MSX1',s:3,type:1,pal:'tms',spr:0x3800,atr:0x1B00,h:192},
  b1:{m:'MSX2',s:1,type:1,pal:'edit',spr:0x3800,atr:0x1B00,h:192},
  b2:{m:'MSX2',s:2,type:1,pal:'edit',spr:0x3800,atr:0x1B00,h:192},
  b3:{m:'MSX2',s:3,type:1,pal:'edit',spr:0x3800,atr:0x1B00,h:192},
  b4:{m:'MSX2',s:4,type:2,pal:'edit',spr:0x3800,atr:0x1E00,h:192},
  b5:{m:'MSX2',s:5,type:2,pal:'edit',spr:0x7800,atr:0x7600,h:212},
  b6:{m:'MSX2',s:6,type:2,pal:'edit',four:1,spr:0x7800,atr:0x7600,h:212},
  b7:{m:'MSX2',s:7,type:2,pal:'edit',spr:0xF000,atr:0xFA00,h:212},
  b8:{m:'MSX2',s:8,type:2,pal:'fixed',spr:0xF000,atr:0xFA00,h:212},
  c10:{m:'MSX2+',s:10,type:2,pal:'edit',spr:0xF000,atr:0xFA00,h:212},
  c11:{m:'MSX2+',s:11,type:2,pal:'edit',spr:0xF000,atr:0xFA00,h:212},
  c12:{m:'MSX2+',s:12,type:2,pal:'edit',spr:0xF000,atr:0xFA00,h:212}};
const modeName=k=>MODES[k].m+' SCREEN '+MODES[k].s;
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const up8=v=>Math.round(v*255/7);

// ---------- 色 ----------
// 色番号→[左半分のRGB,右半分のRGB]（SCREEN 6だけ左右が違う）
function rgbOf(P,c){
  const M=MODES[P.mode];
  if(M.pal==='tms')return[TMS[c],TMS[c]];
  if(M.pal==='fixed'){const a=PAL8[c].map(up8);return[a,a]}
  if(M.four)return[P.pal[c>>2].map(up8),P.pal[c&3].map(up8)];
  const a=P.pal[c].map(up8);return[a,a];
}
const dist=(a,b)=>{const m=(a[0]+b[0])/2,r=a[0]-b[0],g=a[1]-b[1],l=a[2]-b[2];return(2+m/256)*r*r+4*g*g+(2+(255-m)/256)*l*l};
const cdist=(P,a,b)=>{const x=rgbOf(P,a),y=rgbOf(P,b);return dist(x[0],y[0])+dist(x[1],y[1])};

// ---------- データ ----------
const newFrame=(S,size)=>{const W=S.w*size,H=S.h*size;
  return S.kind==='paint'?{t:8,px:new Uint8Array(W*H)}:{t:8,planes:Array.from({length:S.layers},(_,i)=>({bits:new Uint8Array(W*H),col:new Uint8Array(S.w*H).fill(i?0:15)}))}};
function newSprite(P,o={}){
  const S={id:uid(),name:o.name||'chr'+(P.sprites.length+1),w:o.w||1,h:o.h||1,layers:o.layers||(MODES[P.mode].type===2?2:1),kind:o.kind||'paint',ox:0,oy:0,frames:[]};
  S.frames.push(newFrame(S,P.size));return S}
function newProject(mode='b5',name='無題'){
  const P={id:uid(),name,mode,size:16,mag:false,bg:MODES[mode].four?0:1,pal:PAL2.map(c=>[...c]),sprites:[],scene:[],split:[]};
  P.sprites.push(newSprite(P));return P}
const hx='0123456789abcdef';
const rows=(a,W)=>{const r=[];for(let i=0;i<a.length;i+=W){let s='';for(let x=0;x<W;x++)s+=hx[a[i+x]&15];r.push(s)}return r};
function pack(P){ // 保存の形。人が読める文字の並び
  return{app:'msx-sprite-editor',v:1,id:P.id,name:P.name,mode:P.mode,size:P.size,mag:!!P.mag,bg:P.bg,pal:P.pal.map(c=>c.join('')),
    sprites:P.sprites.map(S=>{const W=S.w*P.size;return{id:S.id,name:S.name,w:S.w,h:S.h,layers:S.layers,kind:S.kind,ox:S.ox,oy:S.oy,
      frames:S.frames.map(f=>f.px?{t:f.t,px:rows(f.px,W)}:{t:f.t,planes:f.planes.map(p=>({bits:rows(p.bits,W),col:[...p.col].map(v=>(v+256).toString(16).slice(1)).join('')}))})}}),
    scene:P.scene.map(i=>({s:i.s,x:i.x,y:i.y})),...(P.split.length?{split:[...P.split]}:{})}}
const int=(v,a,b,d)=>{v=Math.round(+v);return v>=a&&v<=b?v:d};
function unpack(o){ // 読みこみ。壊れた値は安全な値に直す
  if(!o||o.app!=='msx-sprite-editor'||!Array.isArray(o.sprites))throw new Error('このツールの作品ファイルではありません');
  if(o.v>1)throw new Error('新しい版で作られた作品ファイルです');
  const mode=Object.hasOwn(MODES,o.mode)?o.mode:'b5',size=o.size===8?8:16;
  const P={id:String(o.id||uid()).replace(/[^\w-]/g,'').slice(0,40)||uid(),name:String(o.name||'無題').slice(0,60),mode,size,mag:!!o.mag,bg:int(o.bg,0,15,1),
    pal:PAL2.map((d,i)=>{const s=String((o.pal||[])[i]||'');return/^[0-7]{3}$/.test(s)?[...s].map(Number):[...d]}),sprites:[],scene:[],split:[]};
  const get=(r,W,H,mx)=>{const a=new Uint8Array(W*H);for(let y=0;y<H;y++){const s=String((r||[])[y]||'');for(let x=0;x<W;x++){const v=hx.indexOf((s[x]||'0').toLowerCase());a[y*W+x]=v<0?0:Math.min(v,mx)}}return a};
  for(const s of o.sprites.slice(0,256)){
    const S={id:String(s.id||uid()).slice(0,40),name:String(s.name||'chr').slice(0,40),w:int(s.w,1,4,1),h:int(s.h,1,4,1),layers:int(s.layers,1,4,1),kind:s.kind==='plane'?'plane':'paint',ox:int(s.ox,-64,64,0),oy:int(s.oy,-64,64,0),frames:[]};
    const W=S.w*size,H=S.h*size;
    for(const f of(s.frames||[]).slice(0,64)){const t=int(f.t,1,250,8);
      if(S.kind==='paint')S.frames.push({t,px:get(f.px,W,H,15)});
      else S.frames.push({t,planes:Array.from({length:S.layers},(_,i)=>{const p=(f.planes||[])[i]||{},c=String(p.col||''),col=new Uint8Array(S.w*H);for(let k=0;k<col.length;k++){col[k]=(parseInt(c.substr(k*2,2),16)||0)&0x6F;if(!i)col[k]&=0x2F}return{bits:get(p.bits,W,H,1),col}})})}
    if(!S.frames.length)S.frames.push(newFrame(S,size));
    P.sprites.push(S)}
  if(!P.sprites.length)P.sprites.push(newSprite(P));
  const ids=new Set(P.sprites.map(s=>s.id));
  for(const i of(o.scene||[]).slice(0,32))if(ids.has(i.s))P.scene.push({s:i.s,x:int(i.x,-64,255,0),y:int(i.y,-64,212,0)});
  P.split=fixSplit(P,(Array.isArray(o.split)?o.split:[]).slice(0,3).map(v=>int(v,0,212,0)).filter(v=>v));
  return P}

// ---------- スプライトダブラー ----------
// split: 上から順に、表を取りかえる線（最大3本）。境目どうしは16線あける
const GAP=16;
function fixSplit(P,a){const H=MODES[P.mode].h,n=a.length;a=[...a].sort((x,y)=>x-y);for(let i=0;i<n;i++)a[i]=Math.max(a[i],i?a[i-1]+GAP:GAP);for(let i=n-1;i>=0;i--)a[i]=Math.min(a[i],i<n-1?a[i+1]-GAP:H-GAP);return a}
const bandsOf=P=>{const H=MODES[P.mode].h,e=[0,...(P.split||[]),H];return e.slice(1).map((b,i)=>[e[i],b])};
// いまの並びに合わせて境目を決める。まず33枚めを出さない、次にキャラをまたがない、次に段の高さをそろえる
function autoSplit(P,ins,n){const H=MODES[P.mode].h,sz=P.size*(P.mag?2:1),ys=[];for(const i of ins)for(const p of i.parts){const x=i.x+p.dx,y=i.y+p.dy;if(x>-33&&x<256&&y+sz>0&&y<H)ys.push(y)}
  const cut=[],cum=[];for(let c=0;c<=H;c++)cut[c]=ys.filter(y=>y<c&&y+sz>c).length;
  const over=(a,b)=>Math.max(0,ys.filter(y=>y<b&&y+sz>a).length-32),memo=new Map(),ov=(a,b)=>{const k=a*256+b;if(!memo.has(k))memo.set(k,over(a,b));return memo.get(k)};
  let best=[{c:0,a:[]}];best=new Map([[0,{c:0,a:[]}]]);
  for(let k=1;k<=n;k++){const nx=new Map();for(const[s,v]of best)for(let e=k===n?H:s+GAP;e<=(k===n?H:H-GAP*(n-k));e++){if(e-s<GAP)continue;const c=v.c+ov(s,e)*1e5+(e<H?cut[e]*1e3:0)+((e-s-H/n)/8)**2;const o=nx.get(e);if(!o||c<o.c)nx.set(e,{c,a:e<H?[...v.a,e]:v.a})}best=nx}
  return best.get(H).a}
// 表を置くVRAM番地（見せる面と組む面で4つずつ）と、切りかえに使う値
function dblTab(P){const M=MODES[P.mode],s=M.s,sz=P.size*(P.mag?2:1),B=bandsOf(P),t2=M.type===2;
  const v=[0,1,2,3,4,5,6,7].map(i=>t2?(s===4?0x4000+i*1024:s<7?0x8000+i*1024:0xD800+i*1024+(i>5?0x0800:0))+512:0x1B00+i*128);
  const clip=[0,1,2,3].flatMap(i=>{const[a,b]=B[i]||B[0];return[a+34-sz,b+33]});
  return{n:B.length,line:[0,1,2,3].map(i=>P.split[i]||0),clip,vram:v,r5:v.map(a=>(t2?(a-512)>>7|7:a>>7)&255),r11:t2?v[0]>>15:0}}

// ---------- 色の重ね合わせを解く ----------
const combos={};
function combosOf(k){if(combos[k])return combos[k];const r=[];(function f(s,a){if(a.length===k){r.push(a);return}for(let c=s;c<16;c++)f(c+1,[...a,c])})(1,[]);return combos[k]=r}
const reach=(cs,c)=>{let o=0;for(const p of cs)if((p&~c)===0)o|=p;return o===c};
const coverC=new Map();
// 色の集まり（16ビットの印）を、k枚のOR重ねで全部出せる組
function cover(mask,k){
  const key=mask*8+k;if(coverC.has(key))return coverC.get(key);
  const S=[];for(let c=1;c<16;c++)if(mask>>c&1)S.push(c);
  let best=null,bs=-1;
  for(const cs of combosOf(k)){if(!S.every(c=>reach(cs,c)))continue;let s=0;for(const c of cs)if(mask>>c&1)s++;if(s>bs){bs=s;best=cs}}
  coverC.set(key,best);return best}
const count=m=>{let n=0;for(;m;m&=m-1)n++;return n};
function need(mask,type,L){const n=count(mask);if(!n)return 0;if(type===1)return n;for(let k=1;k<=Math.min(n,L);k++){if(k===n)return n;if(cover(mask,k))return k}return n}
// はみ出したとき、いちばん近く見える組と置きかえ表
const nearC=new Map();
function nearest(P,cnt,k,or){
  const key=P.mode+P.pal.join()+'|'+k+or+'|'+cnt.join();if(nearC.has(key))return nearC.get(key);
  if(nearC.size>4000)nearC.clear();
  const S=[];for(let c=1;c<16;c++)if(cnt[c])S.push(c);
  let best=null,bs=Infinity;
  const D=S.map(c=>Array.from({length:16},(_,d)=>d?cdist(P,c,d)*cnt[c]:Infinity));
  for(const cs of combosOf(k)){const av=[];for(let m=1;m<1<<k;m++){let o=0,n=0;for(let i=0;i<k;i++)if(m>>i&1){o|=cs[i];n++}if(or||n===1)av.push(o)}
    let s=0;for(let i=0;i<S.length&&s<bs;i++){let b=Infinity;for(const a of av)if(D[i][a]<b)b=D[i][a];s+=b}
    if(s<bs){bs=s;const to={};S.forEach((c,i)=>{let b=Infinity;for(const a of av)if(D[i][a]<b){b=D[i][a];to[c]=a}});best={cs,to}}}
  nearC.set(key,best);return best}

// 1コマ→プレーン。over＝はみ出した所 [{cx,y,mask}]
function solve(P,S,f){
  const size=P.size,W=S.w*size,H=S.h*size,type=MODES[P.mode].type,L=S.layers;
  if(!f.px)return{planes:f.planes,over:[]};
  const planes=Array.from({length:L},()=>({bits:new Uint8Array(W*H),col:new Uint8Array(S.w*H)})),over=[];
  // キャラ全体でよく使う色から順に、プレーンへの割り当てをそろえる
  const use=new Array(16).fill(0);for(const g of S.frames)if(g.px)for(const c of g.px)use[c]++;
  const rank=c=>-use[c]*16+c,order=a=>[...a].sort((x,y)=>rank(x)-rank(y));
  const cnt=(cx,y0,y1)=>{const n=new Array(16).fill(0);for(let y=y0;y<y1;y++)for(let x=cx*size;x<(cx+1)*size;x++)n[f.px[y*W+x]]++;n[0]=0;return n};
  const msk=n=>n.reduce((m,v,c)=>v?m|1<<c:m,0);
  for(let cx=0;cx<S.w;cx++)for(let cy=0;cy<S.h;cy++){
    const y0=cy*size;
    if(type===1){
      const n=cnt(cx,y0,y0+size),m=msk(n);let cs=order([...Array(16).keys()].filter(c=>m>>c&1)),to=null;
      if(cs.length>L){over.push({cx,y:y0,n:size,mask:m});const r=nearest(P,n,L,0);cs=order(r.cs);to=r.to}
      cs.forEach((c,i)=>{for(let y=y0;y<y0+size;y++)planes[i].col[y*S.w+cx]=c});
      for(let y=y0;y<y0+size;y++)for(let x=cx*size;x<(cx+1)*size;x++){let c=f.px[y*W+x];if(!c)continue;if(to)c=to[c];planes[cs.indexOf(c)].bits[y*W+x]=1}
      continue}
    let k=0;const L0=[];
    for(let y=y0;y<y0+size;y++){const n=cnt(cx,y,y+1),m=msk(n);L0.push([n,m]);k=Math.max(k,Math.min(L,need(m,2,L)))}
    let prev=[];
    for(let i=0;i<size;i++){const y=y0+i,[n,m]=L0[i];if(!m)continue;
      let cs=null,or=0,to=null;const S1=[...Array(16).keys()].filter(c=>m>>c&1);
      if(S1.length<=k){ // 重ねずに出せる。前の段と同じプレーンに同じ色を置く
        const a=order(S1);cs=new Array(k).fill(0);
        for(const c of a){const j=prev.indexOf(c);if(j>=0&&!cs[j])cs[j]=c}
        for(const c of a)if(!cs.includes(c))cs[cs.indexOf(0)]=c;
      }else{or=1;cs=cover(m,k);if(!cs){over.push({cx,y,n:1,mask:m});const r=nearest(P,n,k,1);cs=r.cs;to=r.to}
        cs=order(cs);const o=new Array(k).fill(0);for(const c of cs){const j=prev.indexOf(c);if(j>=0&&!o[j])o[j]=c}for(const c of cs)if(!o.includes(c))o[o.indexOf(0)]=c;cs=o}
      prev=cs;
      cs.forEach((c,j)=>{planes[j].col[y*S.w+cx]=c|(or&&j?0x40:0)});
      for(let x=cx*size;x<(cx+1)*size;x++){let c=f.px[y*W+x];if(!c)continue;if(to)c=to[c];
        const j=cs.indexOf(c);if(j>=0)planes[j].bits[y*W+x]=1;else cs.forEach((p,q)=>{if(p&&(p&~c)===0)planes[q].bits[y*W+x]=1})}}
  }
  return{planes,over}}

// プレーン→見える色番号（VDPと同じ重ね方）
function look(P,S,planes){
  const size=P.size,W=S.w*size,H=S.h*size,type=MODES[P.mode].type,o=new Uint8Array(W*H),L=planes.length;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x,k=y*S.w+(x/size|0);
    for(let p=0;p<L;p++){if(!planes[p].bits[i])continue;let c=planes[p].col[k]&15;if(!c)continue;
      if(type===2)for(let q=p+1;q<L&&planes[q].col[k]&0x40;q++)if(planes[q].bits[i])c|=planes[q].col[k]&15;
      o[i]=c;break}}
  return o}
const seen=(P,S,f)=>look(P,S,solve(P,S,f).planes);

function mirrorFrame(P,S,f,v){
  const W=S.w*P.size,H=S.h*P.size,g=(a)=>{const o=new Uint8Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++)o[y*W+x]=v?a[(H-1-y)*W+x]:a[y*W+W-1-x];return o};
  if(f.px)return{t:f.t,px:g(f.px)};
  return{t:f.t,planes:f.planes.map(p=>{const col=new Uint8Array(S.w*H);for(let y=0;y<H;y++)for(let c=0;c<S.w;c++)col[y*S.w+c]=v?p.col[(H-1-y)*S.w+c]:p.col[y*S.w+S.w-1-c];return{bits:g(p.bits),col}})}}

// ---------- ハードのスプライト1枚ずつに分ける ----------
function patBytes(bits,W,x0,y0,size){const r=[];
  for(let c=0;c<size/8;c++)for(let y=0;y<size;y++){let b=0;for(let x=0;x<8;x++)b=b*2+(bits[(y0+y)*W+x0+c*8+x]?1:0);r.push(b)}
  return r} // 16×16は左半分16バイト、右半分16バイトの順
function parts(P,S,f,keep){
  const size=P.size,W=S.w*size,type=MODES[P.mode].type,{planes}=solve(P,S,f),out=[];
  for(let cy=0;cy<S.h;cy++)for(let cx=0;cx<S.w;cx++){
    let fix=null; // 省いたプレーンのCC=0を次へ引きつぐ印
    planes.forEach((p,j)=>{
      const pat=patBytes(p.bits,W,cx*size,cy*size,size),col=[];
      for(let i=0;i<16;i++)col.push(i<size?p.col[(cy*size+i)*S.w+cx]:0);
      if(!keep&&!pat.some(Boolean)){if(type===2)fix=col.map((c,i)=>!(c&0x40)||(fix&&fix[i]));return}
      if(type===2&&fix){for(let i=0;i<16;i++)if(fix[i])col[i]&=~0x40;fix=null}
      out.push({dx:cx*size,dy:cy*size,pat,col,c1:col[0]&15,plane:j})})}
  return out}

// ---------- 書き出しの中身 ----------
const ident=(s,used,fb)=>{let n=s.normalize('NFKC').replace(/[^A-Za-z0-9_]/g,'_').replace(/^_+|_+$/g,'').toLowerCase().slice(0,20);if(!/[a-z0-9]/.test(n))n=fb;if(/^\d/.test(n))n='c'+n;let k=n,i=2;while(used.has(k))k=n+'_'+i++;used.add(k);return k};
function build(P,o={}){ // o: only（idの配列）, start, keep, dedupe, flipH, flipV
  const type=MODES[P.mode].type,step=P.size/8*(P.size/8),pats=[],pk=new Map(),cols=[],ck=new Map(),chars=[],used=new Set(['spr']),mul=P.mag?2:1,start=o.start||0;
  const list=P.sprites.filter(s=>!o.only||o.only.includes(s.id));
  const add=(arr,map,b,dd)=>{const k=b.join();if(dd&&map.has(k))return map.get(k);map.set(k,arr.length);arr.push(b);return arr.length-1};
  list.forEach((S,si)=>{const base=ident(S.name,used,'chr'+(si+1));
    const vs=[['',f=>f,S.ox,S.oy]];
    if(o.flipH)vs.push(['_h',f=>mirrorFrame(P,S,f,0),S.w*P.size-1-S.ox,S.oy]);
    if(o.flipV)vs.push(['_v',f=>mirrorFrame(P,S,f,1),S.ox,S.h*P.size-1-S.oy]);
    for(const[suf,fn,ox,oy]of vs){const n=base+suf;used.add(n);
      chars.push({id:S.id,name:n,label:S.name+(suf==='_h'?'（左右反転）':suf==='_v'?'（上下反転）':''),frames:S.frames.map((f,i)=>({name:n+'_'+i,t:f.t,parts:parts(P,S,fn(f),o.keep).map(p=>({
        dx:(p.dx-ox)*mul,dy:(p.dy-oy)*mul,pat:start+add(pats,pk,p.pat,o.dedupe!==false)*step,col:type===2?add(cols,ck,p.col,1):p.c1}))}))})}});
  const warn=[];
  if(start+pats.length*step>256)warn.push(`パターンが${pats.length*step}個で、一度に置ける256個（${P.size}×${P.size}で${256/step}種類）を超えています（開始番号${start}）。キャラを分けて書き出し、場面ごとに入れ替えてください`);
  if(cols.length>256)warn.push('色セットが256種類を超えています。キャラを分けて書き出してください');
  if(chars.some(c=>c.frames.some(f=>f.parts.some(p=>p.dx<-128||p.dx>127||p.dy<-128||p.dy>127))))warn.push('基準点からのずれが−128〜127を超える部品があります');
  if(chars.some(c=>c.frames.some(f=>f.parts.length>32)))warn.push('1コマで32枚を超えるキャラがあります');
  const ov=[];for(const S of list)S.frames.forEach((f,i)=>{const n=solve(P,S,f).over.length;if(n)ov.push(`${S.name}の${i+1}コマ目`)});
  if(ov.length)warn.push(`色がはみ出している所は、いちばん近い色に置きかえて書き出します（${ov.slice(0,4).join('、')}${ov.length>4?'ほか'+(ov.length-4)+'コマ':''}）`);
  return{pats,cols,chars,type,step,start,warn}}
const palBytes=P=>P.pal.flatMap(([r,g,b])=>[r<<4|b,g]); // ポート9Ahに送る順
const hasPal=P=>MODES[P.mode].pal==='edit';
const flat=a=>[].concat(...a);
const s8=v=>v&255;

function head(P,B){const M=MODES[P.mode];return[`${P.name}`,`${modeName(P.mode)}  スプライト ${P.size}x${P.size}${P.mag?' 2倍表示':''}  R#1の下2ビット = ${(P.size===16?2:0)+(P.mag?1:0)}`,
  `パターン ${B.pats.length}種類 / ${B.pats.length*B.step*8}バイト${M.type===2?`、色セット ${B.cols.length}種類 / ${B.cols.length*16}バイト`:''}`]}
const LAY1='部品: dy, dx, パターン番号, 色（0〜15）',LAY2='部品: dy, dx, パターン番号, 色セットの番号（spr_colの何番目の16バイトか）';

function toAsm(P,B,o={}){
  const st=o.num||'0FFh',N=v=>{const h=(v&255).toString(16).toUpperCase().padStart(2,'0');return st==='$FF'?'$'+h:st==='#FF'?'#'+h:st==='0xFF'?'0x'+h:(h>'9F'?'0':'')+h+'h'};
  const db=(a,n=16)=>{const r=[];for(let i=0;i<a.length;i+=n)r.push('      db '+a.slice(i,i+n).map(N).join(','));return r};
  const bin=a=>'      db '+a.map(v=>'%'+v.toString(2).padStart(8,'0')).join(',');
  const L=[...head(P,B).map(s=>'; '+s),'; pasmo・sjasmplus などで使える書き方','',`SPR_PAT_NUM equ ${B.pats.length*B.step}      ; 8x8で数えたパターンの数`,`SPR_PAT_TOP equ ${B.start}      ; 先頭のパターン番号`,''];
  L.push(`; スプライトパターン。VRAMのスプライトパターン表 + ${B.start*8} へ送る`,'spr_pat:');
  B.pats.forEach((p,i)=>{L.push(`; ${B.start+i*B.step}番`);if(o.bin)for(let k=0;k<p.length;k+=8)L.push(bin(p.slice(k,k+8)));else L.push(...db(p))});
  L.push('spr_pat_end:','');
  if(B.type===2){L.push('; 色セット（1ラインに1バイト。40h=CC、20h=IC、下4ビット=色）','spr_col:');B.cols.forEach((c,i)=>{L.push(db(c)[0]+`   ; ${i}`)});L.push('')}
  if(hasPal(P))L.push('; パレット（0RRR0BBB, 00000GGG）','spr_pal:',...db(palBytes(P)),'');
  L.push('; コマ: 部品の数、続けて部品','; '+(B.type===2?LAY2:LAY1));
  for(const c of B.chars){L.push('',`; ${c.label}`);
    for(const f of c.frames){L.push(f.name+':',`      db ${f.parts.length}`);for(const p of f.parts)L.push('      db '+[p.dy,p.dx,p.pat,p.col].join(','))}
    L.push(`${c.name}_anim:        ; コマ数、続けて（コマの番地、見せる長さ 1/60秒）`,`      db ${c.frames.length}`);
    for(const f of c.frames)L.push('      dw '+f.name,`      db ${f.t}`)}
  return L.join('\n')+'\n'}

function toC(P,B,o={}){
  const N=v=>'0x'+(v&255).toString(16).toUpperCase().padStart(2,'0'),arr=(a,n=16)=>{const r=[];for(let i=0;i<a.length;i+=n)r.push('  '+a.slice(i,i+n).map(N).join(',')+',');return r};
  const H=['/* '+head(P,B).join('\n   ')+' */','#ifndef SPR_DATA_H','#define SPR_DATA_H','',
    '/* '+(B.type===2?LAY2:LAY1)+' */','typedef struct { signed char dy, dx; unsigned char pat, col; } spr_part;','typedef struct { unsigned char n; const spr_part *part; unsigned char t; } spr_frame;','',
    `#define SPR_PAT_TOP ${B.start}`,`#define SPR_PAT_BYTES ${B.pats.length*B.step*8}`,`extern const unsigned char spr_pat[${B.pats.length*B.step*8}];`];
  if(B.type===2)H.push(`extern const unsigned char spr_col[${B.cols.length}][16];`);
  if(hasPal(P))H.push('extern const unsigned char spr_pal[32];   /* 0RRR0BBB, 00000GGG */');
  H.push('');for(const c of B.chars)H.push(`#define ${c.name.toUpperCase()}_FRAMES ${c.frames.length}`,`extern const spr_frame ${c.name}_anim[${c.frames.length}];`);
  H.push('','#endif');
  const C=['#include "spr_data.h"','',`const unsigned char spr_pat[${B.pats.length*B.step*8}] = {`];
  B.pats.forEach((p,i)=>C.push(`  /* ${B.start+i*B.step} */`,...arr(p)));C.push('};');
  if(B.type===2){C.push('',`const unsigned char spr_col[${B.cols.length}][16] = {`);B.cols.forEach(c=>C.push('  {'+c.map(N).join(',')+'},'));C.push('};')}
  if(hasPal(P))C.push('','const unsigned char spr_pal[32] = {',...arr(palBytes(P)),'};');
  for(const c of B.chars){C.push('',`/* ${c.label.replace(/\*\//g,'')} */`);
    for(const f of c.frames)if(f.parts.length)C.push(`static const spr_part ${f.name}[${f.parts.length}] = { ${f.parts.map(p=>`{${p.dy},${p.dx},${p.pat},${p.col}}`).join(', ')} };`);
    C.push(`const spr_frame ${c.name}_anim[${c.frames.length}] = {`,...c.frames.map(f=>`  {${f.parts.length}, ${f.parts.length?f.name:'0'}, ${f.t}},`),'};')}
  return{h:H.join('\n')+'\n',c:C.join('\n')+'\n'}}

function toBasic(P,B){ // 選んだキャラの1人目を動かすプログラム
  const M=MODES[P.mode],c=B.chars[0],hex=a=>a.map(v=>v.toString(16).toUpperCase().padStart(2,'0')).join(''),L=[];let n=100;const add=s=>{L.push(n+' '+s);n+=10};
  const np=Math.max(1,...c.frames.map(f=>f.parts.length)),sz=(P.size===16?2:0)+(P.mag?1:0),nb=P.size*P.size/8;
  add(`' ${P.name.replace(/[^\x20-\x7E]/g,'')||'SPRITE'} / ${c.name}`);
  add('CLEAR 1000:DEFINT A-Z');
  add(`COLOR 15,${M.s===8?0:P.bg},${M.s===8?0:P.bg}:SCREEN ${M.s},${sz}`);
  if(hasPal(P))for(let i=0;i<(M.four?4:16);i+=4)add([0,1,2,3].map(k=>`COLOR=(${i+k},${P.pal[i+k].join(',')})`).join(':'));
  const usedP=[...new Set(flat(c.frames.map(f=>f.parts.map(p=>p.pat))))].sort((a,b)=>a-b);
  add(`FOR I=1 TO ${usedP.length}:READ N,A$,B$:A$=A$+B$:S$=""`);
  add(`FOR J=1 TO ${nb*2} STEP 2:S$=S$+CHR$(VAL("&H"+MID$(A$,J,2))):NEXT`);
  add('SPRITE$(N)=S$:NEXT');
  const nc=B.type===2?[...new Set(flat(c.frames.map(f=>f.parts.map(p=>p.col))))]:[];
  if(B.type===2){add(`DIM C$(${Math.max(0,nc.length-1)})`);add(`FOR I=0 TO ${nc.length-1}:READ A$:S$=""`);add('FOR J=1 TO 32 STEP 2:S$=S$+CHR$(VAL("&H"+MID$(A$,J,2))):NEXT');add('C$(I)=S$:NEXT')}
  add(`X=${120}:Y=${90}`);
  const loop=n;
  for(const f of c.frames){
    if(!f.parts.length)add(`FOR P=0 TO ${np-1}:PUT SPRITE P,(0,${M.h+5}):NEXT`);
    f.parts.forEach((p,i)=>{const at=`(X${p.dx<0?p.dx:'+'+p.dx},Y${p.dy-1<0?p.dy-1:'+'+(p.dy-1)})`,num=p.pat/B.step;
      add(B.type===2?`COLOR SPRITE$(${i})=C$(${nc.indexOf(p.col)}):PUT SPRITE ${i},${at},,${num}`:`PUT SPRITE ${i},${at},${p.col},${num}`)});
    if(f.parts.length&&f.parts.length<np)add(`FOR P=${f.parts.length} TO ${np-1}:PUT SPRITE P,(0,${M.h+5}):NEXT`);
    add(`TIME=0:FOR T=0 TO 1:T=-(TIME>=${f.t}):NEXT`)}
  add(`IF INKEY$="" THEN ${loop}`);add('END');
  for(const p of usedP){const h=hex(B.pats[(p-B.start)/B.step]);add(`DATA ${p/B.step},${h.slice(0,32)},${h.slice(32)}`)}
  for(const k of nc)add(`DATA ${hex(B.cols[k])}`);
  return L.join('\r\n')+'\r\n'}

const le=v=>[v&255,v>>8&255];
const bload=(addr,a)=>[0xFE,...le(addr),...le(addr+a.length-1),...le(addr),...a];
function frameBin(B,org=0){ // 先頭に「キャラの番地」の表。番地はファイルの先頭からの位置＋org
  const out=[],put=a=>{const p=out.length;out.push(...a);return p};put([B.chars.length]);const tab=put(new Array(B.chars.length*2).fill(0));
  B.chars.forEach((c,i)=>{const fs=c.frames.map(f=>put([f.parts.length,...flat(f.parts.map(p=>[s8(p.dy),s8(p.dx),p.pat&255,p.col&255]))]));
    const a=put([c.frames.length,...flat(c.frames.map((f,k)=>[...le(fs[k]+org),f.t]))]);out.splice(tab+i*2,2,...le(a+org))});
  return out}

// ---------- 確認用ROM ----------
// 書き出し用：ダブラーの表と使い方の例（後ろに dbl.asm が続く）
function toDbl(P,B){const D=dblTab(P),t2=MODES[P.mode].type===2,h=v=>'0'+v.toString(16).toUpperCase().padStart(4,'0')+'h',b=a=>'      db '+a.join(',');
  return`; スプライトダブラーの表と使い方の例（境目：${P.split.join('、')}ライン目）
; 画面モードとスプライトの大きさは設定ずみとする。${t2?`R#11は${D.r11}にしておく。`:''}
SPR_DRAM  equ 0C300h            ; 空いているRAMに変えてください
spr_dn:
      db ${D.n}                      ; 段の数
spr_dline:
${b(D.line)}            ; 境目のライン。余りと最後は0
spr_dclip:                      ; 段ごとの範囲（上の境目+34-スプライトの高さ、下の境目+33）
${b(D.clip)}
spr_dr5:                        ; R#5に書く値。面0の4段、面1の4段
${b(D.r5)}
spr_dvram:                      ; その属性テーブルのVRAM番地${t2?'（色テーブルは512バイト手前）':''}
      dw ${D.vram.slice(0,4).map(h).join(',')}
      dw ${D.vram.slice(4).map(h).join(',')}

; 最初に1回：spr_setup のあとで call spr_dbl_init
; 1コマごと：
spr_dbl_show:
      xor a
spr_ds1:
      push af
      call spr_dbl_begin
      ld hl,${B.chars[0].frames[0].name}
      ld de,120                 ; X
      ld c,90                   ; Y
      call spr_put              ; ここにキャラを全員ぶん並べる
      call spr_end
      pop af
      push af
      call spr_dbl_flush
      pop af
      inc a
      ld hl,spr_dn
      cp (hl)
      jp c,spr_ds1
      jp spr_dbl_flip

`}
const HDR=0x4500;
function toRom(P,B,bins,scene){
  const D=P.split.length?dblTab(P):null,M=MODES[P.mode],t2=M.type===2,v2=M.m!=='MSX1',r=new Uint8Array(32768).fill(0xFF),code=bins[(t2?1:0)+(D?2:0)];r.set(code,0);
  const s=M.s,R1=0x40|(D?0x20:0)|(P.size===16?2:0)|(P.mag?1:0)|(s===3?8:0);
  const base=s<4?null:s===4?[0x1C00,0x4000]:s<7?[0x7400,0x7000]:[0xF800,0xFC00],atr=t2?base.map(b=>b+512):[0x1B00,0x1B80];
  const r5=t2?base.map(b=>(b>>7|7)&255):atr.map(a=>a>>7),r11=t2?base.map(b=>b>>15):[0,0];
  const g=[];const w=(n,v)=>g.push(v,0x80|n);
  const bg=P.bg,fill=s===8?(()=>{const c=rgbOf(P,bg)[0];return(c[1]>>5)<<5|(c[0]>>5)<<2|c[2]>>6})():s===6?(bg&3)*0x55:s===12?(()=>{const c=rgbOf(P,bg)[0];return Math.round((c[0]*2+c[1]*4+c[2]*2)/8*31/255)<<3})():s>=10?bg<<4|8:s>=5?bg*17:0;
  w(0,s===2?2:s===4?4:s===5?6:s===6?8:s===7?0xA:s>=8?0xE:0);w(1,R1);
  w(2,s<3||s===4?6:s===3?2:0x1F);if(s<5){w(3,s===1?0x80:0xFF);w(4,s===2||s===4?3:0)}
  w(5,D?D.r5[0]:r5[0]);w(6,M.spr>>11);w(7,s===8?fill:s===6?(bg&3)*5:s>=10?0:bg);
  if(v2){w(8,8);w(9,s>4?0x80:0);w(10,0);w(11,D?D.r11:r11[0]);w(14,0);w(15,0);w(18,0);w(23,0);if(s>=10){w(25,s===12?8:0x18);w(26,0);w(27,0)}}
  let p=HDR-0x4000+(D?80:32);const put=a=>{const q=p;r.set(a,p);p+=a.length;return q+0x4000},W=(a,v)=>{r[HDR-0x4000+a]=v&255;r[HDR-0x4000+a+1]=v>>8};
  r.fill(0,HDR-0x4000,p);if(D)r.set([D.n,...D.line,...D.clip,...D.r5,...D.vram.flatMap(le)],HDR-0x4000+32);
  if(t2)put(flat(B.cols));
  const pat=flat(B.pats);
  const size=p+pat.length+4000;if(B.start+B.pats.length*B.step>256)throw new Error('パターンが多すぎてVRAMに入りません。キャラを減らしてください');
  W(0,put([g.length/2,...g]));W(2,hasPal(P)?put(palBytes(P)):0);W(4,put(pat.length?pat:[0]));W(6,Math.max(1,pat.length));W(8,M.spr+B.start*8);W(10,atr[0]);W(12,atr[1]);
  r.set([r5[0],r11[0],r5[1],r11[1],v2?8:1,fill],HDR-0x4000+14);r[HDR-0x4000+22]=v2&&!t2?1:0;
  const F=frameBin(B,p+0x4000);if(p+F.length+200>32768)throw new Error('データが32KBに入りません。キャラを減らしてください');
  const fb=put(F),at=i=>{const q=fb-0x4000+1+i*2;return r[q]|r[q+1]<<8};
  let ins=scene.map(i=>[i,B.chars.findIndex(c=>c.id===i.s)]).filter(a=>a[1]>=0).slice(0,32);
  if(!ins.length)ins=[[{x:120,y:90},0]];
  W(20,put([ins.length,...flat(ins.map(([i,k])=>[...le(i.x&0xFFFF),...le(i.y&0xFFFF),...le(at(k))]))]));
  return p<=16384?r.slice(0,16384):r}

// ---------- ZIP（圧縮なし） ----------
const crcT=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xEDB88320^n>>>1:n>>>1;return n>>>0});
const crc=b=>{let c=~0;for(const v of b)c=crcT[(c^v)&255]^c>>>8;return~c>>>0};
const bytes=d=>typeof d==='string'?new TextEncoder().encode(d):d instanceof Uint8Array?d:new Uint8Array(d);
function zip(files,when=new Date()){
  const out=[],cen=[];let pos=0;const u16=v=>[v&255,v>>8&255],u32=v=>[v&255,v>>>8&255,v>>>16&255,v>>>24&255];
  const tm=u16(when.getHours()<<11|when.getMinutes()<<5|when.getSeconds()>>1),dt=u16(when.getFullYear()-1980<<9|when.getMonth()+1<<5|when.getDate());
  for(const[n,d]of files){const b=bytes(d),nm=new TextEncoder().encode(n),h=[20,0,0,8,0,0,...tm,...dt,...u32(crc(b)),...u32(b.length),...u32(b.length),...u16(nm.length),0,0];
    const a=new Uint8Array([80,75,3,4,...h,...nm]);out.push(a,b);cen.push(new Uint8Array([80,75,1,2,20,0,...h,0,0,0,0,0,0,0,0,0,0,...u32(pos),...nm]));pos+=a.length+b.length}
  const cl=cen.reduce((s,c)=>s+c.length,0),all=[...out,...cen,new Uint8Array([80,75,5,6,0,0,0,0,...u16(files.length),...u16(files.length),...u32(cl),...u32(pos),0,0])];
  const r=new Uint8Array(all.reduce((s,a)=>s+a.length,0));let p=0;for(const a of all){r.set(a,p);p+=a.length}return r}

// ---------- 読みこみ ----------
function parseBytes(text){ // db/DATA/0x… の並びから数を拾う
  const r=[],own=text.match(/^spr_pat:([\s\S]*?)^spr_pat_end:/m)||text.match(/spr_pat\[\d+\]\s*=\s*\{([\s\S]*?)\};/);if(own)text=own[1]; // このツールの書き出しなら、形の部分だけ
  const mine=text.match(/^\d+ DATA \d+,[0-9A-F]{16,}.*$/gm);if(mine)text=mine.map(l=>l.replace(/DATA \d+,/,'DATA ')).join('\n');
  for(let l of text.split(/\r?\n/)){
    l=l.replace(/\/\*.*?\*\//g,' ').replace(/\/\/.*$/,'').replace(/;.*$/,'');
    const bas=l.match(/^\s*\d+\s+DATA\s+(.*)$/i);
    const m=bas||l.match(/^\s*(?:[\w.@]+:?\s+)?(?:\.?defb|\.?db|\.byte|data)\s+(.*)$/i);
    if(!m&&!/^[\s{}\[\]0-9a-fxhb#$%&,A-F]+$/i.test(l))continue;
    for(let t of(m?m[1]:l.replace(/[{}\[\]]/g,' ')).split(/[\s,]+/)){t=t.replace(/["}]/g,'');if(!t)continue;let x;
      if(bas&&/^[0-9a-f]{16,}$/i.test(t)&&t.length%2===0){for(let i=0;i<t.length;i+=2)r.push(parseInt(t.substr(i,2),16));continue}
      if(x=t.match(/^(?:0x|\$|#|&h)([0-9a-f]{1,2})$/i))r.push(parseInt(x[1],16));
      else if(x=t.match(/^(?:%|0b|&b)([01]{1,8})$/i))r.push(parseInt(x[1],2));
      else if(x=t.match(/^([01]{8})b$/i))r.push(parseInt(x[1],2));
      else if(x=t.match(/^0?([0-9a-f]{1,2})h$/i))r.push(parseInt(x[1],16));
      else if(/^\d{1,3}$/.test(t)&&+t<256)r.push(+t)}}
  return r}
function fromPatterns(P,b,name){ // パターンのバイト列→1枚重ねのキャラ
  const n=P.size*P.size/8,S={id:uid(),name:name||'pat',w:1,h:1,layers:1,kind:'paint',ox:0,oy:0,frames:[]};
  for(let k=0;k<b.length&&S.frames.length<64;k+=n){const f={t:8,px:new Uint8Array(P.size*P.size)};
    for(let c=0;c<P.size/8;c++)for(let y=0;y<P.size;y++)for(let x=0;x<8;x++)if((b[k+c*P.size+y]||0)>>7-x&1)f.px[y*P.size+c*8+x]=15;S.frames.push(f)}
  return S}
// 画像（RGBA）→色番号。pal='make'なら画像から15色を作る
function quant(P,d,n,make){
  const op=[];for(let i=0;i<n;i++)op.push(d[i*4+3]>=128);
  const q=v=>Math.round(v*7/255);
  if(make){const h=new Map();for(let i=0;i<n;i++)if(op[i]){const k=q(d[i*4])*64+q(d[i*4+1])*8+q(d[i*4+2]);h.set(k,(h.get(k)||0)+1)}
    let cl=[...h].map(([k,c])=>({c:[k>>6,k>>3&7,k&7],n:c}));
    while(cl.length>15){let bi=0,bj=1,bd=Infinity;for(let i=0;i<cl.length;i++)for(let j=i+1;j<cl.length;j++){const a=cl[i],b=cl[j],e=dist(a.c.map(up8),b.c.map(up8))*Math.min(a.n,b.n);if(e<bd){bd=e;bi=i;bj=j}}
      if(cl[bj].n>cl[bi].n)cl[bi].c=cl[bj].c;cl[bi].n+=cl[bj].n;cl.splice(bj,1)}
    cl.sort((a,b)=>a.c[0]*2+a.c[1]*4+a.c[2]-b.c[0]*2-b.c[1]*4-b.c[2]);cl.forEach((c,i)=>P.pal[i+1]=c.c)}
  const T=[];for(let c=1;c<16;c++)T.push([c,rgbOf(P,c)]);
  const o=new Uint8Array(n),memo=new Map();
  for(let i=0;i<n;i++)if(op[i]){const k=d[i*4]<<16|d[i*4+1]<<8|d[i*4+2];if(!memo.has(k)){let b=1,bd=Infinity;const v=[k>>16,k>>8&255,k&255];for(const[c,x]of T){const e=dist(v,x[0])+dist(v,x[1])+(dist(x[0],x[1])/2);if(e<bd){bd=e;b=c}}memo.set(k,b)}o[i]=memo.get(k)}
  return o}
// 番号の並べ替え。重ね合わせで出せる段がいちばん多くなる並びを探す（見た目の色は変わらない）
function reorder(P,only){
  const sets=new Map();
  for(const S of P.sprites){if(S.kind!=='paint'||only&&S.id!==only)continue;const W=S.w*P.size,H=S.h*P.size;for(const f of S.frames)for(let y=0;y<H;y++)for(let cx=0;cx<S.w;cx++){let m=0;for(let x=0;x<P.size;x++)m|=1<<f.px[y*W+cx*P.size+x];m&=~1;if(count(m)>S.layers)sets.set(m*8+S.layers,(sets.get(m*8+S.layers)||0)+1)}}
  const A=[...sets].map(([k,n])=>[k>>3,k&7,n]);
  const cost=map=>{let s=0;for(const[m,L,n]of A){let t=0;for(let c=1;c<16;c++)if(m>>c&1)t|=1<<map[c];if(!cover(t,L))s+=n*(1+count(m)/16)}return s};
  let map=[...Array(16).keys()],best=cost(map),seed=7;const rnd=n=>{seed=seed*1103515245+12345&0x7fffffff;return(seed>>8)%n};const before=best;
  let top=[...map],tc=best;
  for(let tr=0;tr<12&&tc>0;tr++){
    if(tr){map=[...top];for(let i=0;i<4+tr;i++){const a=1+rnd(15),b=1+rnd(15);[map[a],map[b]]=[map[b],map[a]]}best=cost(map)}
    for(let go=1;go&&best>0;){go=0;for(let a=1;a<16;a++)for(let b=a+1;b<16;b++){[map[a],map[b]]=[map[b],map[a]];const c=cost(map);if(c<best){best=c;go=1}else[map[a],map[b]]=[map[b],map[a]]}}
    if(best<tc){tc=best;top=[...map]}}
  return{map:top,before,after:tc}}
function applyMap(P,map){
  const pal=P.pal.map(c=>[...c]);for(let c=1;c<16;c++)P.pal[map[c]]=pal[c];
  for(const S of P.sprites)for(const f of S.frames)if(f.px)for(let i=0;i<f.px.length;i++)f.px[i]=map[f.px[i]];
  if(P.bg)P.bg=map[P.bg]}

// ---------- 画面をVDPと同じ決まりで描く ----------
// ins: [{parts,x,y}] を番号順に。戻り値: 色番号の画面（0は背景）、横線ごとの枚数、枚数
function vdp(P,ins,{limit=true,rot=0}={}){
  const M=MODES[P.mode],t2=M.type===2,H=M.h,max=limit?(t2?8:4):32,mg=P.mag?2:1,sz=P.size*mg,o=new Uint8Array(256*H),line=new Uint8Array(H);
  let hw=[];for(const i of ins)for(const p of i.parts){const x=i.x+p.dx,y=i.y+p.dy;if(x>-33&&x<256)hw.push({x,y,p})}
  const spin=hw=>{if(rot&&hw.length){/* 点滅：1コマごとに先頭をずらす。重ね合わせの組は崩さない */const g=[];for(const h of hw){if(t2&&h.p.col.some(c=>c&0x40)&&g.length)g[g.length-1].push(h);else g.push([h])}const k=rot%g.length;hw=[].concat(...g.slice(k),...g.slice(0,k))}return hw.slice(0,32)};
  const bands=bandsOf(P).map(([a,b])=>{const l=bandsOf(P).length>1?hw.filter(h=>h.y<b&&h.y+sz>a):hw;return{a,b,n:l.length,hw:spin(l)}}),total=hw.length;let lost=0;
  for(let y=0;y<H;y++){const hw=bands.find(q=>y<q.b).hw,v=[];let n=0;for(const h of hw){const d=y-h.y;if(d<0||d>=sz)continue;n++;if(v.length<max)v.push([h,d/mg|0]);else lost++}line[y]=n;
    if(!v.length)continue;
    const c=v.map(([h,l])=>t2?h.p.col[l]:h.p.c1);let first=0;if(t2)while(first<v.length&&c[first]&0x40)first++;
    for(let i=v.length-1;i>=first;i--){const[h,l]=v[i];if(!(c[i]&15))continue;
      for(let sx=0;sx<sz;sx++){const b=sx/mg|0,X=h.x+sx;if(X<0||X>255||!(h.p.pat[(b>>3)*P.size+l]>>7-(b&7)&1))continue;let q=c[i]&15;
        if(t2)for(let j=i+1;j<v.length&&c[j]&0x40;j++){const g=v[j][0],e=X-g.x;if(e>=0&&e<sz){const k=e/mg|0;if(g.p.pat[(k>>3)*P.size+v[j][1]]>>7-(k&7)&1)q|=c[j]&15}}
        o[y*256+X]=q}}}
  return{px:o,line,total,lost,max:t2?8:4,bands}}
if(typeof module!=='undefined')module.exports={TMS,PAL2,PAL8,MODES,modeName,uid,rgbOf,newFrame,newSprite,newProject,pack,unpack,solve,look,seen,parts,mirrorFrame,build,toAsm,toC,toBasic,bload,frameBin,toRom,zip,parseBytes,fromPatterns,quant,reorder,applyMap,vdp,cover,fixSplit,bandsOf,autoSplit,dblTab,toDbl,palBytes,hasPal,flat,ident,patBytes};
