/* Chrysanthemum Vault: the gallery.
   The traditional way in: the works on plain walls, with a search, a few filters, and a page
   for each work that sets out everything the galaxy's petals hold. */
(function(){
'use strict';
const V=window.Vault,el=V.el,plural=V.plural,T=V.T;
const $=id=>document.getElementById(id);
const views={list:$('g-list'),object:$('g-object')};
const DEF={q:'',theme:'',kind:'',image:'',stage:'',sort:'arranged'};
const F=Object.assign({},DEF);
let results=V.works.slice().sort(V.order),current=null,listScroll=0;

const SORTS={
  arranged:V.order,
  'new':(a,b)=>(b.year||-1)-(a.year||-1)||a.n-b.n,
  old:(a,b)=>(a.year||9999)-(b.year||9999)||a.n-b.n,
  title:(a,b)=>a.title.localeCompare(b.title),
  number:(a,b)=>a.key.localeCompare(b.key)
};
function fill(id,first,opts){const s=$(id);s.appendChild(el('option',{value:''},first));opts.forEach(o=>s.appendChild(el('option',{value:o[0]},o[1])));}
const present=fn=>Array.from(new Set(V.works.map(fn).filter(Boolean)));
fill('f-theme','All sectors',V.themes.map(t=>[t.key,V.code(t.num)+' '+t.name.replace('\u00a0',' ')+' ('+V.inArm(t.key).length+')']));
fill('f-kind','All kinds',present(w=>w.cls).map(c=>[c,V.CLS[c]||c]));
fill('f-image','All images',present(w=>w.gen).map(g=>[g,V.GEN[g]||g]));
fill('f-stage','All stages',['fin','wip','arc'].map(s=>[s,V.STAGE[s]]));
[['arranged','Showcase first'],['new','Newest first'],['old','Oldest first'],['title','Title, A to Z'],['number','Catalogue number']]
  .forEach(o=>$('f-sort').appendChild(el('option',{value:o[0]},o[1])));

const CTL={q:'f-q',theme:'f-theme',kind:'f-kind',image:'f-image',stage:'f-stage',sort:'f-sort'};
function listHash(){
  const p=new URLSearchParams();
  for(const k in DEF)if(F[k]!==DEF[k])p.set(k,F[k]);
  const s=p.toString();return '#/'+(s?'?'+s:'');
}
function text(w){
  return [w.title,w.id,w.label,w.alt,w.date,V.CLS[w.cls],V.GEN[w.gen],V.STAGE[w.stage]].concat(w.subs.map(V.subName),V.themeNames(w)).join(' ').toLowerCase();
}
function search(){
  const terms=F.q.toLowerCase().split(/\s+/).filter(Boolean);
  results=V.works.filter(w=>{
    if(w.stage==='arc'&&!F.theme&&!F.stage&&!terms.length)return false;   // the archive is not hung with the rest unless it is asked for
    if(F.theme&&w.arms.indexOf(F.theme)<0)return false;
    if(F.kind&&w.cls!==F.kind)return false;
    if(F.image&&w.gen!==F.image)return false;
    if(F.stage&&w.stage!==F.stage)return false;
    if(terms.length){const t=text(w);for(let i=0;i<terms.length;i++)if(t.indexOf(terms[i])<0)return false;}
    return true;
  }).sort(SORTS[F.sort]||V.order);
}
function drawList(){
  search();
  const n=V.works.length,m=results.length,any=Object.keys(DEF).some(k=>k!=='sort'&&F[k]!==DEF[k]);
  $('g-count').textContent=any?'Showing '+m+' of '+plural(n,'work'):plural(m,'work')+(n>m?', and '+(n-m)+' more under Sector: Archive':'');
  $('g-clear').hidden=!any;
  const grid=$('g-grid');grid.textContent='';
  $('g-empty').hidden=!!m;
  results.forEach(w=>{
    grid.appendChild(el('li',{},el('a',{class:'card',href:'#/object/'+w.key},[
      el('span',{class:'tile'},el('img',{src:w.thumb,alt:w.alt,loading:'lazy',width:w.w,height:w.h})),
      el('span',{class:'ct'},w.title),
      el('span',{class:'cm'},V.dateShort(w)+' · '+w.label.split(' · ')[0]),
      el('span',{class:'ci'},w.id)])));
  });
}
function showList(q){
  for(const k in DEF){F[k]=q.has(k)?q.get(k):DEF[k];$(CTL[k]).value=F[k];if($(CTL[k]).value!==F[k]){F[k]=DEF[k];$(CTL[k]).value=F[k];}}
  views.list.hidden=false;views.object.hidden=true;
  document.title='The Gallery · Chrysanthemum Vault';
  drawList();
}
Object.keys(CTL).forEach(k=>{
  $(CTL[k]).addEventListener(k==='q'?'input':'change',()=>{F[k]=$(CTL[k]).value;history.replaceState(null,'',listHash());drawList();});
});
$('g-clear').addEventListener('click',()=>{for(const k in DEF)if(k!=='sort'){F[k]=DEF[k];$(CTL[k]).value=F[k];}history.replaceState(null,'',listHash());drawList();$('f-q').focus();});

/* one work: the image, its label, and each part that has something in it */
function showObject(key){
  const w=V.byKey[key];
  if(!w){location.hash='#/';return;}
  views.list.hidden=true;views.object.hidden=false;
  document.title=w.title+' · Chrysanthemum Vault';
  $('o-back').href=listHash();
  const host=$('o-body');host.textContent='';
  const themeHref=k=>'#/?theme='+k;
  const side=el('div',{class:'side'},[
    el('p',{class:'w-id'},w.id),
    el('h1',{class:'w-title',tabindex:'-1'},w.title),
    el('p',{class:'w-sub'},[w.date||(w.wip?'In progress':'Undated'),V.CLS[w.cls]].filter(Boolean).join(' · ')),
    V.tomb(w,true),
    el('p',{class:'row',style:'margin-top:26px'},[w.stage==='arc'?null:el('a',{class:'btn',href:V.inquire(w)},'Inquire about this work'),el('a',{class:'btn',href:'index.html#/star/'+w.key},'See it in the galaxy')])
  ]);
  host.appendChild(el('div',{class:'object'},[el('div',{},V.plate(w)),side]));
  V.sections(w).forEach(s=>{
    if(s.id==='work'||s.id==='label')return;
    host.appendChild(el('h2',{class:'sec'},s.title));
    host.appendChild(V.section(w,s.id,themeHref));
  });
  if(results.indexOf(w)<0){search();if(results.indexOf(w)<0)results=V.works.slice().sort(V.order);}
  const at=results.indexOf(w),prev=results[at-1],next=results[at+1];
  const nav=(x,label)=>x?el('a',{class:'btn',href:'#/object/'+x.key},label):el('span',{class:'btn off'},label);
  host.appendChild(el('div',{class:'pager'},[nav(prev,'← Previous work'),nav(next,'Next work →'),el('a',{class:'btn',href:listHash()},'Back to the collection')]));
  V.jump(0);
  side.querySelector('h1').focus({preventScroll:true});
}
function route(){
  const h=location.hash.replace(/^#\/?/,''),cut=h.indexOf('?'),path=(cut<0?h:h.slice(0,cut)).split('/').filter(Boolean).map(decodeURIComponent),q=new URLSearchParams(cut<0?'':h.slice(cut+1));
  const was=current;
  if(path[0]==='object'&&path[1]){if(was==='list')listScroll=window.scrollY;current='object';showObject(path[1]);}
  else{current='list';showList(q);if(was==='object')V.jump(listScroll);}
}
addEventListener('hashchange',route);
route();
})();
