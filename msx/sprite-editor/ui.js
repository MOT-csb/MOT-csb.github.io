{
const $=i=>document.getElementById(i),el=(t,p={},...c)=>{const e=document.createElement(t);for(const k in p)k==='data'?Object.assign(e.dataset,p.data):e[k]=p[k];e.append(...c);return e};
const btn=(t,f,p={})=>el('button',{type:'button',textContent:t,onclick:f,...p});
const css=a=>`rgb(${a[0]},${a[1]},${a[2]})`,clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),dark=()=>matchMedia('(prefers-color-scheme: dark)').matches&&document.documentElement.dataset.theme!=='light'||document.documentElement.dataset.theme==='dark';
let P,touched=false,un=[],re=[],last='',cache=new WeakMap(),lastVer=0;
const U={tab:'draw',sid:'',fi:0,tool:'pen',color:4,plane:0,only:false,sym:false,onion:false,real:false,paper:false,zoom:1,play:true,clip:null,float:null,sel:null,fmt:'asm',only1:false,num:'0FFh',bin:false,flipH:false,flipV:false,keep:false,dedupe:true,start:0,samp:true,xtab:0,pick:0,inst:0};
const S=()=>P.sprites.find(s=>s.id===U.sid)||P.sprites[0],F=()=>{const s=S();return s.frames[U.fi=clamp(U.fi,0,s.frames.length-1)]};
const M=()=>MODES[P.mode],W=()=>S().w*P.size,H=()=>S().h*P.size;
const sol=(s,f)=>{let r=cache.get(f);if(!r){r=solve(P,s,f);r.look=look(P,s,r.planes);cache.set(f,r)}return r};
const dirtyF=f=>{if(f)cache.delete(f);else cache=new WeakMap()};

// ---- 知らせ ----
let tt;function toast(t,act,fn){const b=$('toast');b.textContent='';b.append(el('span',{textContent:t}));if(act)b.append(btn(act,()=>{b.hidden=true;fn()}));b.hidden=false;clearTimeout(tt);tt=setTimeout(()=>b.hidden=true,act?8000:3500)}

// ---- やり直しと保存 ----
const snap=()=>JSON.stringify(pack(P));
function commit(){const s=snap();if(s===last)return;un.push(last);if(un.length>150)un.shift();re=[];last=s;touched=true;Store.save(JSON.parse(s));Store.cur(P.id);autoVer();btns()}
function autoVer(){if(!lastVer)lastVer=Date.now();else if(Date.now()-lastVer>20*6e4){lastVer=Date.now();Store.addVer(JSON.parse(last),'自動',true).catch(()=>{})}}
function hist(a,b){if(!a.length)return;dropFloat(true);b.push(last);last=a.pop();const id=P.id;P=unpack(JSON.parse(last));P.id=id;Store.save(pack(P));dirtyF();all()}
const btns=()=>{$('undo').disabled=!un.length;$('redo').disabled=!re.length};
$('undo').onclick=()=>hist(un,re);$('redo').onclick=()=>hist(re,un);
function openP(o,quiet){U.float=U.sel=null;P=unpack(o);U.sid=P.sprites[0].id;U.fi=0;U.plane=0;U.inst=0;un=[];re=[];last=snap();dirtyF();lastVer=0;touched=false;if(!M().four&&U.color===0)U.color=4;Store.cur(P.id);all()}
function stateText(){const s=Store.state(P.id);let t;
  if(!touched&&!s.known)t='見本です。描きはじめると自動で保存します';
  else if(s.cloud==='ok')t=s.dirty?'保存しています…':'Claudeのアカウントに保存ずみ（ほかの端末でも続きが描けます）';
  else if(s.cloud==='full')t='Claudeのアカウントに入りきりません。この端末には保存しています。作品ファイルも残してください';
  else if(s.cloud==='fail')t='Claudeのアカウントに届いていません。この端末には保存ずみです。つながりしだい送ります';
  else if(s.cloud==='none')t=s.local?'この端末のブラウザに保存ずみ。作品ファイルも残すと安心です':'このブラウザには保存できません。「保存」から作品ファイルを残してください';
  else t=s.local?'この端末に保存ずみ':'保存先を確かめています…';
  $('sv').textContent=t;$('where').textContent=s.cloud==='none'?'描いたものは、このブラウザの中に自動で保存されます。ほかの端末へは作品ファイルで移してください。':'描いたものは、この端末とあなたのClaudeのアカウントに自動で保存されます。別の端末で開いても続きから描けます。'}

// ---- 見出し ----
{let g='',o;for(const k in MODES){if(MODES[k].m!==g){g=MODES[k].m;o=el('optgroup',{label:g==='MSX2'?'MSX2（V9938）':g==='MSX2+'?'MSX2+・turbo R（V9958）':'MSX1（TMS9918）'});$('mode').append(o)}o.append(new Option(modeName(k),k))}}
$('pname').onchange=()=>{P.name=$('pname').value.trim()||'無題';commit();stateText()};
$('mode').onchange=()=>{const a=P.mode,b=$('mode').value;dropFloat();P.mode=b;P.split=fixSplit(P,P.split);if(MODES[a].type!==MODES[b].type)for(const s of P.sprites){if(s.kind==='plane'){P.mode=a;s.frames=s.frames.map(f=>({t:f.t,px:seen(P,s,f)}));s.kind='paint';P.mode=b}}
  dirtyF();commit();all()};
$('size').onchange=()=>{const n=+$('size').value,o=P.size;if(n===o)return;dropFloat();
  for(const s of P.sprites){if(s.kind==='plane'){s.frames=s.frames.map(f=>({t:f.t,px:seen(P,s,f)}));s.kind='paint'}const w=s.w*o,h=s.h*o,nw=clamp(Math.ceil(w/n),1,4),nh=clamp(Math.ceil(h/n),1,4);for(const f of s.frames)f.px=crop(f.px,w,h,nw*n,nh*n);s.w=nw;s.h=nh}
  P.size=n;dirtyF();commit();all()};
const crop=(a,w,h,W,H)=>{const o=new Uint8Array(W*H);for(let y=0;y<Math.min(h,H);y++)for(let x=0;x<Math.min(w,W);x++)o[y*W+x]=a[y*w+x];return o};
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{location.hash=b.dataset.tab;tab(b.dataset.tab)});
function tab(t){if(!$('t-'+t))t='draw';dropFloat();U.tab=t;document.body.dataset.at=t;document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===t));for(const k of['draw','scene','export','save'])$('t-'+k).hidden=k!==t;({draw:drawAll,scene:sceneAll,export:expAll,save:saveAll})[t]()}
addEventListener('hashchange',()=>tab(location.hash.slice(1)||'draw'));

// ---- 小さな絵 ----
function paintTo(c,a,w,h,z,bg){c.width=w*z;c.height=h*z;const x=c.getContext('2d');if(bg!=null){x.fillStyle=css(rgbOf(P,bg)[0]);x.fillRect(0,0,c.width,c.height)}
  for(let i=0;i<a.length;i++)if(a[i]){const r=rgbOf(P,a[i]),X=(i%w)*z,Y=(i/w|0)*z;x.fillStyle=css(r[0]);x.fillRect(X,Y,z,z);if(M().four&&z>1){x.fillStyle=css(r[1]);x.fillRect(X+z/2,Y,z/2,z)}}return c}
const thumb=(s,f)=>{const c=el('canvas');paintTo(c,sol(s,f).look,s.w*P.size,s.h*P.size,Math.max(1,Math.floor(48/Math.max(s.w,s.h)/P.size)),P.bg);return c};

// ---- 方眼 ----
const TOOLS=[['pen','ペン','B'],['era','消しゴム','E'],['fill','塗る','G'],['line','線','L'],['rect','四角','R'],['box','塗り四角','Shift+R'],['oval','丸','O'],['sel','選ぶ','M'],['drop','色を取る','I']];
let D={};
function layout(){const w=W(),h=H(),s=S(),t2=M().type===2,av=$('wrap').clientWidth-2,big=av>520;
  const colW=s.kind==='plane'?(t2?54:22):s.layers*11+3,gr=s.w*colW+4,hexw=big&&s.kind==='paint'&&s.w*s.layers<=3?s.w*s.layers*(P.size/4*8+8):big&&s.kind==='plane'&&s.w<=2?s.w*(P.size/4*8+8):0,gl=26;
  const mh=innerWidth>760?Math.max(320,innerHeight-$('wrap').getBoundingClientRect().top-scrollY-28):1e4;let d=Math.max(3,Math.floor(Math.min((av-gl-gr-hexw)/w,mh/h)));d=Math.max(3,Math.floor(d*U.zoom));
  D={d,gl,colW,gr,hexw,w,h,cw:gl+w*d+gr+hexw,ch:h*d+18,top:16}}
