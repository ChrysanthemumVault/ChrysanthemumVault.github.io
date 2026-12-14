/* Chrysanthemum Vault: what the galaxy and the gallery share.
   The catalogue's names in plain words, the list of works, and the pieces of a work's page
   (the image, the making, the references, the label, the themes), so both ways in show the
   same information. */
(function(root){
'use strict';

/* theme code, its number in the 1000 series, its name, and a line that says what the arm holds */
const THEME_LIST=[
  ['WEST',1000,'Western','Cowboys, horses and the open country of the West.'],
  ['PROP',2000,'Propaganda','The language of posters and advertising, turned to other ends.'],
  ['MYTH',3000,'Myth &\u00a0Religion','Gods, saints, temples and sacred signs from many traditions.'],
  ['HIST',4000,'History','People and things out of the past, the court of Alexander among them.'],
  ['FAN',5000,'Fantasy','Invented worlds: their cities, creatures, maps and towers.'],
  ['SCI',6000,'Science Fiction','Robots, space stations and cities of the future.'],
  ['POP',7000,'Pop Culture','Characters from cartoons, comics, games and advertisements, in settings of their own.'],
  ['LIT',8000,'Literature','Works that begin in a book.'],
  ['LIFE',9000,'Contemporary Life','Life as it is lived now: work, sport and the home.'],
  ['NAT',10000,'Nature','Trees, landscapes, flowers and animals.'],
  ['SYM',11000,'Symbol &\u00a0Allegory','Signs that stand for something else: keys, stars, tarot and vanitas.'],
  ['OTHER',0,'Other','Portraits and pieces that belong to no single theme.']];
const SUB={'PROP.SOV':'Soviet','PROP.US':'American','MYTH.CLAS':'Classical','MYTH.EGY':'Egyptian','MYTH.SACRED':'Saints, devils and rites',
  'HIST.ANT':'Antiquity','POP.TOON':'Cartoons and strips','POP.COMIC':'Superhero comics','POP.GAME':'Games','POP.FILM':'Film and television',
  'POP.AD':'Advertising characters','LIFE.WORK':'Work','LIFE.SPORT':'Sport','LIFE.MIL':'Military','LIFE.HOME':'Home',
  'NAT.FLORA':'Flora','NAT.FAUNA':'Fauna','SYM.VAN':'Vanitas','SYM.TAROT':'Tarot'};
const CLS={PTG:'Painting',WOP:'Work on paper',BOX:'Box',CUR:'Curiosity',ORN:'Ornament',DIO:'Diorama',SCU:'Sculpture',JWL:'Jewelry',MSS:'Manuscript'};
const GEN={FIG:'Figure',POR:'Portrait',LAN:'Landscape',STL:'Still life',ANI:'Animal',ABS:'Abstraction',DES:'Design'};
const STAGE={fin:'Finished',wip:'In progress',arc:'Archive'};
const T={};THEME_LIST.forEach(t=>{T[t[0]]={key:t[0],num:t[1],name:t[2],about:t[3]};});
/* Classified, 12,000: the sector behind the door. It is not in the list above, because its works
   are not in the data this page begins with; they are added only after a visitor has said they are an adult. */
T.CLASSIFIED={key:'CLASSIFIED',num:12000,name:'Classified',about:'Adults only. Paintings and drawings of the male nude, many showing arousal; most are still in progress.',classified:true};
/* a theme's number as it is written: 7000, 10,000 */
const code=n=>n>=10000?n.toLocaleString('en-US'):String(n);

function ready(w,i){
  w.n=i;
  if(!w.arms||!w.arms.length)w.arms=['OTHER'];
  w.gen=w.genre?w.genre.split('.')[0]:'';
  w.stage=w.archive?'arc':(w.wip?'wip':'fin');
  w.process=w.process||[];w.refs=w.refs||[];w.details=w.details||[];
  return w;
}
const works=(root.VAULT_WORKS||[]).map(ready);
const byKey={};works.forEach(w=>{byKey[w.key]=w;});
/* more works joining the list after the page has begun: the ones from behind the door */
function add(list){(list||[]).forEach(w=>{if(byKey[w.key])return;ready(w,works.length);works.push(w);byKey[w.key]=w;});}

/* inside an arm: finished first, then in progress, then the archive; newest first within each */
const rank={fin:0,wip:1,arc:2};
const order=(a,b)=>rank[a.stage]-rank[b.stage]||(b.year||0)-(a.year||0)||a.n-b.n;
const inArm=k=>works.filter(w=>w.arms.includes(k)).sort(order);
const themes=THEME_LIST.map(t=>T[t[0]]).filter(t=>works.some(w=>w.arms.includes(t.key)));

function el(tag,attrs,kids){
  const e=document.createElement(tag);
  for(const k in attrs||{}){if(attrs[k]!=null&&attrs[k]!==false)e.setAttribute(k,attrs[k]===true?'':attrs[k]);}
  if(kids!=null)(Array.isArray(kids)?kids:[kids]).forEach(c=>{if(c!=null)e.appendChild(typeof c==='object'?c:document.createTextNode(String(c)));});
  return e;
}
/* A change of page lands at once. The stylesheet asks for gliding scrolls, which suit a walk
   down an arm but not the moment one view replaces another. */
function jump(y){
  try{root.scrollTo({top:y,left:0,behavior:'instant'});}
  catch(e){const d=document.documentElement,was=d.style.scrollBehavior;d.style.scrollBehavior='auto';void getComputedStyle(d).scrollBehavior;root.scrollTo(0,y);d.style.scrollBehavior=was;}
}
function svg(tag,attrs,kids){
  const e=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const k in attrs||{}){if(attrs[k]!=null)e.setAttribute(k,attrs[k]);}
  if(kids!=null)(Array.isArray(kids)?kids:[kids]).forEach(c=>{if(c!=null)e.appendChild(typeof c==='object'?c:document.createTextNode(String(c)));});
  return e;
}
const plural=(n,s)=>n+' '+s+(n===1?'':'s');
const dateShort=w=>w.year?String(w.year):(w.wip?'In progress':'Undated');
const themeNames=w=>w.arms.map(a=>T[a].name);
function subName(s){const top=s.split('.')[0];return SUB[s]?T[top].name+': '+SUB[s]:(T[s]?T[s].name:s);}

/* the parts of a work that have something in them: a petal, or a section, for each */
function sections(w){
  const out=[{id:'work',name:w.wip?'As it stands':'The work',title:w.wip?'As it stands':'The finished work'}];
  if(w.process.length)out.push({id:'making',name:'The making',title:'The making: work in progress'});
  if(w.details.length)out.push({id:'details',name:'Close views',title:'Close views of the finished piece'});
  if(w.refs.length)out.push({id:'refs',name:'References',title:'References and inspiration'});
  out.push({id:'label',name:'The label',title:'The label'});
  out.push({id:'worlds',name:'Its worlds',title:'Where it belongs'});
  return out;
}

/* close inspection: the image alone on black; click it to see it at full size. A caption, if
   one is given, says which picture this is. The dialog is handed back so a page can tell when it closes. */
let zdlg=null;
function zoom(src,alt,cap){
  if(!zdlg){
    const img=el('img',{alt:''}),sc=el('div',{class:'zscroll'},img),name=el('p',{class:'zcap'});
    const full=el('button',{type:'button',class:'btn'},'Full size'),close=el('button',{type:'button',class:'btn'},'Close');
    zdlg=el('dialog',{class:'zoom','aria-label':'Close view of the work'},[name,el('div',{class:'zbar'},[full,close]),sc]);
    document.body.appendChild(zdlg);
    const toggle=()=>{sc.classList.toggle('full');full.textContent=sc.classList.contains('full')?'Fit to screen':'Full size';};
    img.addEventListener('click',toggle);full.addEventListener('click',toggle);
    close.addEventListener('click',()=>zdlg.close());
    zdlg.addEventListener('close',()=>{sc.classList.remove('full');full.textContent='Full size';});
    zdlg._img=img;zdlg._cap=name;
  }
  zdlg._img.src=src;zdlg._img.alt=alt||'';
  zdlg._cap.textContent=cap||'';zdlg._cap.hidden=!cap;
  zdlg.showModal();
  return zdlg;
}

function plate(w){
  /* the frame takes the picture's size before the picture has loaded, so nothing below it jumps */
  const b=el('button',{type:'button','aria-label':'Look closer at '+w.title,style:'--w:'+(w.fw||w.w)+';--h:'+(w.fh||w.h)},el('img',{src:w.full,alt:w.alt}));
  b.addEventListener('click',()=>zoom(w.full,w.alt));
  const f=el('figure',{class:'plate'},b);
  const wrap=el('div',{},f);
  wrap.appendChild(el('p',{class:'plate-note'},w.wip?'Photographed in progress. Select the image to look closer.':'Select the image to look closer.'));
  return wrap;
}
function thumbs(list){
  return el('ul',{class:'thumbs'},list.map(p=>{
    const b=el('button',{type:'button','aria-label':'Look closer'},el('img',{src:p.thumb||p.src,alt:p.alt||'',loading:'lazy'}));
    b.addEventListener('click',()=>zoom(p.src,p.alt));
    return el('li',{},el('figure',{},[b,p.cap?el('figcaption',{},p.cap):null]));
  }));
}
function tomb(w,noTitle){
  const rows=[['Title',noTitle?'':w.title],['Artist','Karl S. Crismond'],['Date',w.date||(w.wip?'In progress':'Undated')],
    ['Materials and size',w.label],['Kind',[CLS[w.cls],GEN[w.gen]].filter(Boolean).join(' · ')],
    ['Status',w.status],['Catalogue number',w.id],['What it shows',w.alt]];
  const dl=el('dl',{class:'tomb'});
  rows.forEach(r=>{if(r[1]){dl.appendChild(el('dt',{},r[0]));dl.appendChild(el('dd',{},r[1]));}});
  return dl;
}
/* themeHref(key) says where a theme leads on the page that is showing the work */
function filed(w,themeHref){
  const ul=el('ul',{class:'filed'});
  const seen={};
  w.subs.concat(w.arms).forEach(s=>{
    const top=s.split('.')[0];if(seen[s]||(!SUB[s]&&seen['_'+top]))return;seen[s]=1;
    if(SUB[s])seen['_'+top]=1;
    if(!SUB[s]&&w.subs.some(x=>x!==s&&x.split('.')[0]===top&&SUB[x]))return;   // the narrower name already says it
    ul.appendChild(el('li',{},[el('span',{class:'k'},'Theme'),el('a',{href:themeHref(top)},subName(s))]));
  });
  if(CLS[w.cls])ul.appendChild(el('li',{},[el('span',{class:'k'},'Kind'),CLS[w.cls]]));
  if(GEN[w.gen])ul.appendChild(el('li',{},[el('span',{class:'k'},'Image'),GEN[w.gen]]));
  ul.appendChild(el('li',{},[el('span',{class:'k'},'Stage'),STAGE[w.stage]]));
  return ul;
}
function section(w,id,themeHref){
  if(id==='work')return plate(w);
  if(id==='making')return el('div',{},[el('p',{class:'hint'},'How the piece came about, from the first marks to where it stands.'),thumbs(w.process)]);
  if(id==='details')return el('div',{},[el('p',{class:'hint'},'Parts of the piece seen close.'),thumbs(w.details)]);
  if(id==='refs')return el('div',{},[el('p',{class:'hint'},'Images the artist worked from or was moved by. They are sources and are not his work.'),thumbs(w.refs)]);
  if(id==='label')return el('div',{},[tomb(w),el('p',{class:'row',style:'margin-top:26px'},el('a',{class:'btn',href:'index.html#contact'},'Inquire about this work'))]);
  if(id==='worlds')return filed(w,themeHref);
  return el('div');
}

root.Vault={works,byKey,themes,T,add,code,SUB,CLS,GEN,STAGE,inArm,order,el,svg,jump,plural,dateShort,themeNames,subName,sections,section,zoom,plate,thumbs,tomb,filed};
})(window);
