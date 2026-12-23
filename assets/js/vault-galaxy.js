/* Chrysanthemum Vault: the galaxy.
   The bloom is the way in. Every work is a star on it, and the themes stand beside it in two
   banks; choosing a theme lights its constellation, and any lit star leads through a hexagon
   into that sector (assets/js/vault-console.js). A sector is a chart in galactic coordinates:
   a slanted disc with each work a star on a stalk above or below it, its title and number on
   an elbow line; the chart can be taken hold of and tilted. Choosing a star closes a reticle
   on it and opens its catalogue entry, where the work is charted as a planetary system and
   shown as a hologram: its first reference the star, its other pictures on orbits of their
   own, the work the largest body.
   The first page can also be turned to the series (assets/js/vault-series.js): the flower folds
   into its seed head and the works are drawn as constellations, or all twelve sectors are seen
   from above as one map. A sector has a second view too, its plan: the sector from above, ruled
   into a cell for each series that lives in it. */
(function(){
'use strict';
const V=window.Vault,el=V.el,svg=V.svg,jump=V.jump,plural=V.plural,T=V.T;
const $=id=>document.getElementById(id);
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const narrow=()=>matchMedia('(max-width:900px)').matches;
const f=n=>n.toFixed(1);
const views={home:$('v-home'),arm:$('v-arm'),star:$('v-star')};
const below=$('below'),homeTitle=document.title;   // on the home page, the older sections that follow the galaxy
let current=null;

function show(name){
  for(const k in views)views[k].hidden=(k!==name);
  if(below)below.hidden=(name!=='home');
  if(current!==name){views[name].classList.remove('view');void views[name].offsetWidth;views[name].classList.add('view');}
  current=name;
}
function hash01(str,salt){let h=2166136261^(salt||0);for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}return ((h>>>0)%100000)/100000;}

/* ───────── THE GALAXY ─────────
   The flower, the stars on it and the two banks of sectors beside it are the console
   (assets/js/vault-console.js). This page tells it what the sectors are and which works there
   are, and takes the visitor into a sector when the console says the view is through. */
const stage=$('stage');
let con=null;
/* The sector behind the door. Nothing of its works is in the data this page begins with but
   their number. They are fetched only once a visitor has said they are 18 or older, here or
   in the room itself (eighteen-plus.html keeps the same note for the length of the visit). */
const doorPassed=()=>{try{return sessionStorage.getItem('cv18')==='1';}catch(e){return false;}};
let fetching=null;
function loadClassified(done){
  const have=()=>V.inArm('CLASSIFIED').length>0;
  if(have()){done(true);return;}
  if(window.VAULT_CLASSIFIED_WORKS){V.add(window.VAULT_CLASSIFIED_WORKS);done(have());return;}
  if(fetching){fetching.push(done);return;}
  fetching=[done];
  const s=document.createElement('script'),end=ok=>{const q=fetching;fetching=null;if(ok)V.add(window.VAULT_CLASSIFIED_WORKS);q.forEach(fn=>fn(ok&&have()));};
  s.src='assets/data/vault-classified.js?v=series1';
  s.onload=()=>end(!!window.VAULT_CLASSIFIED_WORKS);s.onerror=()=>{s.remove();end(false);};
  document.head.appendChild(s);
}
function buildHome(){
  const nClassified=window.VAULT_CLASSIFIED||0,plain=t=>t.name.replace(' ',' ');
  const sectors=V.themes.map(t=>{const n=V.inArm(t.key).length;
    return {key:t.key,num:t.num,name:t.name,count:n,href:'#/arm/'+t.key,say:plain(t)+', '+plural(n,'work')+'.'+(t.num?' Sector '+V.code(t.num)+'.':'')};});
  /* Classified, 12,000, stands after the numbered themes and before Other, which has no number */
  if(nClassified){
    const c=T.CLASSIFIED,at=sectors.findIndex(x=>!x.num);
    sectors.splice(at<0?sectors.length:at,0,{key:c.key,num:c.num,name:c.name,count:nClassified,red:true,href:'#/arm/'+c.key,
      say:'Classified, '+plural(nClassified,'work')+'. Sector 12,000. Adults only, 18 and over.',door:()=>!doorPassed(),ready:loadClassified});
  }
  const banks=[$('bank-l'),$('bank-r')];
  if(!window.ChrysanthemumBloom||!window.VaultConsole){
    /* without the flower the sectors are still a list of plain links */
    stage.hidden=true;$('readout').hidden=true;
    sectors.forEach((t,n)=>banks[(t.num&&t.num<=7000)?0:1].appendChild(el('a',{class:'bk lit'+(t.red?' classified':''),href:t.href},[el('span',{class:'bn'},t.name+' ['+t.count+']'),el('span',{class:'bs'},t.num?V.code(t.num):'·')])));
    return;
  }
  /* Where the page asks for it (the home page), the opening plays in full the first time the
     galaxy is seen in a visit; after that, and on a page that opens on a sector or a work, the
     flower is found already open. Replay shows it again. */
  let seen=true;
  if(stage.dataset.opening==='play'&&!/^#\/(arm|star|constellations|map)\b/.test(location.hash)){
    try{seen=!!sessionStorage.getItem('vault-opened');sessionStorage.setItem('vault-opened','1');}catch(e){seen=false;}
  }
  const bloom=ChrysanthemumBloom.mount($('bloom'),seen?{startAt:29,replay:$('replay')}:{replay:$('replay')});
  window.vaultBloom=bloom;
  /* every work is a star on the flower, seated in the order of the catalogue; the works behind
     the door are stars too, though the page knows only how many they are */
  const stars=V.works.filter(w=>w.arms.indexOf('CLASSIFIED')<0).sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0).map(w=>({key:w.key,themes:w.arms}));
  for(let i=1;i<=nClassified;i++)stars.push({key:'CLASSIFIED-'+(i<10?'0':'')+i,themes:['CLASSIFIED'],red:true});
  con=VaultConsole.mount({root:$('console'),stage:stage,stars:$('stars'),bloom:bloom,banks:banks,sectors:sectors,works:stars,
    read:[$('read-1'),$('read-2')],release:$('read-release'),watched:!seen,
    enter:key=>{location.hash='#/arm/'+key;}});
  window.vaultConsole=con;
  /* the series' chart, seated over the flower when the page is turned to the constellations or the map */
  if(window.VaultSeries){
    ser=VaultSeries.chart({root:$('console'),host:$('cstage'),banks:[$('sbank-l'),$('sbank-r')],read:[$('read-1'),$('read-2'),$('read-3')],
      release:$('c-release'),list:$('series-list'),
      heart:()=>{const r=$('bloom').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];},
      address:seriesAddress,
      /* a star opens its work; a nameless mark leads to the door, and beyond it to Classified with the series still chosen */
      open:(s,pin)=>{location.hash=s.anon?'#/arm/CLASSIFIED'+(pin?'?series='+encodeURIComponent(pin):''):'#/star/'+s.key+'?arm='+s.home;},
      sector:planAddress});
    $('series-key').appendChild(VaultSeries.key());
    window.vaultSeries=ser;
  }
}
/* ───────── THREE WAYS TO SEE THE GALAXY ─────────
   Galaxy: the flower and its twelve sectors. Constellations: the series, each drawn as a
   figure. Map: all twelve sectors from above. Turning from the galaxy to either of the others,
   the flower folds back into its seed head and the chart opens out of it; turning back, the
   chart draws in and the flower opens again. Between the constellations and the map the stars
   only change places. Each has its own address: #/, #/constellations and #/map, with the held
   series after it (#/constellations/Smoking?x=Half-orcs). */