const curA=()=>{const f=F();return S().kind==='paint'?f.px:f.planes[U.plane].bits},val=()=>S().kind==='paint'?U.color:1;
function drawSheet(){layout();const c=$('sheet'),r=devicePixelRatio||1,{d,gl,w,h,top}=D;c.width=D.cw*r;c.height=(D.ch+1)*r;c.style.width=D.cw+'px';c.style.height=D.ch+1+'px';const x=c.getContext('2d');x.scale(r,r);
  const s=S(),f=F(),so=sol(s,f),dk=dark(),ink=dk?'#f1f0f4':'#15151c',sub=dk?'#aaa8b8':'#6a6978',bl=dk?'#8587ff':'#3a3acb';
  const pl=s.kind==='plane',a=pl?(U.only?null:so.look):U.real?so.look:f.px;
  const dot=(X,Y,v,al=1)=>{const c=rgbOf(P,v);x.globalAlpha=al;x.fillStyle=css(c[0]);x.fillRect(gl+X*d,top+Y*d,d,d);if(M().four){x.fillStyle=css(c[1]);x.fillRect(gl+X*d+d/2,top+Y*d,d/2,d)}x.globalAlpha=1};
  x.fillStyle=dk?'#0f0f12':'#fff';x.fillRect(0,0,D.cw,D.ch+1);
  if(U.paper){x.fillStyle=dk?'#1b1b21':'#f3f2f8';for(let Y=0;Y<h;Y++)for(let X=Y&1;X<w;X+=2)x.fillRect(gl+X*d,top+Y*d,d,d)}else{const b=rgbOf(P,P.bg),l=b[0][0]*2+b[0][1]*4+b[0][2]>900;x.fillStyle=css(b[0]);x.fillRect(gl,top,w*d,h*d);x.fillStyle=l?'#0002':'#fff2';for(let Y=0;Y<h;Y++)for(let X=Y&1;X<w;X+=2)x.fillRect(gl+X*d,top+Y*d,d,d)}
  if(U.onion&&s.frames.length>1){const o=sol(s,s.frames[(U.fi+s.frames.length-1)%s.frames.length]).look;for(let i=0;i<o.length;i++)if(o[i])dot(i%w,i/w|0,o[i],.28)}
  if(a)for(let i=0;i<a.length;i++)if(a[i])dot(i%w,i/w|0,a[i]);
  if(pl){const b=f.planes[U.plane];for(let i=0;i<b.bits.length;i++)if(b.bits[i]){const X=i%w,Y=i/w|0,cc=b.col[Y*s.w+(X/P.size|0)]&15;if(U.only){if(cc)dot(X,Y,cc);else{x.fillStyle=sub;x.fillRect(gl+X*d,top+Y*d,d,d)}}x.fillStyle=ink;x.strokeStyle=dk?'#000':'#fff';const q=Math.max(2,d*.26);x.fillRect(gl+X*d+(d-q)/2,top+Y*d+(d-q)/2,q,q);x.lineWidth=1;x.strokeRect(gl+X*d+(d-q)/2,top+Y*d+(d-q)/2,q,q)}}
  if(U.float){const g=U.float;for(let Y=0;Y<g.h;Y++)for(let X=0;X<g.w;X++){const v=g.a[Y*g.w+X],gx=X+g.x,gy=Y+g.y;if(v&&gx>=0&&gy>=0&&gx<w&&gy<h)dot(gx,gy,pl?15:v)}}
  for(let i=0;i<=w;i++){const m=i%P.size===0,e=i%8===0;x.fillStyle=m?bl:e?(U.paper?sub:'#888c'):(U.paper?dk?'#34333d':'#d9d8e2':'#8886');if(d>5||e)x.fillRect(gl+i*d-(m?1:0),top,m?2:1,h*d)}
  for(let i=0;i<=h;i++){const m=i%P.size===0,e=i%8===0;x.fillStyle=m?bl:e?(U.paper?sub:'#888c'):(U.paper?dk?'#34333d':'#d9d8e2':'#8886');if(d>5||e)x.fillRect(gl,top+i*d-(m?1:0),w*d,m?2:1)}
  if(U.sym){x.fillStyle='#ff9d00';x.fillRect(gl+w*d/2-1,top,3,h*d)}
  x.strokeStyle='#ff9d00';x.lineWidth=2;{const X=gl+s.ox*d+d/2,Y=top+s.oy*d+d/2;if(s.ox>=0&&s.oy>=0&&s.ox<w&&s.oy<h&&(s.ox||s.oy)){x.beginPath();x.arc(X,Y,Math.max(3,d*.4),0,7);x.stroke()}}
  x.font='11px "M PLUS 1 Code",monospace';x.textBaseline='middle';x.textAlign='right';x.fillStyle=sub;for(let i=0;i<h;i+=d>=11?1:d>=6?2:4)x.fillText(i,gl-7,top+i*d+d/2+.5);
  x.textAlign='center';x.fillStyle=sub;for(let i=0;i<w;i+=d*4>20?4:8)x.fillText(i,gl+i*d+d/2,8);
  // はみ出しの印
  for(const o of so.over){x.fillStyle=dk?'#ff7a68':'#d1261b';x.fillRect(gl-5,top+o.y*d,5,o.n*d);x.lineWidth=2;x.strokeStyle=x.fillStyle;x.strokeRect(gl+o.cx*P.size*d+1,top+o.y*d+1,P.size*d-2,o.n*d-2)}
  // 右の欄：段ごとの色
  const gx=gl+w*d+6,sq=(X,Y,v,ww,hh)=>{const c=rgbOf(P,v);x.fillStyle=css(c[0]);x.fillRect(X,Y,ww,hh);if(M().four){x.fillStyle=css(c[1]);x.fillRect(X+ww/2,Y,ww/2,hh)}x.lineWidth=1;x.strokeStyle=sub;x.strokeRect(X+.5,Y+.5,ww-1,hh-1)},gap=d>8?2:0;
  x.font='600 11px "M PLUS 1 Code",monospace';
  if(!pl){for(let cx=0;cx<s.w;cx++)so.planes.forEach((p,j)=>{for(let Y=0;Y<h;Y++){const v=p.col[Y*s.w+cx];if(!(v&15))continue;const X=gx+cx*D.colW+j*11;sq(X,top+Y*d+gap/2,v&15,9,d-gap);if(v&64){x.fillStyle='#ff9d00';x.fillRect(X-2,top+Y*d+gap/2,2,d-gap)}}});
    x.fillStyle=sub;for(let cx=0;cx<s.w;cx++)for(let j=0;j<s.layers;j++)x.fillText(j+1,gx+cx*D.colW+j*11+5,8)}
  else{const p=f.planes[U.plane];x.fillStyle=sub;for(let cx=0;cx<s.w;cx++){x.fillText('色',gx+cx*D.colW+8,8);if(M().type===2){x.fillText('CC',gx+cx*D.colW+26,8);x.fillText('IC',gx+cx*D.colW+43,8)}
      for(let Y=0;Y<h;Y++){const v=p.col[Y*s.w+cx],X=gx+cx*D.colW,yy=top+Y*d+gap/2;sq(X,yy,v&15,16,d-gap);if(M().type===2)[[64,18],[32,35]].forEach(([b,o])=>{if(b===64&&!U.plane)return;x.strokeStyle=sub;x.lineWidth=1;x.strokeRect(X+o+.5,yy+.5,14,d-gap-1);if(v&b){x.fillStyle=b===64?'#ff9d00':bl;x.fillRect(X+o+2,yy+2,11,Math.max(1,d-gap-4))}})}x.fillStyle=sub}}
  if(D.hexw&&d>=11){x.textAlign='left';x.font='13px "M PLUS 1 Code",monospace';let X=gx+D.gr;const ps=pl?[f.planes[U.plane]]:so.planes;for(let cx=0;cx<s.w;cx++)for(const p of ps){for(let Y=0;Y<h;Y++){let t='';for(let k=0;k<P.size;k+=4){let v=0;for(let b=0;b<4;b++)v=v*2+(p.bits[Y*w+cx*P.size+k+b]?1:0);t+=v.toString(16).toUpperCase()}x.fillStyle=/[^0]/.test(t)?ink:sub;x.fillText(t,X,top+Y*d+d/2+.5)}X+=P.size/4*8+8}}
  const q=U.float?{x:U.float.x,y:U.float.y,w:U.float.w,h:U.float.h}:U.sel;if(q){x.setLineDash([5,4]);x.lineWidth=2;x.strokeStyle=ink;x.strokeRect(gl+q.x*d,top+q.y*d,q.w*d,q.h*d);x.setLineDash([])}
}
// 選んで動かす
function lift(){const q=U.sel;if(!q)return;const a=curA(),w=W(),o=new Uint8Array(q.w*q.h);for(let y=0;y<q.h;y++)for(let x=0;x<q.w;x++){const i=(q.y+y)*w+q.x+x;o[y*q.w+x]=a[i];a[i]=0}U.float={...q,a:o};U.sel=null;dirtyF(F())}
function dropFloat(quiet){const g=U.float;U.sel=null;if(!g)return;const a=curA(),w=W(),h=H();for(let y=0;y<g.h;y++)for(let x=0;x<g.w;x++){const v=g.a[y*g.w+x],X=x+g.x,Y=y+g.y;if(v&&X>=0&&Y>=0&&X<w&&Y<h)a[Y*w+X]=v}U.float=null;dirtyF(F());if(!quiet)commit()}
const inR=(q,p)=>q&&p.x>=q.x&&p.y>=q.y&&p.x<q.x+q.w&&p.y<q.y+q.h;
let G=null;const pts=new Map(),sheet=$('sheet');
const at=e=>{const r=sheet.getBoundingClientRect(),X=e.clientX-r.left,Y=e.clientY-r.top;return{x:Math.floor((X-D.gl)/D.d),y:Math.floor((Y-D.top)/D.d),X}};
const plot=(a,x,y,v)=>{const w=W(),h=H();if(x<0||y<0||x>=w||y>=h)return;a[y*w+x]=v;if(U.sym)a[y*w+w-1-x]=v};
const lineT=(p,q,f)=>{let x=p.x,y=p.y;const dx=Math.abs(q.x-x),dy=-Math.abs(q.y-y),sx=x<q.x?1:-1,sy=y<q.y?1:-1;let e=dx+dy;for(let n=0;n<400;n++){f(x,y);if(x===q.x&&y===q.y)break;const t=2*e;if(t>=dy){e+=dy;x+=sx}if(t<=dx){e+=dx;y+=sy}}};
function gutter(p,start){const s=S();if(s.kind!=='plane')return false;const gx=p.X-(D.gl+D.w*D.d+6);if(gx<0||p.y<0||p.y>=H())return start?gx>=0:true;const cx=Math.floor(gx/D.colW);if(cx<0||cx>=s.w)return true;const o=gx-cx*D.colW,pl=F().planes[U.plane],i=p.y*s.w+cx,t2=M().type===2;
  const k=start?(o<17||!t2?'c':o<34?64:32):G.k;if(start){G.k=k;if(k==='c')G.v=U.color;else G.v=pl.col[i]&k?0:k}
  if(k==='c'){if(t2)pl.col[i]=pl.col[i]&0x60|G.v;else for(let y=p.y-p.y%P.size,n=0;n<P.size;n++,y++)pl.col[y*s.w+cx]=G.v}else if(!(k===64&&!U.plane))pl.col[i]=pl.col[i]&~k|G.v;
  dirtyF(F());drawSheet();return true}
