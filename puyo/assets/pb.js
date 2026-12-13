/* ぷよ図（.pb）を、同じ色のつながり・立体感・マス目・列番号つきの絵に描き直す。
   元の <span class="p 色"> の並び（上の段から左→右、6列）をそのまま読む。
   スクリプトが動かない環境では元の丸い点の図が表示される。 */
(function(){
  var NS='http://www.w3.org/2000/svg';
  var CMAP={red:'r',green:'g',blue:'b',yellow:'y',purple:'p',garbage:'o',block:'k',hard:'h',other:'x'};
  var COL={r:'#e8413b',g:'#22a852',b:'#2f74f0',y:'#ffd21a',p:'#9b4fd6',o:'#e6e6e6',k:'#8a8f98',h:'#4b5160',x:'#8a8a8a'};
  var DARK={r:'#8f1d1a',g:'#0f5c2b',b:'#163f8f',y:'#9a7600',p:'#4f2378',o:'#888',k:'#444',h:'#c9ced8',x:'#444'};
  var LINK={r:1,g:1,b:1,y:1,p:1};
  var S=20,PAD=4,RAD=.44,LW=.55,BG='#c9cdd3',GRID='#d6d9de';
  function defs(){
    if(document.getElementById('pb-defs'))return;
    var o='<svg id="pb-defs" xmlns="'+NS+'" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true"><defs>';
    for(var c in LINK){o+='<radialGradient id="pbg-'+c+'" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".35" stop-color="'+COL[c]+'"/><stop offset="1" stop-color="'+DARK[c]+'"/></radialGradient>';}
    o+='<radialGradient id="pbg-x" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".35" stop-color="#8a8a8a"/><stop offset="1" stop-color="#444"/></radialGradient>';
    o+='</defs></svg>';
    var d=document.createElement('div');d.innerHTML=o;document.body.insertBefore(d.firstChild,document.body.firstChild);
  }
  function svgOf(cells,H){
    var W=6*S+PAD*2,BH=H*S+PAD*2,Ht=BH+14,i,c,r,v,o=[];
    function at(c,r){return (c<0||c>5||r<0||r>=H)?null:cells[r*6+c];}
    function cx(c){return PAD+c*S+S/2;}function cy(r){return PAD+r*S+S/2;}
    o.push('<svg xmlns="'+NS+'" width="'+W+'" height="'+Ht+'" viewBox="0 0 '+W+' '+Ht+'" aria-hidden="true" focusable="false">');
    o.push('<rect width="'+W+'" height="'+BH+'" rx="4" fill="'+BG+'"/>');
    for(c=0;c<6;c++)for(r=0;r<H;r++)o.push('<rect x="'+(PAD+c*S+.5)+'" y="'+(PAD+r*S+.5)+'" width="'+(S-1)+'" height="'+(S-1)+'" fill="none" stroke="'+GRID+'"/>');
    var w=S*LW;
    for(c=0;c<6;c++)for(r=0;r<H;r++){v=at(c,r);if(!v||!LINK[v])continue;
      if(at(c+1,r)===v)o.push('<rect x="'+cx(c)+'" y="'+(cy(r)-w/2)+'" width="'+S+'" height="'+w+'" fill="url(#pbg-'+v+')" stroke="'+DARK[v]+'" stroke-width="1.2"/>');
      if(at(c,r+1)===v)o.push('<rect x="'+(cx(c)-w/2)+'" y="'+cy(r)+'" width="'+w+'" height="'+S+'" fill="url(#pbg-'+v+')" stroke="'+DARK[v]+'" stroke-width="1.2"/>');}
    var rad=S*RAD;
    for(c=0;c<6;c++)for(r=0;r<H;r++){v=at(c,r);if(!v)continue;
      if(v==='k'||v==='h'){o.push('<rect x="'+(cx(c)-rad)+'" y="'+(cy(r)-rad)+'" width="'+2*rad+'" height="'+2*rad+'" rx="2" fill="'+COL[v]+'" stroke="'+DARK[v]+'" stroke-width="'+(v==='h'?2:1.2)+'"/>');continue;}
      if(v==='o'){var q=rad*.4;o.push('<circle cx="'+cx(c)+'" cy="'+cy(r)+'" r="'+rad+'" fill="#fff" stroke="#555" stroke-width="1.2"/><path d="M'+(cx(c)-q)+' '+(cy(r)-q)+'L'+(cx(c)+q)+' '+(cy(r)+q)+'M'+(cx(c)+q)+' '+(cy(r)-q)+'L'+(cx(c)-q)+' '+(cy(r)+q)+'" stroke="#999" stroke-width="1.6"/>');continue;}
      var f=LINK[v]?'url(#pbg-'+v+')':'url(#pbg-x)';
      o.push('<circle cx="'+cx(c)+'" cy="'+cy(r)+'" r="'+rad+'" fill="'+f+'" stroke="'+DARK[v]+'" stroke-width="1.2"/>');}
    var w2=w-2.4;
    for(c=0;c<6;c++)for(r=0;r<H;r++){v=at(c,r);if(!v||!LINK[v])continue;
      if(at(c+1,r)===v)o.push('<rect x="'+(cx(c)+S*.25)+'" y="'+(cy(r)-w2/2)+'" width="'+S*.5+'" height="'+w2+'" fill="'+COL[v]+'"/>');
      if(at(c,r+1)===v)o.push('<rect x="'+(cx(c)-w2/2)+'" y="'+(cy(r)+S*.25)+'" width="'+w2+'" height="'+S*.5+'" fill="'+COL[v]+'"/>');}
    for(c=0;c<6;c++)o.push('<text x="'+cx(c)+'" y="'+(BH+11)+'" font-size="10" text-anchor="middle" fill="#666" font-family="sans-serif">'+(c+1)+'</text>');
    o.push('</svg>');return o.join('');
  }
  function run(){
    var list=document.querySelectorAll('.pb');if(!list.length)return;defs();
    for(var i=0;i<list.length;i++){var el=list[i];if(el.getAttribute('data-pb'))continue;
      var sp=el.children,cells=[],ok=true;
      for(var j=0;j<sp.length;j++){if(sp[j].tagName!=='SPAN'){ok=false;break;}
        var k=null,cl=sp[j].className.split(/\s+/);for(var t=0;t<cl.length;t++)if(CMAP[cl[t]])k=CMAP[cl[t]];cells.push(k);}
      if(!ok||!cells.length||cells.length%6)continue;
      el.setAttribute('data-pb','1');el.classList.add('pb-svg');el.innerHTML=svgOf(cells,cells.length/6);}
  }
  var st=document.createElement('style');
  st.textContent='.pb.pb-svg{display:inline-block;padding:0;background:none;border-radius:0;gap:0;line-height:0;width:auto}.pb.pb-svg svg{display:block}';
  document.head.appendChild(st);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);else run();
})();