const LEDE={g:$('home-lede').textContent,
  c:'A series is drawn as a constellation. Every work stands in one sector, and a series finds its works wherever they stand. Choose a series to gather its stars; hold it and choose a second to see which works carry both names.',
  m:'All twelve sectors seen from above, each ruled into a cell for every series that lives in it. A work stands in the cell of the first series it carries. Choose a series to follow its line from cell to cell, and from sector to sector.'};
const MODE_TITLE={c:'Constellations · Chrysanthemum Vault',m:'Map of the constellations · Chrysanthemum Vault'};
let ser=null,homeMode='g',turnNo=0;
const planAddress=(key,pin)=>{location.hash='#/arm/'+key+'?view=plan'+(pin?'&series='+encodeURIComponent(pin):'');};
/* the address follows what is held, without adding a step to the way back */
function seriesAddress(mode,pin,cross){
  const h='#/'+(mode==='m'?'map':'constellations')+(pin?'/'+encodeURIComponent(pin):'')+(cross?'?x='+encodeURIComponent(cross):'');
  if(location.hash!==h)try{history.replaceState(null,'',h);}catch(e){}
  carry(pin);
}
/* the held series goes along from the constellations to the map and back */
function carry(pin){
  const tail=pin?'/'+encodeURIComponent(pin):'';
  $('mode-c').setAttribute('href','#/constellations'+tail);$('mode-m').setAttribute('href','#/map'+tail);
}
function setMode(mode,pin,cross,atOnce){
  if(!ser||!con)mode='g';
  ['g','c','m'].forEach(k=>{const a=$('mode-'+k);if(k===mode)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
  $('home-lede').textContent=LEDE[mode];
  document.title=MODE_TITLE[mode]||homeTitle;
  carry(mode==='g'?null:pin);
  if(!ser||!con)return;
  const box=$('console'),bloom=window.vaultBloom,turn=++turnNo,now=atOnce||reduce;
  if(mode==='g'){
    if(homeMode==='g'){con.reset();return;}
    homeMode='g';
    ser.hide(()=>{
      if(turn!==turnNo)return;
      box.classList.remove('series','many');$('series-below').hidden=true;stage.classList.remove('folded');$('read-3').textContent='';
      bloom.pause(false);bloom.fold(false,null,now);con.away(false);
    },now);
    return;
  }
  const opt={pin:pin,cross:cross,instant:now};
  if(homeMode!=='g'&&box.classList.contains('series')){homeMode=mode;ser.show(mode,opt);return;}     // from one chart to the other: the stars only change places
  homeMode=mode;con.away(true);
  bloom.pause(false);
  bloom.fold(true,()=>{
    if(turn!==turnNo)return;
    stage.classList.add('folded');box.classList.add('series');$('series-below').hidden=false;
    ser.show(mode,opt);
    setTimeout(()=>{if(turn===turnNo)bloom.pause(true);},600);
  },now);
}
function showHome(mode,pin,cross){
  const was=current;
  show('home');
  setMode(mode||'g',pin||null,cross||null,was!=='home');
  requestAnimationFrame(()=>requestAnimationFrame(()=>stage.classList.remove('zoom')));
}

/* ───────── ONE SECTOR: A CHART IN GALACTIC COORDINATES ─────────
   (In the code a sector is still called an arm, and its address is still #/arm/KEY, so links
   made before the names left the petals arrive where they always did.)
   A sector is drawn the way the stars near the Sun are charted: a disc seen at a slant, ruled
   with rings and spokes, and each work a star on a stalk that rises from its place on the
   disc. Finished works stand above the plane on solid stalks; works in progress hang below it
   on dotted ones. The places on the disc follow the flower's own golden-angle spiral, with the
   sector's first work nearest the centre. Every star's name rides an elbow line: the title over
   the line and the catalogue number under it. */
const GOLDEN=Math.PI*(3-Math.sqrt(5));
function rng(seed){let s=0;for(let i=0;i<seed.length;i++)s=(s*31+seed.charCodeAt(i))>>>0;s=s||7;
  return function(){s=(s+0x6D2B79F5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;return ((t^(t>>>14))>>>0)/4294967296;};}
/* stars alternate above and below the plane, so a sector fills evenly whatever share of it is finished;
   a work in progress keeps its ring and its dotted line */
const SIDE=(w,i)=>i%2===0;
let arm=null;     // the sector now shown: its key, works, filters, stars and where the page was scrolled
function showArm(key,q){
  if(!T[key]||!V.inArm(key).length){location.hash='';return;}
  show('arm');
  views.arm.classList.toggle('classified',key==='CLASSIFIED');
  views.arm.classList.remove('planning');                                  // the chart is measured while it can be seen
  const t=T[key];document.title=t.name.replace(' ',' ')+' · Chrysanthemum Vault';
  if(arm&&arm.key===key&&arm.width===$('armfield').clientWidth){armView(q);return;}   // coming back: nothing is rebuilt
  const ws=V.inArm(key),keep=(arm&&arm.key===key)?arm.state:null;
  arm={key:key,ws:ws,state:keep||{sub:'',cls:'',gen:'',stage:''},stars:[],lit:null,order:[],scrollY:0,width:0,left:null,small:false};
  $('arm-num').textContent=t.num?V.code(t.num):'A sector of its own';
  $('arm-name').textContent=t.name;
  $('arm-lede').textContent=t.about;
  if(!keep){
    const filters=$('arm-filters');filters.textContent='';
    const uniq=fn=>Array.from(new Set([].concat.apply([],ws.map(fn)).filter(Boolean)));
    const rows=[['sub','Series',uniq(w=>w.series).map(s=>[s,s])],
      ['cls','Kind',uniq(w=>[w.cls]).map(c=>[c,V.CLS[c]||c])],['gen','Image',uniq(w=>[w.gen]).map(g=>[g,V.GEN[g]||g])],
      ['stage','Stage',['fin','wip','arc'].filter(s=>ws.some(w=>w.stage===s)).map(s=>[s,V.STAGE[s]])]];
    rows.forEach(row=>{
      if(row[2].length<2)return;
      const r=el('div',{class:'frow',role:'group','aria-label':row[1]},el('span',{class:'fl'},row[1]));
      [['','All']].concat(row[2]).forEach(o=>{
        const b=el('button',{type:'button',class:'chip','aria-pressed':String(o[0]===''),'data-k':row[0],'data-v':o[0]},o[1]);
        b.addEventListener('click',()=>{arm.state[row[0]]=o[0];r.querySelectorAll('.chip').forEach(c=>c.setAttribute('aria-pressed','false'));b.setAttribute('aria-pressed','true');applyFilters();});
        r.appendChild(b);
      });
      filters.appendChild(r);
    });
    $('arm-fwrap').hidden=!filters.children.length;$('arm-fwrap').open=false;
  }
  buildField();
  armView(q);
}
/* A sector has two views. The chart: the disc at a slant, each work a star on a stalk, every
   name written out. The plan: the same works from above, the sector ruled into a cell for each
   series that lives in it (assets/js/vault-series.js). The address says which (?view=plan) and
   may name a series (&series=Smoking): on the plan that series is held; on the chart it is the
   Series filter. */
let planApi=null,planMade='';
function armView(q){
  q=q||new URLSearchParams('');
  const plan=q.get('view')==='plan'&&!!window.VaultSeries,name=q.get('series');
  views.arm.classList.toggle('planning',plan);
  if(!plan&&arm.width!==$('armfield').clientWidth)buildField();          // the window changed size while the plan was showing
  if(!plan&&name!=null)pressChip('sub',name);
  $('arm-v-chart').setAttribute('aria-pressed',String(!plan));$('arm-v-plan').setAttribute('aria-pressed',String(plan));
  applyFilters();
  if(!plan)return;
  $('arm-count').textContent=plural(arm.ws.length,'work')+' · From above';
  const key=arm.key,host=$('pstage'),made=key+'|'+V.works.length+'|'+host.clientWidth;
  if(planApi&&planMade===made){planApi.set(name);return;}
  planMade=made;
  planApi=VaultSeries.plan({host:host,banks:[$('pbank-l'),$('pbank-r')],read:[$('pread-1'),$('pread-2'),$('pread-3')],release:$('p-release'),list:$('plan-list'),
    sector:key,pin:name,
    address:pin=>{try{history.replaceState(null,'',armAddress(key,true,pin));}catch(e){}},
    open:s=>{arm.scrollY=window.scrollY;arm.left=null;location.hash='#/star/'+s.key+'?arm='+key;},
    go:planAddress});
  if(!$('plan-key').firstChild)$('plan-key').appendChild(VaultSeries.key());
}
const armAddress=(key,plan,series)=>{const p=[];if(plan)p.push('view=plan');if(series)p.push('series='+encodeURIComponent(series));return '#/arm/'+key+(p.length?'?'+p.join('&'):'');};
function pressChip(k,v){
  const chips=[].slice.call($('arm-filters').querySelectorAll('.chip[data-k="'+k+'"]')),hit=chips.filter(c=>c.getAttribute('data-v')===v)[0];
  if(!hit)return;
  arm.state[k]=v;chips.forEach(c=>c.setAttribute('aria-pressed',String(c===hit)));
  if(v)$('arm-fwrap').open=true;
}
/* the two buttons that turn the sector from one view to the other; the series in hand goes along */
[['arm-v-chart',false],['arm-v-plan',true]].forEach(b=>$(b[0]).addEventListener('click',()=>{
  if(!arm)return;
  const held=views.arm.classList.contains('planning')?(planApi&&planApi.state().pin):arm.state.sub;
  try{history.replaceState(null,'',armAddress(arm.key,b[1],held||null));}catch(e){}
  armView(new URLSearchParams(location.hash.split('?')[1]||''));
}));
/* The chart. A wide screen carries every name on the chart, each beside its star. A phone has
   no room for that, and neither has a sector with more stars on one side of the plane than can
   be named side by side: there the chart shows the stars alone, the chosen star's name is
   written under the chart, and every work is listed below. */
function buildField(){
  const host=$('armfield'),ws=arm.ws,n=ws.length,W=host.clientWidth,key=arm.key;
  const up=ws.filter((w,i)=>SIDE(w,i)).length,down=n-up;
  let plan=chartPlan(W,up,down,false),labs=[],size=[],lay=null;
  arm.width=W;arm.stars=[];arm.lit=null;
  host.textContent='';host.classList.remove('leaving','still');host.classList.toggle('classified',key==='CLASSIFIED');
  if(!plan.small){
    /* the names are measured first, so the chart can be laid out round them */
    const labW=Math.round(Math.max(150,Math.min(204,W*.19)));
    labs=ws.map(w=>{
      const a=el('a',{class:'slab '+w.stage,href:'#/star/'+w.key+'?arm='+key,title:w.title,style:'max-width:'+labW+'px;visibility:hidden',
        'aria-label':w.title+', '+w.id+', '+V.dateShort(w)+', '+V.STAGE[w.stage].toLowerCase()+'. Open this work.'},
        [el('span',{class:'stt'},w.title),el('span',{class:'sid'},w.id)]);
      host.appendChild(a);
      /* a title takes two lines at most on the chart; a longer one is cut at a word and is whole on its own page */
      const t=a.firstChild,words=w.title.split(' ');
      while(t.offsetHeight>54&&words.length>1){words.pop();t.textContent=words.join(' ').replace(/[\s—–:,(]+$/,'')+'…';}
      return a;
    });
    /* each name's width, the height of its title over the line, and of its number under it */
    size=labs.map(a=>[a.offsetWidth+2,a.firstChild.offsetHeight,a.offsetHeight-a.firstChild.offsetHeight]);
    /* the room each side of the plane begins with: enough for its names to lie a little under half full */
    const room=side=>{let a=0;ws.forEach((w,i)=>{if(SIDE(w,i)===side)a+=(size[i][0]+12)*(size[i][1]+size[i][2]+12);});return a?Math.max(150,a/(W*.47)):34;};
    let zone=[room(true),room(false)];
    /* more room is given only to the side of the plane where names still collide. The weighing
       a chart may take is limited, so one that cannot be settled never holds the page. */
    chartWork=0;
    for(let grow=0;grow<12;grow++){
      lay=layoutChart(W,ws,size,plan,key,zone);
      if(!lay.clash||chartWork>CHART_WORK)break;
      zone=[lay.over?zone[0]*1.1:zone[0],lay.under?zone[1]*1.1:zone[1]];
    }
    /* names that would still lie on one another are not written at all */
    if(lay.clash){labs.forEach(a=>a.remove());labs=[];size=[];plan=chartPlan(W,up,down,true);}
  }
  const small=plan.small;
  if(small)lay=layoutChart(W,ws,size,plan,key,[up?150:30,down?128:30]);
  arm.small=small;
  $('arm-cap').hidden=!small;
  const list=$('arm-list');list.textContent='';list.hidden=!small;
  const H=lay.H,cx=lay.cx,cy=lay.cy,Rx=lay.Rx,Ry=lay.Ry;
  host.style.height=H+'px';
  /* The chart is a solid thing: the disc, each star's foot on it and its head above or below.
     It is drawn from wherever it is looked at, so it can be taken hold of and tilted about its
     centre. At rest it is seen exactly as it was laid out above. M turns the chart's own
     directions (across the disc, up from it, toward its front) into across the screen, down
     it, and toward the viewer. */
  const se=Ry/Rx,ce=Math.sqrt(1-se*se),rest=[1,0,0,0,-ce,se,0,se,ce];
  let M=rest.slice(),raf=0,going=0;
  const pr=(X,Y,Z)=>[cx+M[0]*X+M[1]*Y+M[2]*Z,cy+M[3]*X+M[4]*Y+M[5]*Z];
  const round=(X,Z,R,n)=>{let d='';for(let t=0;t<n;t++){const a=t*6.2832/n,p=pr(X+R*Math.cos(a),0,Z+R*Math.sin(a));d+=(t?'L':'M')+f(p[0])+','+f(p[1]);}return d+'Z';};
  /* a little dust in the plane, thickest at the heart; laid flat, the disc is taller than the chart at rest */
  const ext=Math.ceil(Math.max(0,Rx+24-cy,cy+Rx+24-H)),k=Math.min(window.devicePixelRatio||1,1.5);
  const cv=el('canvas',{class:'planedust',width:Math.round(W*k),height:Math.round((H+2*ext)*k),style:'top:'+(-ext)+'px;height:'+(H+2*ext)+'px','aria-hidden':'true'});
  host.insertBefore(cv,host.firstChild);
  const c=cv.getContext('2d'),r=rng(key),dust=[];c.scale(k,k);
  for(let i=0,dots=Math.round(Rx*Ry/26);i<dots;i++){
    const rr=Math.pow(r(),.72),a=r()*6.283;
    dust.push([Rx*rr*Math.cos(a),Rx*rr*Math.sin(a),.4+r()*.5,(r()<.3?'rgba(255,240,200,':'rgba(214,166,70,')+f(.1+.34*r()*(1-.55*rr))+')']);
  }
  const s=svg('svg',{viewBox:'0 0 '+W+' '+H,'aria-hidden':'true'});
  const hue=key==='CLASSIFIED'?['#ffd9cf','#ef8f78']:['#fff3cf','#e8c97a'];      // the stars behind the door keep the red they have on the flower
  s.appendChild(svg('defs',{},svg('radialGradient',{id:'pt-halo'},[svg('stop',{offset:0,'stop-color':hue[0],'stop-opacity':.55}),svg('stop',{offset:.35,'stop-color':hue[1],'stop-opacity':.16}),svg('stop',{offset:1,'stop-color':hue[1],'stop-opacity':0})])));
  /* the plane: three rings and eight spokes, as on a chart of the nearest stars */
  const grid=svg('g',{class:'grid'}),plane=svg('path',{class:'plane'}),rings=[1,2,3].map(q=>svg('path',{class:'ring'+(q===3?' rim':'')})),spokes=[0,1,2,3].map(()=>svg('path',{class:'spoke'}));
  [plane].concat(rings,spokes).forEach(x=>grid.appendChild(x));
  grid.appendChild(svg('circle',{class:'heart',cx:f(cx),cy:f(cy),r:2.6}));
  s.appendChild(grid);
  if(labs.length)host.insertBefore(s,labs[0]);else host.appendChild(s);
  const gStalk=svg('g'),gStar=svg('g'),gHit=svg('g');
  [gStalk,gStar,gHit].forEach(g=>s.appendChild(g));
  ws.forEach((w,i)=>{
    const t=lay.st[i],d=Math.min(i,26),L=t.lab,a=small?null:labs[i];
    const stalk=svg('path',{class:'stalk'+(t.up?'':' below')+(w.stage==='wip'?' wipline':''),style:'--i:'+d}),foot=svg('path',{class:'foot',style:'--i:'+d});
    const rad=w.stage==='arc'?2.1:2.9,ray=w.stage==='arc'?7:11;
    const g=svg('g',{class:'pt '+w.stage,style:'--i:'+d+';--tw:'+f(hash01(w.key,3)*4)+'s'},[
      svg('circle',{class:'halo',r:w.stage==='arc'?11:17,fill:'url(#pt-halo)'}),
      svg('path',{class:'ray',d:'M'+(-ray)+',0 H'+ray+' M0,'+(-ray)+' V'+ray}),
      svg('circle',{class:'core',r:rad})]);
    const gt=svg('g',{},g),hit=svg('circle',{class:'pthit',r:small?17:19});
    let lead=null,o=null;
    if(a){
      /* the elbow: a short slant from the star to the line that is ruled under the title.
         o keeps where the name, and the end of the slant, sit from the star's head */
      const lw=size[i][0],near=L.dir>0?L.x:L.x+lw;
      o=[L.x-t.fx,L.ry-size[i][1]-t.hy,near-t.fx,L.ry-t.hy,L.dir*5,t.up?-3.5:3.5,lw,size[i][1]+size[i][2]];
      lead=svg('path',{class:'lead2',style:'--i:'+d});
      lead.style.setProperty('--len',f(Math.hypot(o[2],o[3])+2));
      gStalk.appendChild(lead);
      a.style.width=f(lw)+'px';a.style.visibility='';a.style.setProperty('--i',d);a.setAttribute('draggable','false');
      if(L.dir<0)a.classList.add('left');
    }
    gStalk.appendChild(stalk);gStalk.appendChild(foot);gStar.appendChild(gt);gHit.appendChild(hit);
    /* m is the star in the chart's own space: across the disc, up from it, toward its front */
    const star={w:w,i:i,a:a,g:g,gt:gt,stalk:stalk,foot:foot,lead:lead,hit:hit,li:null,x:t.fx,y:t.hy,ok:true,o:o,m:[t.fx-cx,(t.fy-t.hy)/ce,(t.fy-cy)/se]};
    /* the pointer only brightens a star; the chosen star is the one walked to or touched */
    const parts=[g,stalk,lead,a].filter(Boolean),hov=yes=>parts.forEach(p=>p.classList.toggle('hov',yes));
    hit.addEventListener('pointerenter',ev=>{if(ev.pointerType!=='touch')hov(true);});hit.addEventListener('pointerleave',()=>hov(false));
    hit.addEventListener('click',()=>{if(small)light(i);else travel(star);});
    if(a){
      a.addEventListener('pointerenter',()=>hov(true));a.addEventListener('pointerleave',()=>hov(false));
      a.addEventListener('focus',()=>light(i));
      a.addEventListener('click',ev=>{if(ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.button)return;ev.preventDefault();travel(star);});
      a.addEventListener('keydown',ev=>{
        if(ev.key==='ArrowRight'||ev.key==='ArrowDown'){ev.preventDefault();step(1);}
        else if(ev.key==='ArrowLeft'||ev.key==='ArrowUp'){ev.preventDefault();step(-1);}
      });
    }else{
      const row=el('a',{href:'#/star/'+w.key+'?arm='+key},[el('i',{class:w.stage}),el('span',{class:'stt'},w.title),el('span',{class:'sid'},w.id)]);
      row.addEventListener('click',()=>{arm.scrollY=window.scrollY;arm.left=w;});
      star.li=el('li',{},row);list.appendChild(star.li);
    }
    arm.stars.push(star);
  });
  /* everything is drawn from the chart as it is now turned */
  function render(){
    plane.setAttribute('d',round(0,0,Rx,72));
    rings.forEach((x,q)=>x.setAttribute('d',round(0,0,Rx*(q+1)/3,72)));
    spokes.forEach((x,q)=>{const a=q*Math.PI/4,p=pr(Rx*Math.cos(a),0,Rx*Math.sin(a));x.setAttribute('d','M'+f(2*cx-p[0])+','+f(2*cy-p[1])+' L'+f(p[0])+','+f(p[1]));});
    c.clearRect(0,0,W,H+2*ext);
    for(let i=0;i<dust.length;i++){const d=dust[i],p=pr(d[0],0,d[1]);c.fillStyle=d[3];c.fillRect(p[0]-d[2],p[1]+ext-d[2],2*d[2],2*d[2]);}
    arm.stars.forEach(st=>{
      const m=st.m,h=pr(m[0],m[1],m[2]),ft=pr(m[0],0,m[2]),dx=ft[0]-h[0],dy=ft[1]-h[1],len=Math.hypot(dx,dy)||1,cut=Math.min(4,len),o=st.o;
      st.x=h[0];st.y=h[1];
      st.stalk.setAttribute('d','M'+f(ft[0])+','+f(ft[1])+' L'+f(h[0]+dx/len*cut)+','+f(h[1]+dy/len*cut));
      st.foot.setAttribute('d',round(m[0],m[2],3.6,10));
      st.gt.setAttribute('transform','translate('+f(h[0])+','+f(h[1])+')');
      st.hit.setAttribute('cx',f(h[0]));st.hit.setAttribute('cy',f(h[1]));
      if(o){
        st.lead.setAttribute('d','M'+f(h[0]+o[4])+','+f(h[1]+o[5])+' L'+f(h[0]+o[2])+','+f(h[1]+o[3]));
        st.a.style.transform='translate('+f(h[0]+o[0])+'px,'+f(h[1]+o[1])+'px)';
      }
    });
    /* In a tilted view two names may fall on the same place. The chosen star keeps its name,
       then the arm's order decides; a name that would lie on one already written steps back
       until there is room, and shows whenever its star is pointed at. */
    const kept=[],shy=host.classList.contains('turned');
    (arm.lit==null?arm.stars:[arm.stars[arm.lit]].concat(arm.stars.filter(x=>x.i!==arm.lit))).forEach(st=>{
      const o=st.o;if(!o)return;
      const R=[st.x+o[0]-5,st.y+o[1]-4,st.x+o[0]+o[6]+5,st.y+o[1]+o[7]+4];
      const hide=shy&&st.ok&&kept.some(q=>R[0]<q[2]&&q[0]<R[2]&&R[1]<q[3]&&q[1]<R[3]);
      st.a.classList.toggle('shy',hide);st.lead.classList.toggle('shy',hide);
      if(!hide&&st.ok)kept.push(R);
    });
  }
  const turned=yes=>{host.classList.toggle('turned',yes);$('arm-reset').hidden=!yes;};
  /* a pull across the chart turns it about the upright of the screen; a pull up or down tips it forward or back */
  arm.turn=(dx,dy)=>{
    const a=dx*.008,b=dy*.008,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
    going++;
    for(let j=0;j<3;j++){
      const x=M[j],y=M[3+j],z=M[6+j],z2=ca*z-sa*x;
      M[j]=ca*x+sa*z;M[3+j]=cb*y+sb*z2;M[6+j]=cb*z2-sb*y;
    }
    turned(true);
    if(!raf)raf=requestAnimationFrame(()=>{raf=0;render();});
  };
  /* back to the view the chart was laid out for, where no name lies on another */
  arm.reset=()=>{
    const from=M.slice(),t0=performance.now(),mine=++going;
    (function go(now){
      if(mine!==going)return;                              // the chart was taken hold of again
      const u=reduce?1:Math.min(1,(now-t0)/520),e=u*u*(3-2*u);
      for(let j=0;j<9;j++)M[j]=from[j]+(rest[j]-from[j])*e;
      /* keep the three directions square to one another on the way */
      let n0=Math.hypot(M[0],M[1],M[2])||1;for(let j=0;j<3;j++)M[j]/=n0;
      const dot=M[3]*M[0]+M[4]*M[1]+M[5]*M[2];for(let j=0;j<3;j++)M[3+j]-=dot*M[j];
      n0=Math.hypot(M[3],M[4],M[5])||1;for(let j=0;j<3;j++)M[3+j]/=n0;
      M[6]=M[4]*M[2]-M[5]*M[1];M[7]=M[5]*M[0]-M[3]*M[2];M[8]=M[3]*M[1]-M[4]*M[0];
      if(u>=1){M=rest.slice();turned(false);}
      render();
      if(u<1)requestAnimationFrame(go);
    })(t0);
  };
  turned(false);
  render();
  /* once the stars have arrived they stay: coming back to the arm does not replay their entrance */
  setTimeout(()=>{if(arm&&arm.key===key)host.classList.add('still');},Math.min(n,26)*16+1100);
  /* the first chart of a visit rocks once on its centre and settles, to show that it can be taken hold of */
  if(!reduce&&!rocked){
    rocked=true;
    setTimeout(()=>{
      if(!arm||arm.key!==key||current!=='arm'||arm.touched)return;
      const t0=performance.now();let was=0;
      (function go(now){
        if(!arm||arm.key!==key||arm.touched)return;
        const u=Math.min(1,(now-t0)/1100),v=Math.sin(u*Math.PI)*52;
        arm.turn(v-was,(v-was)*.4);was=v;
        if(u<1)requestAnimationFrame(go);else arm.reset();
      })(t0);
    },Math.min(n,26)*16+1250);
  }
}
let rocked=false;
/* Taking hold of the chart. With a mouse, press and pull. Under a finger a stroke up or down
   still scrolls the page; a stroke across the chart takes hold of it at once, and so does
   resting the finger on it for a moment, after which it can be tipped forward and back too. */
(function(){
  const host=$('armfield');let drag=null,timer=0,let_go=0;
  host.addEventListener('pointerdown',ev=>{
    if(ev.button||!arm||!arm.turn)return;
    arm.touched=true;
    const touch=ev.pointerType==='touch';
    drag={id:ev.pointerId,x:ev.clientX,y:ev.clientY,on:false,held:!touch};
    clearTimeout(timer);
    if(touch)timer=setTimeout(()=>{if(drag){drag.held=true;host.classList.add('held');}},300);
  });
  host.addEventListener('pointermove',ev=>{
    if(!drag||ev.pointerId!==drag.id)return;
    const dx=ev.clientX-drag.x,dy=ev.clientY-drag.y;
    if(!drag.on){
      if(!drag.held){
        if(Math.hypot(dx,dy)<=9)return;
        clearTimeout(timer);
        if(Math.abs(dx)<1.3*Math.abs(dy)){drag=null;return;}                              // a stroke up or down: the page scrolls
        drag.held=true;                                                                  // a stroke across: the chart turns
      }
      if(Math.hypot(dx,dy)<4)return;
      drag.on=true;host.classList.add('tilting');
      try{host.setPointerCapture(ev.pointerId);}catch(e){}
    }
    drag.x=ev.clientX;drag.y=ev.clientY;arm.turn(dx,dy);
  });
  const end=()=>{clearTimeout(timer);if(drag&&drag.on)let_go=Date.now();drag=null;host.classList.remove('tilting','held');};
  host.addEventListener('pointerup',end);host.addEventListener('pointercancel',end);
  host.addEventListener('touchmove',ev=>{if(drag&&drag.held&&ev.cancelable)ev.preventDefault();},{passive:false});
  host.addEventListener('contextmenu',ev=>{if(drag&&drag.held)ev.preventDefault();});
  /* letting go after a tilt is not a choice of the star under the pointer */
  host.addEventListener('click',ev=>{if(Date.now()-let_go<350){ev.preventDefault();ev.stopPropagation();}},true);
  $('arm-reset').addEventListener('click',()=>{if(arm&&arm.reset)arm.reset();});
})();
/* How a chart is drawn at this width. Stalks on one side of the plane stand 21 apart where
   there is room and never nearer than 18: nearer, a stalk would cross the star beside it. A side
   with more stars than the plane has room for is given a wider plane, as wide as the page
   allows, and then closer stalks. When even that is not enough the names cannot be written
   beside their stars, and the chart is drawn as it is on a phone: the stars alone, the chosen
   star's name under the chart, and every work listed below. */
function chartPlan(W,up,down,plain){
  const most=Math.max(up,down),base=Math.min(W*.36,440);
  if(!plain&&W>=640){
    const widest=Math.max(base,W/2-60),need=g=>(most-1)*g/1.9;
    if(need(21)<=base)return {small:false,Rx:base,gap:21};
    if(need(21)<=widest)return {small:false,Rx:need(21),gap:21};
    if(need(18)<=widest)return {small:false,Rx:widest,gap:1.9*widest/(most-1)};
  }
  return {small:true,Rx:Math.min(W/2-12,440),gap:9};
}
/* A row of feet set out exactly. xs are the places wanted, in order; each foot is put as near
   its own as it can be while standing g from its neighbours, and the row is kept between lo
   and hi, which it fits whenever g is no more than their distance shared among the feet. */
function spread(xs,g,lo,hi){
  const n=xs.length,blocks=[],out=[];
  for(let k=0;k<n;k++){
    let b=[xs[k]-k*g,1];
    while(blocks.length&&blocks[blocks.length-1][0]/blocks[blocks.length-1][1]>b[0]/b[1]){const p=blocks.pop();b=[b[0]+p[0],b[1]+p[1]];}
    blocks.push(b);
  }
  blocks.forEach(b=>{for(let j=0;j<b[1];j++)out.push(b[0]/b[1]+out.length*g);});
  if(!n)return out;
  out[0]=Math.max(out[0],lo);for(let k=1;k<n;k++)out[k]=Math.max(out[k],out[k-1]+g);
  out[n-1]=Math.min(out[n-1],hi);for(let k=n-2;k>=0;k--)out[k]=Math.min(out[k],out[k+1]-g);
  return out;
}
/* the weighing done for the chart now being laid out, and how much of it one chart may take:
   the fullest chart on the site settles in about a fifth of this */
let chartWork=0;
const CHART_WORK=4e7;
/* Where everything goes. The feet are fixed by the spiral. Each head is then tried at every
   height its side of the plane allows, with its name to the left and to the right, and takes
   the place where the name lies over no other name, no star and not the disc, and over as few
   stalks as it can: a stalk may pass behind a name, as lines do behind the lettering of a map.
   zone is the room above and below the disc; if names still collide the caller gives more. */
function layoutChart(W,ws,size,plan,key,zone){
  const small=plan.small,gap=plan.gap,n=ws.length,cx=W/2,Rx=plan.Rx,Ry=Rx*(small?.3:.27),pad=small?16:12;
  const cy=pad+zone[0]+Ry,H=Math.round(cy+Ry+zone[1]+pad),th0=hash01(key,5)*6.283;
  const st=ws.map((w,i)=>{
    const rr=.95*Math.sqrt((i+.55)/(n+.1)),a=th0+i*GOLDEN;
    return {i:i,up:SIDE(w,i),fx:cx+Rx*rr*Math.cos(a),fy:cy+Ry*rr*Math.sin(a),hy:0,lab:null,sc:0,want:hash01(w.key,9),turn:0};
  });
  /* two stalks on the same side of the plane never stand in one line: their feet are eased apart */
  [true,false].forEach(side=>{
    const row=st.filter(s=>s.up===side).sort((a,b)=>a.fx-b.fx),was=row.map(s=>s.fx);
    for(let it=0;it<60;it++){
      let moved=false;
      for(let k=1;k<row.length;k++){const d=row[k].fx-row[k-1].fx;if(d<gap){const m=(gap-d)/2+.01;row[k-1].fx-=m;row[k].fx+=m;moved=true;}}
      if(!moved)break;
    }
    row.forEach(s=>{const half=Rx*.97*Math.sqrt(Math.max(0,1-Math.pow((s.fy-cy)/Ry,2)));s.fx=Math.max(cx-half,Math.min(cx+half,s.fx));});
    /* On a crowded side easing is not enough: feet pressed to the rim end in one line. Then the
       whole row is set out afresh, each foot as near its place on the spiral as it can be with
       its neighbours a full step away, and a foot that would stand off the disc is brought in
       along the disc's depth, not across it. */
    const xs=row.map(s=>s.fx).sort((a,b)=>a-b),near=small?4:17.5;
    let tight=false;for(let k=1;k<xs.length;k++)if(xs[k]-xs[k-1]<near)tight=true;
    if(tight){
      const lim=Rx*.95,to=spread(was,Math.min(gap,2*lim/(row.length-1)),cx-lim,cx+lim);
      row.forEach((s,k)=>{
        s.fx=to[k];
        const deep=Ry*.97*Math.sqrt(Math.max(0,1-Math.pow((s.fx-cx)/(Rx*.97),2)));
        s.fy=Math.max(cy-deep,Math.min(cy+deep,s.fy));
      });
    }
  });
  if(small){
    st.forEach(s=>{s.hy=s.up?pad+8+(s.fy-34-pad-8)*Math.pow(s.want,.8):s.fy+34+(H-pad-8-s.fy-34)*(1-Math.pow(s.want,.8));});
    return {H:H,cx:cx,cy:cy,Rx:Rx,Ry:Ry,st:st,clash:0,over:0,under:0};
  }
  const hits=(a,b)=>a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3];
  const onDisc=R=>{const px=Math.max(R[0],Math.min(R[2],cx)),py=Math.max(R[1],Math.min(R[3],cy));return Math.pow((px-cx)/(Rx+12),2)+Math.pow((py-cy)/(Ry+10),2)<1;};
  const head=(s,hy)=>[s.fx-13,hy-13,s.fx+13,hy+13],stalk=(s,hy)=>[s.fx-4,Math.min(s.fy,hy),s.fx+4,Math.max(s.fy,hy)];
  /* the elbow may be short or long: [how far out the line begins, how far it is lifted toward the plane's far side] */
  const bends=[[15,10],[26,34],[22,-16]];
  function place(s,hy,dir,b){
    const z=size[s.i],ry=hy+(s.up?-b[1]:b[1]),x=dir>0?s.fx+b[0]:s.fx-b[0]-z[0];
    return {hy:hy,dir:dir,ry:ry,x:x,rect:[x-6,ry-z[1]-5,x+z[0]+6,ry+z[2]+5]};
  }
  /* the others as they now stand: each one's name, head and stalk, three to a star */
  const others=s=>{const o3=[];for(let k=0;k<n;k++){const o=st[k];if(o===s||!o.lab)continue;o3.push(o.lab.rect,head(o,o.lab.hy),stalk(o,o.lab.hy));}return o3;};
  function score(s,c,o3,stop){
    /* what may never happen counts in thousands; a stalk behind a name counts a little.
       A place already worse than the best one found (stop) is not weighed to the end. */
    const R=c.rect,hd=head(s,c.hy),sk=stalk(s,c.hy);let sc=0;
    if(R[0]<4||R[2]>W-4||R[1]<4||R[3]>H-4)sc+=1000;
    if(onDisc(R))sc+=1000;
    for(let k=0;k<o3.length&&sc<stop;k+=3){
      const oR=o3[k],oh=o3[k+1],os=o3[k+2];
      chartWork++;
      if(hits(R,oR))sc+=1000;
      if(hits(R,oh)||hits(hd,oR))sc+=1000;
      if(hits(hd,oh))sc+=1000;
      if(hits(sk,oh)||hits(hd,os))sc+=1000;
      if(hits(R,os))sc+=12;
      if(hits(sk,oR))sc+=12;
    }
    return sc;
  }
  /* One side of the plane at a time. The first try goes from the rim inward, so the outer
     stars take the low places and the inner ones rise over them; if names still collide the
     stars are taken in other orders, and the cleanest arrangement is kept. */
  function settle(side,seed){
    const mine=st.filter(s=>s.up===side);
    mine.forEach(s=>{const k=ws[s.i].key;s.lab=null;s.sc=0;s.want=hash01(k,9+seed);s.turn=hash01(k,40+seed);});
    const order=mine.slice().sort(seed?(a,b)=>a.turn-b.turn:(a,b)=>Math.abs(b.fx-cx)-Math.abs(a.fx-cx));
    for(let pass=0;pass<5;pass++){
      order.forEach(s=>{
        if(pass&&s.sc<1000)return;
        const z=size[s.i],lo=s.up?pad+z[1]+16:s.fy+36,hi=s.up?s.fy-36:H-pad-z[2]-16,span=Math.max(0,hi-lo),steps=Math.max(1,Math.round(span/11));
        const want=s.up?hi-span*(.1+.6*s.want):lo+span*(.1+.6*s.want);
        let best=null,bs=1e9;s.lab=null;
        const o3=others(s);
        for(let q=0;q<=steps;q++){
          const hy=lo+span*q/steps;
          for(let dir=1;dir>=-1;dir-=2)for(let b=0;b<3;b++){
            const c=place(s,hy,dir,bends[b]),more=Math.abs(hy-want)*.03+(dir*(s.fx-cx)<0?1.5:0)+b*2;
            const sc=score(s,c,o3,bs-more+1e-6)+Math.abs(hy-want)*.03+(dir*(s.fx-cx)<0?1.5:0)+b*2;
            if(sc<bs){bs=sc;best=c;}
          }
        }
        s.lab=best;s.sc=bs;
      });
    }
    let clash=0;mine.forEach(s=>{if(score(s,s.lab,others(s),1e9)>=1000)clash++;});
    return clash;
  }
  const clash=[true,false].map(side=>{
    const mine=st.filter(s=>s.up===side);let keep=null,least=1e9;
    for(let seed=0;seed<6&&least;seed++){const c=settle(side,seed);if(c<least){least=c;keep=mine.map(s=>s.lab);}}
    mine.forEach((s,k)=>{s.lab=keep[k];s.hy=keep[k].hy;});
    return mine.length?least:0;
  });
  return {H:H,cx:cx,cy:cy,Rx:Rx,Ry:Ry,st:st,clash:clash[0]+clash[1],over:clash[0],under:clash[1]};
}
const lit=s=>[s.g,s.stalk,s.foot,s.lead,s.a].filter(Boolean);
/* the chosen star stays lit until another is chosen */
function light(i){
  if(arm.lit===i)return;
  if(arm.lit!=null)lit(arm.stars[arm.lit]).forEach(x=>x.classList.remove('on'));
  arm.lit=i;lit(arm.stars[i]).forEach(x=>x.classList.add('on'));pos();
}
function dark(){
  if(arm.lit==null)return;
  lit(arm.stars[arm.lit]).forEach(x=>x.classList.remove('on'));arm.lit=null;pos();
}
/* choosing a star: a reticle closes on it and blinks, as a navigator's chart marks a system, and then the chart gives way to that system */
let going=0;
function travel(star){
  if(going)return;
  arm.scrollY=window.scrollY;arm.left=star.w;
  const to='#/star/'+star.w.key+'?arm='+arm.key;
  if(reduce){location.hash=to;return;}
  const host=$('armfield'),r=host.getBoundingClientRect();
  const rt=el('div',{class:'reticle','aria-hidden':'true'});
  rt.style.setProperty('--fx',f(r.left+star.x)+'px');rt.style.setProperty('--fy',f(r.top+star.y)+'px');
  document.body.appendChild(rt);
  going=setTimeout(()=>{host.style.transformOrigin=f(star.x)+'px '+f(star.y)+'px';host.classList.add('leaving');},900);
  setTimeout(()=>{going=0;rt.remove();location.hash=to;},1180);
}
function applyFilters(){
  const st=arm.state;arm.order=[];
  arm.stars.forEach((s,i)=>{
    const w=s.w;s.ok=(!st.sub||w.series.indexOf(st.sub)>=0)&&(!st.cls||w.cls===st.cls)&&(!st.gen||w.gen===st.gen)&&(!st.stage||w.stage===st.stage);
    [s.g,s.stalk,s.foot,s.lead,s.a,s.hit,s.li].forEach(x=>{if(x)x.classList.toggle('dim',!s.ok);});
    if(s.a)s.a.setAttribute('tabindex',s.ok?'0':'-1');
    if(s.ok)arm.order.push(i);
  });
  if(arm.lit!=null&&!arm.stars[arm.lit].ok)dark();
  const n=arm.ws.length,m=arm.order.length;
  $('arm-count').textContent=m===n?plural(n,'work')+' · '+(matchMedia('(pointer:coarse)').matches?'Swipe to turn':'Drag to tilt'):'Showing '+m+' of '+plural(n,'work');
  $('walk-prev').disabled=$('walk-next').disabled=!m;
  pos();
}
/* what follows the chosen star: its place in the walk, its way into the gallery, and on a phone its name */
function pos(){
  const p=arm.lit==null?-1:arm.order.indexOf(arm.lit),w=arm.lit==null?null:arm.stars[arm.lit].w,g=$('arm-gallery');
  $('walk-pos').textContent=p<0?'':(p+1)+' of '+arm.order.length;
  if(arm.key==='CLASSIFIED'){g.textContent='See these works in the 18+ room';g.href='eighteen-plus.html';}     // the gallery does not hold them; the room does
  else{g.textContent=w?'See '+w.id+' in the gallery':'See this sector in the gallery';g.href=w?'gallery.html#/object/'+w.key:'gallery.html#/?theme='+arm.key;}
  $('arm-cap-name').textContent=w?w.title:'Choose a star';
  $('arm-cap-id').textContent=w?w.id+' · '+V.STAGE[w.stage]:'Touch a star, or step through the sector with Next.';
  const o=$('arm-cap-open');o.hidden=!w;
  if(w){o.href='#/star/'+w.key+'?arm='+arm.key;o.setAttribute('aria-label','Open '+w.title);}
}
/* walk the sector one star at a time */
function step(d){
  if(!arm.order.length)return;
  let p=arm.lit==null?(d>0?-1:arm.order.length):arm.order.indexOf(arm.lit);
  p=Math.max(0,Math.min(arm.order.length-1,p+d));
  choose(arm.stars[arm.order[p]]);
}
function choose(s){
  if(s.a)s.a.focus({preventScroll:true});
  light(s.i);
  const y=$('armfield').getBoundingClientRect().top+s.y;
  if(y<90||y>innerHeight-150)window.scrollTo({top:window.scrollY+y-innerHeight*.42,behavior:reduce?'auto':'smooth'});
}

/* ───────── ONE WORK: THE CATALOGUE ENTRY ─────────
   The entry's number, title and label line stand at the top left. Below them the work is
   charted as a planetary system and shown as a hologram, which assets/js/vault-system.js
   draws: the first reference is the star, every other reference and every stage of the
   making has an orbit of its own, and the work is the largest body, on the outermost. Below
   that, the whole entry is set out in order. */
let star=null,own=null;
function showStar(key,q){
  const w=V.byKey[key];
  if(!w){location.hash='';return;}
  show('star');
  let armKey=q.get('arm');
  if(!armKey||w.arms.indexOf(armKey)<0)armKey=(arm&&w.arms.indexOf(arm.key)>=0)?arm.key:w.arms[0];
  document.title=w.title+' · Chrysanthemum Vault';
  const same=star&&star.w===w,armName=T[armKey].name.replace(' ',' ');
  star={w:w,armKey:armKey};
  /* the way back: The Galaxy / the arm / this work */
  $('star-back').textContent=armName;$('star-back').href='#/arm/'+armKey;$('star-crumb').textContent=w.title;
  $('star-back2').textContent='← Back to the '+armName+' sector';$('star-back2').href='#/arm/'+armKey;
  views.star.classList.toggle('classified',armKey==='CLASSIFIED');
  $('star-id').textContent=w.id;$('star-title').textContent=w.title;
  $('star-sub').textContent=[w.label,w.date||(w.wip?'In progress':'Undated')].filter(Boolean).join(' · ');
  const sg=$('star-gallery');
  if(armKey==='CLASSIFIED'){sg.href='eighteen-plus.html';sg.textContent='See it in the 18+ room';}
  else{sg.href='gallery.html#/object/'+w.key;sg.textContent='See it in the gallery';}
  {const iq=$('star-inquire');if(iq){iq.href=V.inquire(w);iq.hidden=w.stage==='arc'||armKey==='CLASSIFIED'&&false;}}
  /* neighbours in this sector, in the order the sector is walked */
  const list=(arm&&arm.key===armKey&&arm.order.length)?arm.order.map(i=>arm.stars[i].w):V.inArm(armKey);
  const at=list.indexOf(w);
  setNav($('star-prev'),at>0?list[at-1]:null,armKey);setNav($('star-next'),at>=0&&at<list.length-1?list[at+1]:null,armKey);
  if(!own&&window.VaultSystem)own=VaultSystem.mount($('star-stage'));
  if(same){if(own)own.wake();return;}
  const body=$('star-body');
  body.textContent='';
  /* a line under the chart that says how to read it, fitted to what this work has */
  const nr=w.refs.length,np=w.process.length,nd=w.details.length,what=w.wip?'the work as it stands':'the finished work',fine=matchMedia('(pointer:fine)').matches;
  const carried=[nr>1?'another reference':'',np?'a stage of the making':''].filter(Boolean).join(' or ');
  $('star-key').textContent=[
    nr?'The star is the '+(nr>1?'first reference':'reference')+', the seed the work grew from.':'',
    carried?'Each orbit out from the star carries '+carried+', in order.':'',
    'The largest body, on the outermost orbit, is '+what+'.',
    nd?(nd>1?'Its moons are close views of it.':'Its moon is a close view of it.'):'',
    (nr||np||nd)?'':'No reference or in-progress pictures have been added for this work yet.',
    narrow()?'Touch a body, or step through with the arrows, to see what each one holds; Open picture shows it whole.'
      :fine?'Rest on a body to see what it holds, choose it to open the picture, and drag the chart to turn it.'
      :'Touch a body to see what it holds and touch it again to open the picture; a stroke across the chart turns it.'
  ].filter(Boolean).join(' ');
  /* the entry in full, in order; nothing is folded away */
  V.sections(w).forEach(s=>{body.appendChild(el('h2',{class:'sec'},s.title));body.appendChild(V.section(w,s.id,k=>'#/arm/'+k));});
  if(own)own.set(w,{where:(T[armKey].num?V.code(T[armKey].num)+' · ':'')+armName});
  jump(0);
}
function setNav(a,w,armKey){
  if(w){a.href='#/star/'+w.key+'?arm='+armKey;a.removeAttribute('aria-disabled');a.classList.remove('off');}
  else{a.removeAttribute('href');a.setAttribute('aria-disabled','true');a.classList.add('off');}
}

/* ───────── ROUTES ───────── */
function route(){
  const h=location.hash.replace(/^#\/?/,''),cut=h.indexOf('?'),path=(cut<0?h:h.slice(0,cut)).split('/').filter(Boolean).map(decodeURIComponent),q=new URLSearchParams(cut<0?'':h.slice(cut+1));
  const was=current,wasArm=arm,raw=location.hash;
  let anchor=null;
  if(raw.length>1&&raw.charAt(1)!=='/'){try{anchor=document.getElementById(decodeURIComponent(raw.slice(1)));}catch(e){}}
  /* The sector behind the door, or one of its works, reached by its address (a link, the back
     button, a page loaded afresh). If the door has been passed in this visit its works are
     fetched and shown; if not, the door is asked at first, and turning back leads to the galaxy. */
  const behind=(path[0]==='arm'&&path[1]==='CLASSIFIED')||(path[0]==='star'&&path[1]&&!V.byKey[path[1]]&&q.get('arm')==='CLASSIFIED');
  if(behind&&!V.inArm('CLASSIFIED').length&&(window.VAULT_CLASSIFIED||0)){
    if(!current)showHome();
    /* turning back at the door: to wherever the visitor was on this page (a constellation, the map, a plan), or to the galaxy if the door was the first thing reached */
    const home=()=>{if(was)history.back();else if(location.hash.replace(/^#\/?/,''))location.hash='#/';else route();};
    if(doorPassed())loadClassified(ok=>{if(ok)route();else home();});
    else if(window.VaultConsole)VaultConsole.gate({red:true,door:true,ready:loadClassified,through:route,back:home,
      lines:['Sector 12,000','Classified',plural(window.VAULT_CLASSIFIED,'work')+' \u00b7 Adults only']});
    else location.href='eighteen-plus.html';
    return;
  }
  if(path[0]==='arm'&&path[1])showArm(path[1],q);
  else if(path[0]==='star'&&path[1])showStar(path[1],q);
  else if(path[0]==='constellations')showHome('c',path[1],q.get('x'));
  else if(path[0]==='map')showHome('m',path[1]);
  else showHome('g');
  if(was&&was!==current){
    /* back from a work to the sector it came from: the same place, and the same star lit */
    if(current==='arm'&&was==='star'&&arm===wasArm&&arm.left){
      const fld=$('armfield');
      jump(arm.scrollY);
      if(fld.classList.contains('leaving')){void fld.offsetWidth;fld.classList.remove('leaving');}   // the field draws back out of the star it was entered by
      const s=arm.stars.filter(x=>x.w===arm.left)[0];if(s&&s.ok){if(s.a)s.a.focus({preventScroll:true});light(s.i);}
      return;
    }
    if(anchor&&current==='home'){try{anchor.scrollIntoView({behavior:'instant'});}catch(e){anchor.scrollIntoView();}return;}   // a place lower on the home page was asked for
    jump(0);
    const h1=views[current].querySelector('h1');
    if(h1&&!views[current].contains(document.activeElement))h1.focus({preventScroll:true});
  }
}
$('walk-prev').addEventListener('click',()=>step(-1));
$('walk-next').addEventListener('click',()=>step(1));
let rz=0;
addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{
  if(current!=='arm'||!arm)return;
  if(views.arm.classList.contains('planning')){armView(new URLSearchParams(location.hash.split('?')[1]||''));return;}   // the plan is drawn again at its new size; the chart waits until it is shown
  if(arm.width!==$('armfield').clientWidth){buildField();applyFilters();}
},220);});
buildHome();
/* for the home page's own links: leave a sector or a work and stand on the galaxy's first page */
window.VaultGalaxy={home:function(){if(current&&current!=='home'){history.pushState(null,'','#/');route();}}};
addEventListener('hashchange',route);
route();
})();