function stroke(p){const a=curA(),v=G.v;
  if(G.t==='pen'){lineT(G.p,p,(x,y)=>plot(a,x,y,v));G.p=p}
  else{a.set(G.base);const o=G.o,x0=Math.min(o.x,p.x),x1=Math.max(o.x,p.x),y0=Math.min(o.y,p.y),y1=Math.max(o.y,p.y);
    if(G.t==='line')lineT(o,p,(x,y)=>plot(a,x,y,v));
    else if(G.t==='rect'||G.t==='box'){for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(G.t==='box'||x===x0||x===x1||y===y0||y===y1)plot(a,x,y,v)}
    else{const rx=(x1-x0+1)/2,ry=(y1-y0+1)/2,cx=x0+rx-.5,cy=y0+ry-.5,inn=(x,y)=>((x-cx)/rx)**2+((y-cy)/ry)**2<=1.02;for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(inn(x,y)&&!(inn(x-1,y)&&inn(x+1,y)&&inn(x,y-1)&&inn(x,y+1)))plot(a,x,y,v)}}
  dirtyF(F());drawSheet()}
function flood(p,v){const a=curA(),w=W(),h=H(),src=S().kind==='plane'?a:a,t=src[p.y*w+p.x];if(t===v)return;const q=[[p.x,p.y]];while(q.length){const[x,y]=q.pop();if(x<0||y<0||x>=w||y>=h||a[y*w+x]!==t)continue;a[y*w+x]=v;q.push([x+1,y],[x-1,y],[x,y+1],[x,y-1])}}
sheet.onpointerdown=e=>{pts.set(e.pointerId,e);if(pts.size===2){if(G&&G.base)curA().set(G.base);if(G&&G.fl)U.float=G.fl;G={pan:1,x:e.clientX,y:e.clientY};dirtyF(F());drawSheet();return}if(pts.size>2)return;
  sheet.setPointerCapture(e.pointerId);const p=at(e);G={o:p,p,base:curA().slice()};
  if(gutter(p,true)){G.g=1;return}if(p.x<0||p.y<0||p.x>=W()||p.y>=H()){if(U.float||U.sel){dropFloat();drawAll()}G=null;return}
  let t=U.tool;if(e.button===2)t='era';else if(e.altKey)t='drop';
  if(t==='drop'){const v=sol(S(),F()).look[p.y*W()+p.x];if(v)setColor(v);U.tool='pen';toolsUI();G=null;return}
  if(t==='sel'){if(U.float&&inR(U.float,p)){G.mv={x:U.float.x,y:U.float.y};G.t='mv';G.fl={...U.float};return}if(U.sel&&inR(U.sel,p)){lift();G.mv={x:U.float.x,y:U.float.y};G.t='mv';drawSheet();return}dropFloat();U.sel={x:p.x,y:p.y,w:1,h:1};G.t='sel';drawSheet();return}
  if(U.float||U.sel){dropFloat();G.base=curA().slice()}
  if(t==='fill'){flood(p,val());dirtyF(F());commit();drawAll();G=null;return}
  G.t=t==='era'?'pen':t;G.v=t==='era'?0:val();stroke(p)};
sheet.onpointermove=e=>{if(!pts.has(e.pointerId)||!G)return;if(G.pan){if(e.pointerId===[...pts.keys()][1]){$('wrap').scrollLeft-=e.clientX-G.x;const dy=e.clientY-G.y;if($('wrap').scrollHeight>$('wrap').clientHeight+2)$('wrap').scrollTop-=dy;else scrollBy(0,-dy);G.x=e.clientX;G.y=e.clientY}return}
  for(const v of(e.getCoalescedEvents&&e.getCoalescedEvents().length?e.getCoalescedEvents():[e])){const p=at(v);if(G.g){if(p.y!==G.p.y)lineT({x:0,y:G.p.y},{x:0,y:p.y},(_,y)=>gutter({...p,y},false));G.p=p;continue}
    if(G.t==='mv'){U.float.x=G.mv.x+p.x-G.o.x;U.float.y=G.mv.y+p.y-G.o.y;drawSheet()}
    else if(G.t==='sel'){const x=clamp(p.x,0,W()-1),y=clamp(p.y,0,H()-1);U.sel={x:Math.min(x,G.o.x),y:Math.min(y,G.o.y),w:Math.abs(x-G.o.x)+1,h:Math.abs(y-G.o.y)+1};drawSheet()}
    else if(p.x!==G.p.x||p.y!==G.p.y||G.t!=='pen')stroke(p)}};
const upE=e=>{if(!pts.delete(e.pointerId))return;const g=G;if(!pts.size)G=null;if(!g||g.pan)return;if(g.t==='sel'||g.t==='mv'){editUI();return}G=null;commit();drawAll()};
sheet.onpointerup=upE;sheet.onpointercancel=e=>{if(G&&G.base&&!G.g&&G.t!=='mv'){curA().set(G.base);dirtyF(F())}pts.delete(e.pointerId);G=null;drawSheet()};sheet.oncontextmenu=e=>e.preventDefault();

// 全体への操作
function each(fn,vert){const s=S(),f=F(),w=W(),h=H();dropFloat();const g=a=>{const o=new Uint8Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const[X,Y]=fn(x,y,w,h);if(X>=0&&Y>=0&&X<w&&Y<h)o[y*w+x]=a[Y*w+X]}return o};
  if(f.px)f.px=g(f.px);else f.planes.forEach((p,j)=>{if(U.only&&j!==U.plane)return;p.bits=g(p.bits);if(vert&&M().type===2){const c=p.col.slice();for(let y=0;y<h;y++)for(let k=0;k<s.w;k++)p.col[y*s.w+k]=c[fn(0,y,w,h)[1]*s.w+k]}});dirtyF(f);commit();drawAll()}
const OPS={fh:()=>each((x,y,w)=>[w-1-x,y]),fv:()=>each((x,y,w,h)=>[x,h-1-y],1),rot:()=>W()===H()?each((x,y,w)=>[y,w-1-x]):toast('回せるのは、横と縦が同じ枚数のときだけです'),
  l:()=>each((x,y,w)=>[(x+1)%w,y]),r:()=>each((x,y,w)=>[(x+w-1)%w,y]),u:()=>each((x,y,w,h)=>[x,(y+1)%h],1),d:()=>each((x,y,w,h)=>[x,(y+h-1)%h],1)};
function copy(){const w=W();if(U.float)U.clip={...U.float,a:U.float.a.slice()};else{const q=U.sel||{x:0,y:0,w,h:H()},a=curA(),o=new Uint8Array(q.w*q.h);for(let y=0;y<q.h;y++)for(let x=0;x<q.w;x++)o[y*q.w+x]=a[(q.y+y)*w+q.x+x];U.clip={...q,a:o}}U.clip.k=S().kind;toast('コピーしました。ほかのコマやキャラにも貼れます');editUI()}
function paste(){if(!U.clip)return;dropFloat();const c=U.clip,k=S().kind;U.float={x:c.x,y:c.y,w:c.w,h:c.h,a:c.a.map(v=>v?(k==='plane'?1:c.k==='plane'?U.color:v):0)};U.tool='sel';toolsUI();drawSheet()}
function wipe(){if(U.float)U.float=null;else if(U.sel){lift();U.float=null}else{const f=F();if(f.px)f.px.fill(0);else f.planes.forEach((p,j)=>{if(!U.only||j===U.plane)p.bits.fill(0)})}U.sel=null;dirtyF(F());commit();drawAll()}

// ---- 描く画面の部品 ----
function toolsUI(){const t=$('tools');t.textContent='';for(const[k,n,key]of TOOLS)t.append(btn(n,()=>{if(k!=='sel')dropFloat();U.tool=k;toolsUI();drawSheet()},{title:n+'（'+key+'）',ariaPressed:String(U.tool===k)}));
  t.append(btn('左右対称',()=>{U.sym=!U.sym;toolsUI();drawSheet()},{ariaPressed:String(U.sym)}),btn('左右反転',OPS.fh),btn('上下反転',OPS.fv),btn('回す',OPS.rot));
  for(const[k,g,n]of[['l','←','左'],['r','→','右'],['u','↑','上'],['d','↓','下']])t.append(btn(g,OPS[k],{ariaLabel:'絵を1ドット'+n+'へずらす',title:'絵を1ドット'+n+'へずらす'}));
  t.append(btn('コピー',copy),btn('貼る',paste,{id:'paste'}),btn('消去',wipe),btn('前のコマを透かす',()=>{U.onion=!U.onion;toolsUI();drawSheet()},{ariaPressed:String(U.onion)}),btn('白い方眼',()=>{U.paper=!U.paper;toolsUI();drawSheet()},{title:'下地を、背景の色と白い方眼で切りかえます',ariaPressed:String(U.paper)}),btn('拡大',()=>{U.zoom=U.zoom>=4?1:U.zoom*2;toolsUI();drawSheet()},{textContent:'拡大 '+U.zoom+'倍'}));editUI()}
const editUI=()=>{const p=$('paste');if(p)p.disabled=!U.clip};
function setColor(c){U.color=c;palUI();mixUI()}
const chip=(c,on,f,lab)=>{const r=rgbOf(P,c),b=btn('',f,{className:'sw',ariaLabel:lab||'色'+c,ariaPressed:String(on)});b.style.background=M().four?`linear-gradient(90deg,${css(r[0])} 50%,${css(r[1])} 50%)`:css(r[0]);b.append(el('i',{textContent:c}));return b};
function palUI(){const p=$('pal');p.textContent='';const z=btn('',()=>{if(S().kind==='paint'){U.tool='era';toolsUI()}else setColor(0)},{className:'sw z',ariaLabel:'0番：透明（消しゴム）',ariaPressed:String(U.color===0)});z.append(el('i',{textContent:'0'}));p.append(z);for(let c=1;c<16;c++)p.append(chip(c,U.color===c,()=>{if(U.tool==='era')U.tool='pen';setColor(c);toolsUI()}));
  const e=$('pedit');e.textContent='';const m=M();
  if(m.pal!=='edit'){e.append(el('p',{className:'note',textContent:m.pal==='tms'?'MSX1の色は、この15色で決まっています。':'SCREEN 8のスプライトの色は、この15色で決まっています。'}));return}
  const ids=m.four?[0,1,2,3]:[U.color||1];if(m.four)e.append(el('p',{className:'note',textContent:'SCREEN 6は4色です。1ドットの左半分と右半分に別の色を置けるので、15通りの組み合わせから選びます。'}));
  for(const c of ids){const r=el('div',{className:'rgb'}),h=el('h2',{textContent:`${c}番の色を作る`}),v=el('span',{className:'note'});const show=()=>v.textContent=`COLOR=(${c},${P.pal[c].join(',')})`;show();
    'RGB'.split('').forEach((n,i)=>{const o=el('span',{textContent:P.pal[c][i]}),g=el('input',{type:'range',min:0,max:7,value:P.pal[c][i],ariaLabel:c+'番の'+['赤','緑','青'][i]});g.oninput=()=>{P.pal[c]=P.pal[c].map((q,k)=>k===i?+g.value:q);o.textContent=g.value;show();dirtyF();drawSheet();const b=$('pal').children;for(let k=1;k<16;k++){const q=rgbOf(P,k);b[k].style.background=m.four?`linear-gradient(90deg,${css(q[0])} 50%,${css(q[1])} 50%)`:css(q[0])}};g.onchange=()=>{commit();listUI();framesUI();mixUI();msgUI()};r.append(el('span',{textContent:n}),g,o)});
    e.append(h,r,v)}}
function mixUI(){const s=S(),on=M().type===2&&s.layers>1;$('mixc').hidden=!on;if(!on)return;const c=U.color||1;$('mixn').textContent=`${c}番と重ねたときに出る3色めです。この組なら、1ラインに2枚で3色置けます。`;const m=$('mix');m.textContent='';const sq=v=>{const b=el('b'),r=rgbOf(P,v);b.style.background=M().four?`linear-gradient(90deg,${css(r[0])} 50%,${css(r[1])} 50%)`:css(r[0]);return b};
  for(let x=1;x<16;x++){const o=c|x;if(o===c||o===x)continue;m.append(btn('',()=>setColor(o),{ariaLabel:`${c}番と${x}番で${o}番`,title:`${o}番を選ぶ`}));m.lastChild.append(sq(c),sq(x),'→',sq(o),String(o))}
  if(!m.children.length)m.append(el('p',{className:'note',textContent:c===15?'15番はどの色と重ねても15番です。':'この色と組んで3色めになる番号はありません。'}))}
function planesUI(){const s=S(),e=$('planes');e.hidden=s.kind!=='plane';if(e.hidden)return;U.plane=clamp(U.plane,0,s.layers-1);e.textContent='';const r=el('div',{className:'row'});for(let i=0;i<s.layers;i++)r.append(btn((i+1)+'枚め',()=>{dropFloat();U.plane=i;planesUI();drawSheet()},{ariaPressed:String(i===U.plane)}));
  e.append(el('h2',{textContent:'描く1枚を選ぶ'}),r,el('div',{className:'row'},btn('この1枚だけ見る',()=>{U.only=!U.only;planesUI();drawSheet()},{ariaPressed:String(U.only)}),btn('全部の段をいまの色に',()=>{const p=F().planes[U.plane];p.col=p.col.map(v=>v&0x60|U.color);dirtyF(F());commit();drawAll()})),
  el('p',{className:'note',textContent:M().type===2?'方眼の右の欄で、段ごとの色を塗れます。CCを入れた段は、上の枚とまざって（OR）別の色になります。ICを入れた段は、当たり判定に入りません。':'方眼の右の欄を押すと、1枚ぶんの色が変わります。'}))}
function listUI(){const l=$('list'),x=l.scrollLeft;l.textContent='';for(const s of P.sprites){const b=btn('',()=>{dropFloat();U.sid=s.id;U.fi=0;drawAll()},{className:'th',ariaPressed:String(s===S())});b.append(thumb(s,s.frames[0]),el('span',{textContent:s.name}));l.append(b)}l.scrollLeft=x}
function framesUI(){const l=$('frames'),x=l.scrollLeft,s=S();l.textContent='';s.frames.forEach((f,i)=>{const b=btn('',()=>{dropFloat();U.fi=i;drawAll()},{className:'th',ariaLabel:(i+1)+'コマ目',ariaPressed:String(i===U.fi)});b.append(thumb(s,f),el('span',{textContent:(i+1)+(sol(s,f).over.length?' はみ出し':'')}));l.append(b)});l.scrollLeft=x;$('ft').value=F().t;$('fdel').disabled=s.frames.length<2;$('fl').disabled=!U.fi;$('fr').disabled=U.fi>=s.frames.length-1;$('fadd').disabled=s.frames.length>=64}
function msgUI(){const s=S(),o=sol(s,F()).over,m=$('msg'),t2=M().type===2;m.textContent='';m.className=o.length?'bad':'';
  if(!o.length){m.append(el('span',{textContent:s.kind==='plane'?'実機と同じ重なり方で表示しています。':'このコマは、色のはみ出しがありません。'}));return}
  const lim=t2?(s.layers>1?`1ラインに${s.layers}枚では出せない組み合わせ`:'1ライン1色まで'):`1枚の中に${s.layers}色まで`;
  m.append(el('span',{textContent:`赤い印の${t2?o.length+'段':o.length+'枚'}は色が多すぎます（${lim}）。`}),btn(U.real?'描いた色で見る':'実機での見え方',()=>{U.real=!U.real;drawSheet();msgUI()},{ariaPressed:String(U.real)}));
  if(s.layers<4)m.append(btn('重ねる枚数を増やす',()=>{s.layers++;dirtyF();commit();drawAll()}));
  if(M().pal==='edit'&&!M().four&&s.layers>1&&t2)m.append(btn('色の番号を並べ替える',()=>{dropFloat();const r=reorder(P);if(r.after<r.before){applyMap(P,r.map);U.color=r.map[U.color]||U.color;dirtyF();commit();drawAll();toast(sol(S(),F()).over.length?'はみ出しを減らしました。残りは色数を減らすか、枚数を増やしてください':'並べ替えで、はみ出しがなくなりました')}else toast('並べ替えでは減らせませんでした。色数を減らすか、枚数を増やしてください')},{title:'見た目の色は変えずに、パレットの番号だけを入れ替えます'}));
  m.append(btn('近い色に直す',()=>{const f=F();f.px=sol(s,f).look.slice();dirtyF(f);commit();drawAll()}))}
function setUI(){const s=S(),t2=M().type===2,B=build(P,{only:[s.id]});if(document.activeElement!==$('cname'))$('cname').value=s.name;$('cw').value=s.w;$('ch').value=s.h;$('cl').value=s.layers;$('kind').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k===s.kind));
  $('kindn').textContent=s.kind==='paint'?'好きな色で描くと、何枚に分けてどう重ねるかをツールが計算します。':'スプライトを1枚ずつ、段ごとの色とCC・ICまで自分で決めます。';
  $('ox').value=s.ox;$('oy').value=s.oy;$('org').value=[['tl',0,0],['c',W()/2,H()/2],['f',W()/2,H()-1]].find(a=>a[1]===s.ox&&a[2]===s.oy)?.[0]||'';
  const ps=parts(P,s,F()),ln=new Array(H()).fill(0);for(const p of ps)for(let y=0;y<P.size;y++)ln[p.dy+y]++;const mx=Math.max(0,...ln),lim=t2?8:4;
  const d=$('facts');d.textContent='';for(const[k,v]of[['使う枚数',`${ps.length}枚（画面全体で32枚まで）`],['横一列',`最大${mx}枚（上限${lim}枚）。横に${mx?Math.floor(lim/mx):lim}人まで並べても消えません`],['データ',`パターン${B.pats.length}種類 ${B.pats.length*B.step*8}バイト${t2?`、色セット${B.cols.length}種類 ${B.cols.length*16}バイト`:''}（全${s.frames.length}コマ）`]])d.append(el('dt',{textContent:k}),el('dd',{textContent:v}));
  $('cdel').disabled=P.sprites.length<2;const i=P.sprites.indexOf(s);$('cup').disabled=!i;$('cdn').disabled=i>=P.sprites.length-1}
function rulesUI(){const m=M(),t2=m.type===2;$('rh').textContent=modeName(P.mode)+'のスプライトの決まり';const R=t2?['1枚の中では、横1ラインごとに1色を選べます。','2枚重ねて下の枚のCCを1にすると、重なった所は2つの番号のORの色（1番と2番なら3番）になります。2枚で3色、3枚で7色まで出せます。','横一列に出せるのは8枚まで。9枚めからは、その段だけ消えます。透明な段も1枚と数えます。','画面全体では32枚まで。番号の若いものが手前に出ます。']:['1枚に使える色は1色です。2色にしたいときは2枚重ねます。','横一列に出せるのは4枚まで。5枚めからは、その段だけ消えます。透明な段も1枚と数えます。','画面全体では32枚まで。番号の若いものが手前に出ます。'];
  R.push(`大きさは8×8か16×16のどちらかで、画面全体で1つです。形は8×8で256個、16×16で64個まで置けます。`,`Y座標は、見せたい位置より1小さい値を書きます。Y=${t2?216:208}は「ここから後ろは出さない」という印です。`,'左端に少しずつ出すときは、色のバイトの最上位（EC）を1にすると32ドット左へずれます。','反転の機能はありません。逆向きの絵もデータとして持つので、書き出しで左右反転を足せます。');
  if(m.s===8)R.push('SCREEN 8のスプライトは、パレットではなく決まった15色で出ます。');if(m.s===6)R.push('SCREEN 6は1ドットが左右半分ずつに分かれ、4色から別々に選べます。');if(m.s===7)R.push('SCREEN 7でも、スプライトの1ドットは画面の2ドットぶんの幅です。');if(m.s>=10)R.push('SCREEN 10〜12のスプライトは、パレットの16色で出ます。');
  $('rules').replaceChildren(...R.map(t=>el('li',{textContent:t})))}
function drawAll(){if(U.tab!=='draw')return;listUI();framesUI();drawSheet();msgUI();palUI();planesUI();mixUI();setUI();toolsUI();rulesUI();btns();$('bg').value=P.bg}
for(let i=1;i<5;i++){$('cw').append(new Option(i+'枚',i));$('ch').append(new Option(i+'枚',i));$('cl').append(new Option(i+'枚',i))}for(let i=0;i<16;i++)$('bg').append(new Option(i+'番',i));
$('bg').onchange=()=>{P.bg=+$('bg').value;commit();drawAll()};
$('fadd').onclick=()=>{dropFloat();const s=S(),f=F();s.frames.splice(U.fi+1,0,f.px?{t:f.t,px:f.px.slice()}:{t:f.t,planes:f.planes.map(p=>({bits:p.bits.slice(),col:p.col.slice()}))});U.fi++;commit();drawAll()};
$('fdel').onclick=()=>{dropFloat(true);S().frames.splice(U.fi,1);commit();drawAll()};
const mvF=d=>()=>{dropFloat();const f=S().frames,j=U.fi+d;[f[U.fi],f[j]]=[f[j],f[U.fi]];U.fi=j;commit();drawAll()};$('fl').onclick=mvF(-1);$('fr').onclick=mvF(1);
$('ft').onchange=()=>{F().t=clamp(Math.round(+$('ft').value)||1,1,250);commit();framesUI()};
$('play').onclick=()=>{U.play=!U.play;$('play').setAttribute('aria-pressed',U.play)};
function resize(w,h){dropFloat();const s=S(),W0=W(),H0=H(),z=P.size;const nw=w*z,nh=h*z;for(const f of s.frames){if(f.px)f.px=crop(f.px,W0,H0,nw,nh);else f.planes.forEach((p,i)=>{p.bits=crop(p.bits,W0,H0,nw,nh);const c=new Uint8Array(w*nh);for(let y=0;y<nh;y++)for(let x=0;x<w;x++)c[y*w+x]=y<H0?p.col[y*s.w+Math.min(x,s.w-1)]:p.col[(H0-1)*s.w+Math.min(x,s.w-1)];p.col=c})}s.w=w;s.h=h;dirtyF();commit();drawAll()}
$('cw').onchange=()=>resize(+$('cw').value,S().h);$('ch').onchange=()=>resize(S().w,+$('ch').value);
$('cl').onchange=()=>{dropFloat();const s=S(),n=+$('cl').value;for(const f of s.frames)if(f.planes){while(f.planes.length<n)f.planes.push({bits:new Uint8Array(W()*H()),col:new Uint8Array(s.w*H()).fill(U.color||15)});f.planes.length=n}s.layers=n;dirtyF();commit();drawAll()};
$('kind').onclick=e=>{const k=e.target.dataset.k,s=S();if(!k||k===s.kind)return;dropFloat();s.frames=s.frames.map(f=>k==='plane'?{t:f.t,planes:solve(P,s,f).planes}:{t:f.t,px:seen(P,s,f)});s.kind=k;U.plane=0;dirtyF();commit();drawAll()};
$('cname').onchange=()=>{S().name=$('cname').value.trim()||'chr';commit();listUI()};
const orgF=()=>{S().ox=clamp(Math.round(+$('ox').value)||0,-64,64);S().oy=clamp(Math.round(+$('oy').value)||0,-64,64);commit();drawAll()};$('ox').onchange=$('oy').onchange=orgF;
$('org').onchange=()=>{const v=$('org').value;if(!v)return;$('ox').value=v==='tl'?0:W()/2;$('oy').value=v==='tl'?0:v==='c'?H()/2:H()-1;orgF()};
$('cadd').onclick=()=>{dropFloat();const s=newSprite(P);P.sprites.push(s);U.sid=s.id;U.fi=0;commit();drawAll()};
$('cdup').onclick=()=>{dropFloat();const o=pack({...P,sprites:[S()],scene:[]}),s=unpack(o).sprites[0];s.id=uid();s.name=S().name+'_2';P.sprites.splice(P.sprites.indexOf(S())+1,0,s);U.sid=s.id;commit();drawAll()};
$('cdel').onclick=()=>{dropFloat();const s=S(),i=P.sprites.indexOf(s);P.sprites.splice(i,1);P.scene=P.scene.filter(k=>k.s!==s.id);U.sid=P.sprites[Math.max(0,i-1)].id;U.fi=0;commit();drawAll();toast(s.name+'を消しました','元に戻す',()=>{hist(un,re);U.sid=s.id;drawAll()})};
const mvC=d=>()=>{const i=P.sprites.indexOf(S()),a=P.sprites;[a[i],a[i+d]]=[a[i+d],a[i]];commit();drawAll()};$('cup').onclick=mvC(-1);$('cdn').onclick=mvC(1);
$('cimp').onclick=()=>pickFile('import');

// ---- 動き ----
let tick=0,pk='';function loop(){requestAnimationFrame(loop);const now=performance.now();if(now-tick<15)return;tick=now;
  if(document.hidden||!P)return;
  if(U.tab==='draw'&&!pts.size){const s=S(),i=U.play?frameAt(s,now/1000*60):U.fi,f=s.frames[i]||s.frames[0],k=[s.id,i,last.length,P.bg,un.length,re.length].join();const so=sol(s,f);if(k!==pk||pv0!==so){pk=k;pv0=so;paintTo($('pv'),so.look,W(),H(),Math.max(2,Math.floor(Math.min(8,160/W()))),P.bg)}}
  if(U.tab==='scene')sceneDraw(now/1000*60)}
let pv0=null;
function frameAt(s,t){let n=0;for(const f of s.frames)n+=f.t;t=Math.floor(t)%n;for(let i=0;i<s.frames.length;i++){t-=s.frames[i].t;if(t<0)return i}return 0}

// ---- 試す ----
const sprOf=i=>P.sprites.find(s=>s.id===i.s);
const partsC=new WeakMap();const sparts=(s,f)=>{const so=sol(s,f);let r=partsC.get(so);const k=P.mag+','+s.ox+','+s.oy;if(!r||r.k!==k){const m=P.mag?2:1;r={k,p:parts(P,s,f).map(p=>({...p,dx:(p.dx-s.ox)*m,dy:(p.dy-s.oy)*m}))};partsC.set(so,r)}return r.p};
const SW=284;let scn=0,sLast='';
function sceneDraw(t){const lim=$('slim').checked,rot=$('srot').checked,ins=P.scene.map(i=>{const s=sprOf(i);return{x:i.x,y:i.y,parts:sparts(s,s.frames[frameAt(s,t)])}}),k=JSON.stringify([P.scene,P.scene.map(i=>frameAt(sprOf(i),t)),lim,P.mode,P.pal,P.bg,P.mag,U.inst,rot?scn:0,last.length,P.split]);if(rot)scn++;if(k===sLast)return;sLast=k;
  const z=vdp(P,ins,{limit:lim,rot:rot?scn:0}),h=M().h,c=$('scene'),q=M().four?4:2;if(c.width!==SW*q||c.height!==h*2){c.width=SW*q;c.height=h*2}
  const x=c.getContext('2d'),im=x.createImageData(SW*q,h*2),d=new Uint32Array(im.data.buffer),C=[];for(let i=0;i<16;i++)for(const s of rgbOf(P,i))C.push(0xFF000000|Math.round(s[2])<<16|Math.round(s[1])<<8|Math.round(s[0]));
  const b=C[P.bg*2],bz=C[P.bg*2+1];for(let y=0;y<h*2;y++){const Y=y>>1,row=y*SW*q;for(let X=0;X<256;X++){const v=z.px[Y*256+X];for(let j=0;j<q;j++)d[row+X*q+j]=v?C[v*2+(j>=q/2?1:0)]:j>=q/2?bz:b}
    const n=z.line[Y];const w=16/z.max*q;for(let X=0;X<28*q;X++){const b=(X-2*q)/w;d[row+256*q+X]=b<0?0xFF888888:b<n?(b>=z.max?0xFF1B26D1:n>=z.max?0xFF0078E0:0xFFCB3A3A):Math.abs(X-18*q)<1?0xFF1B26D1:0xFFE8E6EE}}
  x.putImageData(im,0,0);x.font='600 15px "M PLUS 1 Code",monospace';x.textBaseline='middle';x.fillStyle='#fff';for(let a=0,b;a<h;a=b){b=a;while(b<h&&z.line[b]===z.line[a])b++;if(z.line[a]&&b-a>7)x.fillText(z.line[a],259*q,a+b)}
  x.fillStyle='#d1261b';x.fillText(z.max,(256+18.8)*q,10);P.split.forEach((v,k)=>{x.strokeStyle='#fff';x.lineWidth=3;x.beginPath();x.moveTo(0,v*2);x.lineTo(256*q,v*2);x.stroke();x.strokeStyle='#d1261b';x.lineWidth=2;x.setLineDash([10,6]);x.stroke();x.setLineDash([])});const i=P.scene[U.inst];if(i){const s=sprOf(i),m=P.mag?2:1;x.strokeStyle='#ff9d00';x.lineWidth=2;x.setLineDash([6,4]);x.strokeRect((i.x-s.ox*m)*q-2,(i.y-s.oy*m)*2-2,s.w*P.size*m*q+4,s.h*P.size*m*2+4);x.setLineDash([])}
  const mx=Math.max(...z.line);const inf=$('sinfo');const bm=Math.max(...z.bands.map(b=>b.n)),dbl=P.split.length;inf.className=mx>z.max||bm>32?'warn':'';const tx=(dbl?`上から${z.bands.map(b=>b.n).join('・')}枚（1段に32枚まで）。`:`${z.total}枚（32枚まで）。`)+`いちばん混んでいる段は${mx}枚（上限${z.max}枚）。`+(bm>32?(dbl?'32枚をこえた段では、33枚めから出ません。':'33枚めからは出ません。ダブラーで段を分けると出せます。'):'')+(mx>z.max?(lim?'右の赤い段で、あふれた分が消えています。':'右の赤い段は、実機では消えます。'):bm>32?'':'消える所はありません。');if(inf.textContent!==tx)inf.textContent=tx;
  let o='';if(i){const s=sprOf(i),ps=ins[U.inst].parts,sz=P.size*(P.mag?2:1);let n=0,at=0;for(let y=0;y<h;y++)if(z.line[y]>n&&ps.some(p=>y>=i.y+p.dy&&y<i.y+p.dy+sz)){n=z.line[y];at=y}o=n?`枠で囲んだ「${s.name}」の高さでは、上から${at}ライン目がいちばん混んで${n}枚。`+(n<z.max?`同じ高さに、あと${z.max-n}枚置けます。`:n===z.max?'ちょうど上限です。':`${n-z.max}枚あふれています。上下にずらすか、重ねる枚数を減らしてください。`):''}const so=$('sone');if(so.textContent!==o)so.textContent=o}
function autoLines(n){P.split=n?autoSplit(P,P.scene.map(i=>{const s=sprOf(i);return{x:i.x,y:i.y,parts:sparts(s,s.frames[0])}}),n+1):[];commit();sceneAll()}
function dblUI(){$('dn').value=P.split.length;$('dnote').textContent='描いている途中で表を取りかえて、32枚の上限を段ごとに使います。横一列の'+(M().type===2?8:4)+'枚は増えません。';const l=$('dlines');l.textContent='';if(!P.split.length)return;
  P.split.forEach((v,k)=>{const i=el('input',{type:'number',min:16,max:M().h-16,value:v,onchange:()=>{const a=[...P.split];a[k]=Math.round(+i.value)||v;P.split=fixSplit(P,a);commit();sceneAll()}});l.append(el('label',{className:'ck'},`境目${k+1}`,i))});
  l.append(btn('いまの並びに合わせる',()=>autoLines(P.split.length)),el('p',{className:'note',textContent:'赤い点線が境目で、上下に動かせます。'+(M().type===2?'切りかえには線の割り込み（R#19）を使います。':'この画面モードの確認用ROMは、線の割り込みを使わずに境目まで待つので、人数が多いと動きがゆっくりになります。')}))}
$('dn').onchange=()=>autoLines(+$('dn').value);
function sceneAll(){dblUI();if(!P.scene.length&&P.sprites.length)P.scene.push({s:S().id,x:120,y:90});U.inst=clamp(U.inst,0,Math.max(0,P.scene.length-1));sLast='';$('mag').checked=P.mag;const a=$('sadd');a.textContent='';for(const s of P.sprites){const b=btn('',()=>{if(P.scene.length>=32)return toast('置けるのは32人までです');const k=P.scene.length;P.scene.push({s:s.id,x:40+k*37%180,y:40+k*29%120});U.inst=k;commit();sceneAll()},{className:'th',title:s.name+'を置く'});b.append(thumb(s,s.frames[0]),el('span',{textContent:s.name+'を置く'}));a.append(b)}
  const l=$('slist');l.textContent='';P.scene.forEach((i,k)=>{const s=sprOf(i);l.append(el('div',{className:'item'},btn(`${k+1}. ${s.name}`,()=>{U.inst=k;sceneAll()},{className:'g',ariaPressed:String(k===U.inst)}),btn('手前へ',()=>{const a=P.scene;[a[k-1],a[k]]=[a[k],a[k-1]];U.inst=k-1;commit();sceneAll()},{disabled:!k}),btn('外す',()=>{P.scene.splice(k,1);commit();if(!P.scene.length)U.inst=0;sceneAll()},{disabled:P.scene.length<2})))})}
{const c=$('scene');let g=null;const pos=e=>{const r=c.getBoundingClientRect();return{x:(e.clientX-r.left)/r.width*SW,y:(e.clientY-r.top)/r.height*M().h}};
c.onpointerdown=e=>{const p=pos(e),m=P.mag?2:1;let k=P.scene.findIndex(i=>{const s=sprOf(i),x=p.x-i.x+s.ox*m,y=p.y-i.y+s.oy*m;return x>-4&&y>-4&&x<s.w*P.size*m+4&&y<s.h*P.size*m+4});if(k<0){const j=p.x<256?P.split.findIndex(v=>Math.abs(v-p.y)<6):-1;if(j>=0){c.setPointerCapture(e.pointerId);g={sp:j}}return}c.setPointerCapture(e.pointerId);U.inst=k;g={p,x:P.scene[k].x,y:P.scene[k].y};sceneAll()};
c.onpointermove=e=>{if(!g)return;const p=pos(e);if(g.sp!=null){const a=[...P.split],j=g.sp;a[j]=clamp(Math.round(p.y),j?a[j-1]+16:16,j<a.length-1?a[j+1]-16:M().h-16);P.split=a;return}const i=P.scene[U.inst];i.x=clamp(Math.round(g.x+p.x-g.p.x),-64,255);i.y=clamp(Math.round(g.y+p.y-g.p.y),-64,212)};c.onpointerup=c.onpointercancel=()=>{if(g){const s=g.sp!=null;g=null;commit();if(s)dblUI()}};
c.onkeydown=e=>{const v={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key],i=P.scene[U.inst];if(!v||!i)return;e.preventDefault();i.x=clamp(i.x+v[0],-64,255);i.y=clamp(i.y+v[1],-64,212)};c.onkeyup=()=>commit()}
$('mag').onchange=()=>{P.mag=$('mag').checked;commit()};$('slim').onchange=$('srot').onchange=()=>sLast='';

// ---- 書き出す ----
const FM={asm:['アセンブラ','pasmo・sjasmplus。表示ルーチンつき'],c:['C言語','SDCC。.hと.c'],bas:['MSX-BASIC','そのまま動くプログラム'],bin:['バイナリ','.binと、BLOADで読む形'],rom:['確認用ROM','「試す」の並びがMSXで動く'],png:['PNG画像','ほかの道具へ渡す']};
const fname=()=>(P.name.normalize('NFKC').replace(/[\\/:*?"<>|\s]+/g,'_').slice(0,40)||'sprite');
const opts=()=>({only:U.only1||U.fmt==='bas'?[S().id]:null,flipH:U.flipH&&U.fmt!=='bas',flipV:U.flipV&&U.fmt!=='bas',keep:U.keep,dedupe:U.dedupe,start:U.fmt==='bas'||U.fmt==='rom'?0:U.start*(P.size/8)**2});
const bins=ROMBIN.map(b=>Uint8Array.from(atob(b),c=>c.charCodeAt(0)));
function pngOf(list){const w=Math.max(...list.map(s=>s.w*P.size*s.frames.length)),h=list.reduce((n,s)=>n+s.h*P.size,0),q=M().four?2:1,c=el('canvas',{width:w*q,height:h*q}),x=c.getContext('2d');let y=0;for(const s of list){s.frames.forEach((f,k)=>{const a=sol(s,f).look,sw=s.w*P.size;for(let i=0;i<a.length;i++)if(a[i]){const r=rgbOf(P,a[i]);for(let j=0;j<q;j++){x.fillStyle=css(r[j]);x.fillRect((k*sw+i%sw)*q+j,(y+(i/sw|0))*q,1,q)}}});y+=s.h*P.size}return c}
function make(){ // →{files:[[名前,中身]],tabs:[[名前,文字]],warn,note}
  const o=opts(),B=build(P,o),n=fname(),m=M(),t2=m.type===2,list=P.sprites.filter(s=>!o.only||o.only.includes(s.id)),R={files:[],tabs:[],warn:[...B.warn],note:''};
  if(U.fmt==='asm'){const a=toAsm(P,B,{num:U.num,bin:U.bin});R.files.push(['spr_data.asm',a]);R.tabs.push(['spr_data.asm',a]);
    if(U.samp){const ex=`; 使い方の例。0番のキャラを画面の中央に1コマ出す（画面モードとスプライトの大きさは設定ずみとする）\nSPR_MODE2 equ ${t2?1:0}\nSPR_DOUBLE equ ${P.split.length?1:0}\nSPR_RAM   equ 0C000h      ; 空いているRAMに変えてください\nSPR_PATV  equ ${(m.spr+B.start*8).toString(16).toUpperCase().padStart(5,'0')}h     ; パターンを置くVRAM番地（BIOSの標準）\nSPR_ATRV  equ ${m.atr.toString(16).toUpperCase().padStart(5,'0')}h     ; 属性テーブルのVRAM番地（BIOSの標準）\n\nspr_setup:\n      ld hl,spr_pat\n      ld de,SPR_PATV\n      ld bc,spr_pat_end-spr_pat\n      call spr_vcopy\n${hasPal(P)?'      ld hl,spr_pal\n      call spr_setpal\n':''}      ret\n\nspr_show:\n      call spr_begin\n      ld hl,${B.chars[0].frames[0].name}\n      ld de,120         ; X\n      ld c,90           ; Y\n      call spr_put\n      call spr_end\n      halt              ; 垂直帰線を待つ\n      ld hl,SPR_ATRV\n      jp spr_flush\n\n`;R.files.push(['spr_lib.asm',ex+SPR_ASM]);R.tabs.push(['spr_lib.asm',ex+SPR_ASM]);if(P.split.length){const a=toDbl(P,B)+DBL_ASM;R.files.push(['spr_dbl.asm',a]);R.tabs.push(['spr_dbl.asm',a])}}
    R.note='データと、画面に出すルーチンの2つです。このルーチンは、確認用ROMの中で動いているものと同じです。'+(P.split.length&&U.samp?'spr_dbl.asm は、「試す」で決めた境目で表を取りかえるスプライトダブラーです。':'')}
  else if(U.fmt==='c'){const c=toC(P,B);R.files.push(['spr_data.h',c.h],['spr_data.c',c.c]);R.tabs.push(['spr_data.c',c.c],['spr_data.h',c.h]);R.note='const の配列なのでROMに置かれます。部品の並びはアセンブラ版と同じです。'+(P.split.length?'スプライトダブラーのルーチンは、アセンブラのほうに入ります。':'')}
  else if(U.fmt==='bas'){const b=toBasic(P,B);R.files.push([B.chars[0].name.slice(0,8).toUpperCase()+'.BAS',b+'\x1a']);R.tabs.push(['プログラム',b.replace(/\r/g,'')]);R.note='「描く」で選んでいるキャラを動かします。文字のままのBASICで、LOAD か、WebMSXへの貼り付けで入ります。キーを押すと止まります。'}
  else if(U.fmt==='bin'){const pat=new Uint8Array(flat(B.pats)),f=[['patterns.bin',pat]];if(t2)f.push(['colors.bin',new Uint8Array(flat(B.cols))]);f.push(['frames.bin',new Uint8Array(frameBin(B))]);if(hasPal(P))f.push(['palette.bin',new Uint8Array(palBytes(P))]);f.push(['PATTERN.SPR',new Uint8Array(bload(m.spr+B.start*8,[...pat]))]);
    const h4=v=>v.toString(16).toUpperCase().padStart(4,'0');const t=[...head(P,B),'',`patterns.bin   パターン。VRAMの${h4(m.spr+B.start*8)}hから（BIOSの標準の番地）`,t2?'colors.bin     色セット。16バイトずつ':'','frames.bin     キャラとコマの表。下の並び',hasPal(P)?'palette.bin    パレット。R#16を0にして、ポート9Ahへ順に送る32バイト':'',`PATTERN.SPR    BASICで BLOAD"PATTERN.SPR",S とするとVRAMに入る`,'','frames.bin の並び（番地はファイルの先頭からの位置、下位が先）','  +0  キャラの数','  +1  キャラごとに2バイト：そのキャラの動きの番地','  動き：コマ数、続けて（コマの番地2バイト、長さ1バイト）','  コマ：部品の数、続けて（dy, dx, パターン番号, '+(t2?'色セットの番号':'色')+'）','','キャラの順番',...B.chars.map((c,i)=>`  ${i}  ${c.name}  ${c.frames.length}コマ`)].filter((l,i,a)=>l||a[i-1]!=='').join('\n')+'\n';
    f.push(['readme.txt',t]);R.files=f;R.tabs.push(['readme.txt',t+'\n'+f.map(([n,d])=>`${n.padEnd(14)} ${d.length}バイト`).join('\n')]);R.note='自分のプログラムに incbin で取り込むか、BASICから読む形です。'}
  else if(U.fmt==='rom'){try{const r=toRom(P,B,bins,P.scene.length?P.scene:[{s:S().id,x:120,y:90}]);R.files.push([n+'.rom',r]);const mc={MSX1:'MSX1J',MSX2:'MSX2J','MSX2+':'MSX2PJ'}[m.m];R.tabs.push(['動かし方',`${modeName(P.mode)}で動く${r.length/1024}KBのROMです。「試す」に置いた${Math.min(32,P.scene.length)||1}人が、同じ位置で動きます。${P.split.length?`スプライトダブラーで${P.split.length+1}段に分けています（境目は${P.split.join('、')}ライン目）。`:''}\n\n動かし方\n  1. 保存したzipを、そのまま下のWebMSXの画面に落とす\n     https://webmsx.org/?MACHINE=${mc}\n  2. 矢印キーで動かす。スペースキーで、動かす相手を替える\n\nopenMSXや実機では、zipの中の.romを使ってください（形式はNormal）。`])}catch(e){R.warn=[e.message]}R.note='絵の見え方を、本物のMSXの動きで確かめるためのROMです。'}
  else{const c=pngOf(list);R.canvas=c;R.tabs.push(['PNG','']);R.note='コマを横に、キャラを縦に並べた等倍の画像です。何もない所は透明です。'}
  return R}
let X=null;
function expAll(){const k=$('kinds');k.textContent='';for(const f in FM)k.append(el('button',{type:'button',ariaPressed:String(U.fmt===f),onclick:()=>{U.fmt=f;U.xtab=0;expAll()}},el('b',{textContent:FM[f][0]}),el('small',{textContent:FM[f][1]})));
  const o=$('xopt');o.textContent='';const ck=(k,t,d)=>{const i=el('input',{type:'checkbox',checked:U[k],disabled:!!d,onchange:()=>{U[k]=i.checked;expAll()}});o.append(el('label',{className:'ck'},i,t))},f=U.fmt;
  o.append(el('h2',{textContent:'中に入れるもの'}));if(f!=='bas'&&f!=='rom')ck('only1',`「${S().name}」だけ`);
  if(f==='asm'||f==='c'||f==='bin'){ck('flipH','左右反転した絵も入れる');ck('flipV','上下反転した絵も入れる');ck('dedupe','同じパターンは1つにまとめる')}
  if(f!=='png')ck('keep','空の枚も残す（どのコマも枚数をそろえる）');if(f==='asm'){ck('samp','表示ルーチンも付ける');ck('bin','パターンを2進数で書く');const s=el('select',{id:'xnum',onchange:()=>{U.num=s.value;expAll()}});for(const v of['0FFh','$FF','#FF','0xFF'])s.append(new Option(v,v));s.value=U.num;o.append(el('label',{className:'fld'},'16進数の書き方',s))}
  if(f==='asm'||f==='c'||f==='bin'){const mx=256/(P.size/8)**2-1,i=el('input',{type:'number',id:'xstart',min:0,max:mx,value:U.start,onchange:()=>{U.start=clamp(Math.round(+i.value)||0,0,mx);expAll()}});o.append(el('label',{className:'fld'},`何番のパターンから使うか（${P.size}×${P.size}で0〜${mx}）`,i))}
  try{X=make()}catch(e){X={files:[],tabs:[['','']],warn:['書き出せませんでした：'+e.message],note:''}}
  $('xwarn').replaceChildren(...X.warn.map(w=>el('p',{className:'warn',textContent:w})));$('xnote').textContent=X.note;$('xsave').disabled=!X.files.length&&!X.canvas;$('xcopy').hidden=!['asm','c','bas'].includes(f);
  U.xtab=clamp(U.xtab,0,Math.max(0,X.tabs.length-1));$('xtabs').replaceChildren(...(X.tabs.length>1?X.tabs.map((t,i)=>btn(t[0],()=>{U.xtab=i;expAll()},{ariaPressed:String(i===U.xtab)})):[]));const v=$('xview');v.textContent='';
  if(X.canvas){X.canvas.className='pv';X.canvas.style.width=Math.min(600,X.canvas.width*3)+'px';v.append(X.canvas)}else{const t=(X.tabs[U.xtab]||['',''])[1];if(f==='rom'){for(const p of t.split(/(https:\S+)/))v.append(p.startsWith('https:')?el('a',{href:p,textContent:p,target:'_blank',rel:'noopener'}):p)}else v.textContent=t}}
$('xsave').onclick=async()=>{const n=fname();if(X.canvas){const b=await new Promise(r=>X.canvas.toBlob(r,'image/png'));return saveFile(n+'.png',b)}
  saveFile(n+'-'+U.fmt+'.zip',zip(X.files))};
$('xcopy').onclick=async()=>{try{await navigator.clipboard.writeText(X.tabs[U.xtab][1]);toast('コピーしました')}catch(e){const r=document.createRange();r.selectNodeContents($('xview'));getSelection().removeAllRanges();getSelection().addRange(r);toast('文字を選びました。長押しかCtrl+Cでコピーしてください')}};
let dl=null;try{window.claude&&window.claude.use&&window.claude.use('downloads').then(d=>dl=d)}catch(e){}
async function saveFile(name,data){const b=data instanceof Blob?data:new Blob([data]);
  if(dl){try{await dl.save({filename:name,data:b});toast(name+' を保存しました')}catch(e){if(e&&e.code==='declined')return;toast(e&&e.code==='host_unavailable'?'このアプリでは保存できません。ブラウザで開いてください':'保存できませんでした。もう一度押してください')}return}
  const a=el('a',{href:URL.createObjectURL(b),download:name});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),20000);toast(window.claude?'保存できないときは、「コピー」を使ってください':name+' を保存しました')}

// ---- 保存 ----
const when=t=>{const d=new Date(t);return`${d.getMonth()+1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2,'0')}`};
function saveAll(){stateText();const l=$('plist');l.textContent='';const a=Store.list();if(!a.length)l.append(el('p',{className:'note item',textContent:'保存した作品はまだありません。描きはじめると、ここに入ります。'}));
  for(const e of a)l.append(el('div',{className:'item'},el('span',{className:'g'},el('b',{textContent:e.name}),el('small',{textContent:`${modeName(Object.hasOwn(MODES,e.data.mode)?e.data.mode:'b5')}・キャラ${e.data.sprites.length}・${when(e.updated)}`})),e.id===P.id?el('span',{className:'note',textContent:'開いています'}):btn('開く',()=>{openP(e.data);location.hash='draw';tab('draw')}),btn('複製',()=>{const o=structuredClone(e.data);o.id=uid();o.name+='のコピー';Store.save(o);setTimeout(saveAll,350);toast('複製しました')}),btn('消す',async()=>{const x=await Store.del(e.id);if(e.id===P.id){const r=Store.list()[0];openP(r?r.data:fresh())}saveAll();toast(e.name+'を消しました','元に戻す',()=>{Store.undel(x);saveAll()})})));
  const v=$('vlist');v.textContent='';const vs=Store.vers(P.id);if(!vs.length)v.append(el('p',{className:'note item',textContent:'この作品の版はまだありません。'}));for(const e of vs.slice(0,40))v.append(el('div',{className:'item'},el('span',{className:'g'},el('b',{textContent:e.name||'名前なし'}),el('small',{textContent:when(e.updated)})),btn('この版に戻す',async()=>{try{const o=await Store.open(e);const id=P.id;P=unpack(o);P.id=id;U.sid=P.sprites[0].id;U.fi=0;dirtyF();commit();all();toast('戻しました','やめる',()=>{hist(un,re);saveAll()})}catch(x){toast('この版は開けませんでした')}})))}
const fresh=()=>{const o=structuredClone(SAMPLES[0]);o.id=uid();return o};
$('pnew').onclick=()=>{const p=newProject(P.mode,'無題');p.pal=P.pal.map(c=>[...c]);p.bg=P.bg;p.size=P.size;p.sprites=[newSprite(p)];openP(pack(p));location.hash='draw';tab('draw');toast('同じ画面モードと色で、新しい作品を始めました')};
[1,0].forEach(i=>$(i?'ps1':'ps2').onclick=()=>{const o=structuredClone(SAMPLES[i]);o.id=uid();openP(o);location.hash='draw';tab('draw')});
$('fsave').onclick=()=>saveFile(fname()+'.json',JSON.stringify(pack(P),null,1));$('fload').onclick=()=>pickFile();
$('vadd').onclick=async()=>{try{await Store.addVer(pack(P),$('vname').value.trim());$('vname').value='';toast('いまの版を残しました');setTimeout(saveAll,300)}catch(e){toast('版を残せませんでした。作品ファイルを保存してください')}};

// ---- 取り込み ----
function pickFile(){$('file').value='';$('file').click()}
$('file').onchange=()=>{const f=$('file').files[0];if(f)take(f)};
addEventListener('dragover',e=>e.preventDefault());addEventListener('drop',e=>{e.preventDefault();const f=e.dataTransfer&&e.dataTransfer.files[0];if(f)take(f)});
async function take(f){dropFloat();const n=f.name.toLowerCase(),base=f.name.replace(/\.[^.]*$/,'');
  try{if(/\.json$/.test(n)){const o=JSON.parse(await f.text());unpack(o);const e=Store.get(o.id);if(e&&JSON.stringify(e.data)!==JSON.stringify(pack(unpack(o)))){o.id=uid();o.name=(o.name||'')+'（ファイルから）'}openP(o);touched=true;Store.save(pack(P));location.hash='draw';tab('draw');return toast('作品ファイルを開きました')}
    if(/^image\//.test(f.type)||/\.(png|gif|webp|jpe?g|bmp)$/.test(n))return impImage(await createImageBitmap(f),base);
    if(/\.(bin|spr)$/.test(n)){let b=new Uint8Array(await f.arrayBuffer());if(b[0]===0xFE&&b.length>7)b=b.slice(7);return impBytes([...b],base)}
    impBytes(parseBytes(await f.text()),base)}catch(e){toast(e instanceof SyntaxError?'作品ファイルとして読めませんでした':e.message||'読めませんでした')}}
function addS(s){P.sprites.push(s);U.sid=s.id;U.fi=0;dirtyF();commit();location.hash='draw';tab('draw')}
function impBytes(b,name){const n=P.size*P.size/8;if(b.length<8)throw new Error('数字の並びが見つかりませんでした');const s=fromPatterns(P,b,name);addS(s);toast(`${s.frames.length}個の形を、コマとして取り込みました（${n}バイトで1個）`)}
function impImage(bm,name){const dg=$('dlg'),V={k:1,cw:Math.min(4,Math.max(1,Math.ceil(bm.width/P.size))),ch:Math.min(4,Math.max(1,Math.ceil(bm.height/P.size))),key:'a',pal:M().pal==='edit'&&!M().four?'make':'keep',L:M().type===2?3:2};
  if(bm.width>P.size*4&&bm.width%P.size===0&&bm.width>bm.height*1.5)V.cw=V.ch=Math.min(4,Math.max(1,Math.round(bm.height/P.size)));
  if(bm.width>4096||bm.height>4096)return toast('画像が大きすぎます（4096ドットまで）');
  const pv=el('canvas',{className:'pv'}),info=el('p',{className:'note'});let out=null;
  const sel=(id,t,list,key)=>{const s=el('select',{id,onchange:()=>{V[key]=isNaN(s.value)?s.value:+s.value;go()}});for(const[v,x]of list)s.append(new Option(x,v));s.value=V[key];return el('label',{className:'fld'},t,s)};
  function go(){const w=Math.max(1,Math.floor(bm.width/V.k)),h=Math.max(1,Math.floor(bm.height/V.k)),c=el('canvas',{width:w,height:h}),x=c.getContext('2d',{willReadFrequently:true});const c0=el('canvas',{width:bm.width,height:bm.height}),x0=c0.getContext('2d',{willReadFrequently:true});x0.drawImage(bm,0,0);const src=x0.getImageData(0,0,bm.width,bm.height).data,d=x.createImageData(w,h),h2=V.k>>1;for(let y=0;y<h;y++)for(let X=0;X<w;X++){const i=((y*V.k+h2)*bm.width+X*V.k+h2)*4;d.data.set(src.subarray(i,i+4),(y*w+X)*4)}
    if(V.key==='c'){const k=src.slice(0,3);for(let i=0;i<d.data.length;i+=4)if(Math.abs(d.data[i]-k[0])+Math.abs(d.data[i+1]-k[1])+Math.abs(d.data[i+2]-k[2])<24)d.data[i+3]=0}
    const Q=unpack(pack({...P,sprites:[],scene:[]}));Q.sprites=[];const a=quant(Q,d.data,w*h,V.pal==='make'),fw=V.cw*P.size,fh=V.ch*P.size,s={id:uid(),name:name.slice(0,30)||'gazou',w:V.cw,h:V.ch,layers:V.L,kind:'paint',ox:0,oy:0,frames:[]};
    for(let y=0;y<h&&s.frames.length<64;y+=fh)for(let X=0;X<w&&s.frames.length<64;X+=fw){const p=new Uint8Array(fw*fh);let any=0;for(let j=0;j<fh;j++)for(let i=0;i<fw;i++)if(X+i<w&&y+j<h)any|=p[j*fw+i]=a[(y+j)*w+X+i];if(any)s.frames.push({t:8,px:p})}
    if(!s.frames.length){info.textContent='取り込む絵がありません。透明にする色を変えてみてください。';out=null;return}
    Q.sprites=[s];if(V.pal==='make'&&M().type===2){const r=reorder(Q);applyMap(Q,r.map)}
    out={Q,s};let ov=0;const n=Math.min(8,s.frames.length),z=Math.max(1,Math.min(6,Math.floor(560/(fw*Math.min(n,4)))));pv.width=fw*z*Math.min(n,4);pv.height=fh*z*Math.ceil(n/4);const cx=pv.getContext('2d'),keep=P;cx.fillStyle=css(rgbOf(Q,P.bg&&V.pal!=='make'?P.bg:0)[0]);cx.fillRect(0,0,pv.width,pv.height);
    s.frames.forEach((f,i)=>{const r=solve(Q,s,f);ov+=r.over.length;if(i<n){const lk=look(Q,s,r.planes);for(let q=0;q<lk.length;q++)if(lk[q]){cx.fillStyle=css(rgbOf(Q,lk[q])[0]);cx.fillRect((i%4*fw+q%fw)*z,((i/4|0)*fh+(q/fw|0))*z,z,z)}}});
    info.textContent=`${s.frames.length}コマになります。上は実機での見え方です。`+(ov?`色が多すぎる所が${ov}か所あり、近い色に置きかえて見せています。取り込んだあとで直せます。`:'色のはみ出しはありません。')+(w>fw*4*8?'':'')}
  dg.textContent='';const one=[1,2,3,4].map(i=>[i,`${i*P.size}ドット`]);
  dg.append(el('div',{className:'card'},el('h2',{textContent:`画像を取り込む（${bm.width}×${bm.height}）`}),pv,info,el('div',{className:'set'},sel('ik','縮める',[1,2,3,4,5,6,8,10,12,16].map(v=>[v,v===1?'そのまま':`${v}分の1`]),'k'),sel('iw','1コマの横',one,'cw'),sel('ih','1コマの縦',one,'ch'),sel('il','重ねる枚数',[1,2,3,4].map(i=>[i,i+'枚']),'L'),sel('it','透明にする所',[['a','画像の透明な所'],['c','左上の色']],'key'),...(M().pal==='edit'&&!M().four?[sel('ip','色',[['make','画像から作り直す'],['keep','いまの色に合わせる']],'pal')]:[])),
    ...(M().pal==='edit'&&!M().four&&P.sprites.length?[el('p',{className:'note',textContent:'「画像から作り直す」を選ぶと、この作品のパレットが入れ替わり、ほかのキャラの色も変わります。'})]:[]),el('div',{className:'row'},btn('取り込む',()=>{if(!out)return;if(V.pal==='make'){P.pal=out.Q.pal}dg.close();addS(out.s);toast('取り込みました')},{className:'main'}),btn('やめる',()=>dg.close()))));
  go();dg.showModal()}

// ---- キー ----
addEventListener('keydown',e=>{if($('dlg').open||/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)&&e.target.type!=='checkbox'&&e.target.type!=='range')return;const k=e.key.toLowerCase();
  if(e.ctrlKey||e.metaKey){if(k==='z'){e.preventDefault();e.shiftKey?hist(re,un):hist(un,re)}else if(k==='y'){e.preventDefault();hist(re,un)}else if(U.tab==='draw'&&k==='c'&&!String(getSelection())){e.preventDefault();copy()}else if(U.tab==='draw'&&k==='v'){e.preventDefault();paste()}return}
  if(U.tab!=='draw')return;const t={b:'pen',e:'era',g:'fill',l:'line',r:e.shiftKey?'box':'rect',o:'oval',m:'sel',i:'drop'}[k];if(t){if(t!=='sel')dropFloat();U.tool=t;toolsUI();drawSheet();return}
  if(k===','||k==='.'){dropFloat();const n=S().frames.length;U.fi=(U.fi+(k==='.'?1:n-1))%n;drawAll()}else if(k==='delete'||k==='backspace')wipe();else if(k==='escape'){dropFloat();drawAll()}
  else if(k.startsWith('arrow')&&!/^(BUTTON|A|SUMMARY)$/.test(e.target.tagName)&&!e.target.closest('#frames,#list')){e.preventDefault();const d={arrowleft:[-1,0,'l'],arrowright:[1,0,'r'],arrowup:[0,-1,'u'],arrowdown:[0,1,'d']}[k];if(U.sel&&!U.float)lift();if(U.float){U.float.x+=d[0];U.float.y+=d[1];drawSheet()}else OPS[d[2]]()}});

// ---- 始まり ----
function all(){$('pname').value=P.name;$('mode').value=P.mode;$('size').value=P.size;stateText();btns();tab(U.tab)}
let rz;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{if(U.tab==='draw')drawSheet()},80)});new MutationObserver(()=>U.tab==='draw'&&drawSheet()).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
const start=d=>{const c=Store.cur(),e=(c&&Store.get(c))||Store.list()[0];U.tab=location.hash.slice(1)||'draw';if(!$('t-'+U.tab))U.tab='draw';
  if(e)openP(e.data);else if(d&&d.p)openP(d.p);else openP(fresh());requestAnimationFrame(loop);document.fonts&&document.fonts.ready.then(()=>U.tab==='draw'&&drawSheet());
  Store.init({state:stateText,first(){if(!touched&&!Store.get(P.id)){const e=Store.list()[0];if(e)openP(e.data)}},list(){if(U.tab==='save')saveAll()},
    adopt(id){if(id===P.id){openP(Store.get(id).data);toast('別の端末で描いた続きに更新しました')}},fork(id,n){if(id===P.id){const t=U.tab;openP(Store.get(n).data);toast('別の端末でも直していたので、この端末の分を別の作品として残しました')}},gone(id){if(id===P.id){const e=Store.list()[0];openP(e?e.data:fresh())}}})};
addEventListener('pagehide',()=>Store.flush());document.addEventListener('visibilitychange',()=>document.hidden&&Store.flush());
window.claude?.hot?.snapshot(()=>({p:touched?pack(P):null}));
start(window.claude?.hot?.data);
}
