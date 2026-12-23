/* Chrysanthemum Vault: the series, drawn as constellations.

   A work stands in one sector. It may also belong to a series, or to several: Smoking, The
   Dads, Trees. A series is a line that finds its works wherever they stand, so it can run
   through one sector or across many without moving anything, and two series that share works
   simply cross.

   This file draws the series three ways.

   The Constellation view, on the galaxy's first page. The flower folds back into its seed
   head and opens again flat: a circle for each of the twelve sectors and a star for every
   work. Choosing a series gathers its stars into a figure, one group for each sector it
   touches, joined by lines; a dashed line is one that crosses from sector to sector. With one
   series held, a second shows the works that carry both names.

   The Map, on the same page: the twelve sectors seen from above as the wedges of one disc,
   each ruled into cells. A work stands in the cell of the first series it carries, and a
   series is drawn as a line through every cell and sector it reaches.

   The Plan of one sector: that sector's wedge alone, large, with its cells named.

   Each star says two things about its work: how large it is, by the size of the mark, and how
   far along it is, by how much of the mark is filled. The works behind the door are red
   diamonds without names: of them this page knows only which series each belongs to.

   Use:  VaultSeries.chart({...})   the Constellation view and the Map; see chart() below.
         VaultSeries.plan({...})    one sector's plan; see plan() below.
         VaultSeries.key()          the key to the marks, as an element.
         VaultSeries.names()        the names of the series, largest first.
   Needs assets/js/vault.js. */
(function(root){
'use strict';
const V=root.Vault,el=V.el,svg=V.svg,T=V.T;
const GA=2.39996323,DEG=Math.PI/180,TAU=Math.PI*2;
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const f1=v=>v.toFixed(1);
const sum=xs=>xs.reduce((a,b)=>a+b,0);
const gcd=(a,b)=>b?gcd(b,a%b):a;
const ORDER=['FLORA','TERRA','ARCH','POP','FORM','PROP','PORT','DECO','JEWEL','CURIO','ARCHIVE','CLASSIFIED'];
const sname=k=>T[k].name.replace(/\u00a0/g,' '),snum=k=>V.code(T[k].num),sboth=k=>snum(k)+' '+sname(k);
const LV=['no longer with the artist','in progress','finishing','needs varnish','done'],SZ=['','small','medium','large','extra large'];
const RS=[0,5,7,9.5,12.5];                      // a mark's radius for each step of size
const INK='#e8c97a',PALE='#fff3cf',IVORY='#f0e8d2',DIM='#a8966a',RED='#ef8f78',NIGHT='#0a0c0f';

/* ───────── WHAT THERE IS TO DRAW ─────────
   Every work is a star. The works behind the door are stars too: nameless marks until a
   visitor has passed the door, and the works themselves after. A work's first series is where
   it stands in its sector; a series keeps a cell in a sector once two works there stand in it.
   A work whose first series has no cell stands in the next of its series that has one, and
   otherwise in the sector's open field. */
let M=null,Mcount=-1;
function model(){
  if(M&&Mcount===V.works.length)return M;
  const byKey=(a,b)=>a.key<b.key?-1:a.key>b.key?1:0;
  const open=V.works.filter(w=>w.arms.indexOf('CLASSIFIED')<0).sort(byKey),behind=V.works.filter(w=>w.arms.indexOf('CLASSIFIED')>=0).sort(byKey);
  const lvOf=w=>w.lv!=null?w.lv:w.archive?0:/needs varnish/i.test(w.status)?3:/finishing/i.test(w.status)?2:w.wip?1:4;
  const stars=open.concat(behind).map(w=>({key:w.key,id:w.id,title:w.title,home:ORDER.indexOf(w.arms[0])>=0?w.arms[0]:'ARCHIVE',lv:lvOf(w),sz:w.sz||2,ser:w.series||[],door:w.arms[0]==='CLASSIFIED',anon:false,w:w}));
  if(!behind.length)(root.VAULT_CLASSIFIED_STARS||[]).forEach((a,n)=>stars.push({key:'CLASSIFIED-'+(n<9?'0':'')+(n+1),id:'',title:'',home:'CLASSIFIED',lv:a.l||1,sz:a.z||2,ser:a.s||[],door:true,anon:true,w:null}));
  /* at rest the stars lie on the flower's own spiral, strewn so that no sector keeps to one part of it */
  const N=stars.length;let step=Math.max(1,Math.round(N*.18));while(N>1&&gcd(step,N)>1)step++;
  stars.forEach((s,i)=>{s.i=i;const j=(i*step)%N,rho=330*Math.sqrt((j+.5)/N);s.th=j*GA;s.rx=500+rho*Math.cos(s.th);s.ry=500+rho*Math.sin(s.th);s.R=RS[s.sz]||7;});
  const names=[];stars.forEach(s=>s.ser.forEach(n=>{if(names.indexOf(n)<0)names.push(n);}));
  const series=names.map(n=>{const mem=stars.filter(s=>s.ser.indexOf(n)>=0);
    return {name:n,mem:mem,n:mem.length,door:mem.filter(s=>s.door).length,homes:ORDER.filter(h=>mem.some(s=>s.home===h))};})
    .sort((a,b)=>b.n-a.n||a.name.localeCompare(b.name));
  const by={};series.forEach(s=>{by[s.name]=s;});
  const sector={};
  ORDER.forEach(h=>{
    const mem=stars.filter(s=>s.home===h),first={};
    mem.forEach(s=>{if(s.ser[0])first[s.ser[0]]=(first[s.ser[0]]||0)+1;});
    mem.forEach(s=>{s.cell=null;for(let k=0;k<s.ser.length;k++)if(first[s.ser[k]]>=2){s.cell=s.ser[k];break;}});
    const cells=series.filter(o=>first[o.name]>=2).map(o=>({name:o.name,mem:mem.filter(s=>s.cell===o.name)})).sort((a,b)=>b.mem.length-a.mem.length);
    sector[h]={key:h,mem:mem,cells:cells,field:mem.filter(s=>!s.cell)};
  });
  Mcount=V.works.length;
  return M={stars:stars,series:series,by:by,sector:sector};
}
const has=(s,name)=>s.ser.indexOf(name)>=0;
const shared=(a,b)=>a.mem.filter(s=>has(s,b.name)).length;

/* ───────── A STAR'S MARK ─────────
   A ring for a work in progress, a point in it once it is being finished, most of it filled
   when it needs only varnish, and a full bright disc with four fine rays when it is done. A
   work no longer with the artist is a small dim point. Behind the door, a red diamond. */
function markOf(s){
  const R=s.R,lv=s.lv,ink=s.door?RED:lv===0?DIM:lv===4?PALE:INK;
  const g=svg('g',{class:'smk'+(s.door?' door':'')});
  g.appendChild(svg('circle',{class:'hit',r:16}));
  g.appendChild(svg('circle',{class:'xr',r:f1(R+7)}));
  if(s.door)g.appendChild(svg('path',{d:'M0 '+f1(-R-1)+'L'+f1(R+1)+' 0L0 '+f1(R+1)+'L'+f1(-R-1)+' 0Z',fill:NIGHT,stroke:ink,'stroke-width':1.7}));
  else{
    if(lv===4)g.appendChild(svg('path',{d:'M'+f1(-R-8)+' 0H'+f1(R+8)+'M0 '+f1(-R-8)+'V'+f1(R+8),fill:'none',stroke:PALE,'stroke-width':1,'stroke-opacity':.85}));
    if(lv!==0)g.appendChild(svg('circle',{r:f1(R),fill:lv===4?PALE:NIGHT,stroke:ink,'stroke-width':1.7}));
  }
  const core=s.door?(lv>=2?R*.3:0):lv===0?R*.5:lv===2?R*.38:lv===3?R*.68:0;
  if(core)g.appendChild(svg('circle',{r:f1(core),fill:ink}));
  return g;
}
/* what a star says when it is pointed at: two lines */
function tipOf(s,Mo){
  if(s.anon)return ['Behind the door','Adults only · '+sboth('CLASSIFIED')];
  return [s.title,[s.id,LV[s.lv],SZ[s.sz],sboth(s.home)].filter(Boolean).join(' · ')];
}
/* the key to the marks */
function key(){
  const mk=(w,inner)=>{const s=svg('svg',{width:w,height:26,viewBox:(-w/2)+' -13 '+w+' 26','aria-hidden':'true'});inner.forEach(x=>s.appendChild(x));return s;};
  const item=(pic,text)=>el('span',{},[pic,text]);
  const ring=(r,extra)=>[svg('circle',{r:r,fill:'none',stroke:INK,'stroke-width':1.7})].concat(extra||[]);
  const group=(title,items)=>el('div',{class:'skg'},[el('p',{class:'skt'},title),el('div',{class:'ski'},items)]);
  return el('div',{class:'skey'},[
    group('How far along',[
      item(mk(26,ring(7)),'In progress'),
      item(mk(26,ring(7,[svg('circle',{r:2.7,fill:INK})])),'Finishing'),
      item(mk(26,ring(7,[svg('circle',{r:4.8,fill:INK})])),'Needs varnish'),
      item(mk(26,[svg('path',{d:'M-12 0H12M0 -12V12',stroke:PALE,'stroke-width':1}),svg('circle',{r:7,fill:PALE})]),'Done'),
      item(mk(26,[svg('circle',{r:3.4,fill:DIM})]),'Archive'),
      item(mk(26,[svg('path',{d:'M0 -8L8 0L0 8L-8 0Z',fill:'none',stroke:RED,'stroke-width':1.7})]),'Behind the door')]),
    group('Size of the work',[
      item(mk(28,ring(4.2)),'Small'),item(mk(28,ring(6.2)),'Medium'),item(mk(28,ring(8.6)),'Large'),item(mk(28,ring(11.6)),'Extra large')]),
    group('The lines',[
      item(mk(44,[svg('path',{d:'M-20 0H20',stroke:INK,'stroke-width':1.6})]),'Within one sector or cell'),
      item(mk(44,[svg('path',{d:'M-20 0H20',stroke:IVORY,'stroke-width':1.6,'stroke-dasharray':'2 6','stroke-linecap':'round'})]),'Crossing to another')])]);
}
/* a few fixed motes of dust behind a chart */
function dust(n,seed,w,h){
  let s=seed;const r=()=>{s=(s*16807)%2147483647;return (s-1)/2147483646;};
  const g=svg('g',{class:'sdust','aria-hidden':'true'});
  for(let i=0;i<n;i++)g.appendChild(svg('circle',{cx:f1(12+r()*(w-24)),cy:f1(12+r()*(h-24)),r:(.5+r()*.9).toFixed(2),'fill-opacity':(.12+r()*.34).toFixed(2)}));
  return g;
}
/* the shortest set of lines that joins a group of places, grown from those already joined */
function span(nodes,at,tree){
  const inT=tree&&tree.length?tree.slice():[nodes[0]],rest=nodes.filter(n=>inT.indexOf(n)<0),out=[];
  while(rest.length&&inT.length){
    let best=null;
    inT.forEach(a=>{const A=at(a);rest.forEach(b=>{const B=at(b),d=Math.hypot(A.x-B.x,A.y-B.y);if(!best||d<best.d)best={a:a,b:b,d:d};});});
    out.push([best.a,best.b]);inT.push(best.b);rest.splice(rest.indexOf(best.b),1);
  }
  return out;
}

/* ───────── A SERIES AS A FIGURE ─────────
   One circle for each sector the series touches, set round the middle of the chart; the
   series' stars in that sector lie inside it on the flower's spiral and are joined by the
   shortest lines that reach them all. The groups are then joined to one another, each by a
   single dashed line between the two stars that stand nearest. Places are in a square of 1000. */
function figure(sr,small){
  const groups=sr.homes.map(h=>({h:h,mem:sr.mem.filter(s=>s.home===h)}));
  const g=groups.length,D=g===1?0:g<=5?204:Math.min(262,204+(g-5)*14),a0=g===2?180:g===4?-135:-90,k=1.25;
  groups.forEach((G,n)=>{
    const a=(a0+n*360/g)*DEG;G.a=a;G.cx=500+D*Math.cos(a);G.cy=500+D*Math.sin(a);
    G.r=g===1?Math.min(290,100+40*Math.sqrt(G.mem.length)):52+31*Math.sqrt(G.mem.length);
  });
  if(g>1){
    let sc=1;
    groups.forEach((A,i)=>{groups.forEach((B,j)=>{if(j>i)sc=Math.min(sc,(Math.hypot(A.cx-B.cx,A.cy-B.cy)-16)/(A.r+B.r));});sc=Math.min(sc,150/A.r);});
    groups.forEach(G=>{G.r*=sc;});
  }
  const pos={},at=s=>pos[s.i],lines=[];
  const seg=(a,b,cross)=>{
    const A=pos[a.i],B=pos[b.i],d=Math.hypot(B.x-A.x,B.y-A.y)||1,ta=(a.R*k+5)/d,tb=(b.R*k+5)/d;
    if(ta+tb>=1)return;
    lines.push({d:'M'+f1(A.x+(B.x-A.x)*ta)+' '+f1(A.y+(B.y-A.y)*ta)+'L'+f1(B.x-(B.x-A.x)*tb)+' '+f1(B.y-(B.y-A.y)*tb),cross:cross});
  };
  groups.forEach(G=>{
    const n=G.mem.length,rho=G.r*.72,th0=G.h.charCodeAt(0)*.7;
    G.mem.forEach((s,q)=>{const d=n===1?0:rho*Math.sqrt((q+.5)/n),th=th0+q*GA;pos[s.i]={x:G.cx+d*Math.cos(th),y:G.cy+d*Math.sin(th)};});
    /* in a small circle with many stars, marks that would touch are eased apart and kept inside it */
    for(let it=0;it<40;it++){
      let moved=false;
      for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
        const a=G.mem[i],b=G.mem[j],A=pos[a.i],B=pos[b.i],dx=B.x-A.x,dy=B.y-A.y,d=Math.hypot(dx,dy),need=(a.R+b.R)*k+5;
        if(d<need){const p=(need-d)/2,ux=d?dx/d:Math.cos(i*2.4),uy=d?dy/d:Math.sin(i*2.4);A.x-=ux*p;A.y-=uy*p;B.x+=ux*p;B.y+=uy*p;moved=true;}
      }
      G.mem.forEach(s=>{const p=pos[s.i],dx=p.x-G.cx,dy=p.y-G.cy,d=Math.hypot(dx,dy),lim=Math.max(0,G.r-s.R*k-5);if(d>lim){p.x=G.cx+dx/d*lim;p.y=G.cy+dy/d*lim;}});
      if(!moved)break;
    }
    span(G.mem,at).forEach(e=>seg(e[0],e[1],false));
  });
  const done=[groups[0]],todo=groups.slice(1);
  while(todo.length){
    let bb=null;
    done.forEach(A=>todo.forEach(B=>A.mem.forEach(a=>B.mem.forEach(b=>{const d=Math.hypot(pos[a.i].x-pos[b.i].x,pos[a.i].y-pos[b.i].y);if(!bb||d<bb.d)bb={a:a,b:b,d:d,B:B};}))));
    seg(bb.a,bb.b,true);done.push(bb.B);todo.splice(todo.indexOf(bb.B),1);
  }
  /* each group is named outside its circle: the sector's number and how many of the series stand there, over the sector's name */
  const fs1=small?40:30,fs2=small?0:23,gap=small?0:fs2+6;
  groups.forEach(G=>{
    G.l1=snum(G.h)+' · '+G.mem.length;G.l2=small?'':sname(G.h).toUpperCase();G.red=G.h==='CLASSIFIED';G.fs1=fs1;G.fs2=fs2;
    if(g<3){G.anchor='middle';G.x=G.cx;G.y1=G.cy-G.r-14-gap;G.y2=G.cy-G.r-12;}
    else{
      const c=Math.cos(G.a),sn=Math.sin(G.a),d=D+G.r+24,x=500+d*c,y=500+d*sn;
      G.anchor=c>.3?'start':c<-.3?'end':'middle';G.x=x;
      if(sn<-.35){G.y1=y-gap-2;G.y2=y;}else if(sn>.35){G.y1=y+fs1*.78;G.y2=y+fs1*.78+gap;}else{G.y1=y-gap/2+fs1*.3;G.y2=y+gap/2+fs1*.3+2;}
    }
  });
  return {groups:groups,pos:pos,lines:lines};
}

/* ───────── THE SECTORS FROM ABOVE ─────────
   A sector is a wedge of the galaxy's disc with the core at its point. It is ruled by arcs
   and spokes into cells, one for each series that keeps a cell there, and the works in no cell
   lie in the open field nearest the core. Rings are as deep, and cells as wide, as the number
   of works they hold calls for. Inside a cell the stars are set out evenly, eased apart until
   no two marks touch, and joined by the shortest lines that reach them all.
   mode 'map' lays out all twelve wedges in a square of 1000; mode 'plane' lays out one, large,
   in a box 1100 by 950. */
function layout(mode,one,small){
  const Mo=model(),MAP=mode==='map';
  const G=MAP?{cx:500,cy:500,r0:96,r1:402,rim:56,pad:8,lab:small?0:19,k:.6,gap:4,minT:70,ap:9}
             :{cx:550,cy:880,r0:150,r1:800,rim:0,pad:22,lab:small?50:36,k:1.3,gap:18,minT:160,ap:28};
  const P=(r,a)=>({x:G.cx+r*Math.cos(a),y:G.cy+r*Math.sin(a)});
  const arc=(r,a,b)=>{const p=P(r,a),q=P(r,b);return 'M'+f1(p.x)+' '+f1(p.y)+'A'+f1(r)+' '+f1(r)+' 0 '+((b-a)>Math.PI?1:0)+' 1 '+f1(q.x)+' '+f1(q.y);};
  const spoke=(a,ra,rb)=>{const p=P(ra,a),q=P(rb,a);return 'M'+f1(p.x)+' '+f1(p.y)+'L'+f1(q.x)+' '+f1(q.y);};
  const cellPath=c=>{const p1=P(c.ra,c.ta),p2=P(c.ra,c.tb),p3=P(c.rb,c.tb),p4=P(c.rb,c.ta),lg=(c.tb-c.ta)>Math.PI?1:0;
    return 'M'+f1(p1.x)+' '+f1(p1.y)+'A'+f1(c.ra)+' '+f1(c.ra)+' 0 '+lg+' 1 '+f1(p2.x)+' '+f1(p2.y)+'L'+f1(p3.x)+' '+f1(p3.y)+'A'+f1(c.rb)+' '+f1(c.rb)+' 0 '+lg+' 0 '+f1(p4.x)+' '+f1(p4.y)+'Z';};
  const pos={},at=s=>pos[s.i],cellOf={};
  const seg=(A,B,ra,rb)=>{
    const d=Math.hypot(B.x-A.x,B.y-A.y)||1,ta=(ra*G.k+5*G.k)/d,tb=(rb*G.k+5*G.k)/d;
    if(ta+tb>=1)return '';
    return 'M'+f1(A.x+(B.x-A.x)*ta)+' '+f1(A.y+(B.y-A.y)*ta)+'L'+f1(B.x-(B.x-A.x)*tb)+' '+f1(B.y-(B.y-A.y)*tb);
  };
  const join=(nodes,tree)=>span(nodes,at,tree).map(e=>seg(pos[e[0].i],pos[e[1].i],e[0].R,e[1].R)).join('');
  const wid=(str,fs)=>str.length*fs*.64;
  const fans=[];
  if(MAP){
    const w=ORDER.map(h=>Math.max(Math.sqrt(Mo.sector[h].mem.length),2.9)),tot=sum(w);let a=-90*DEG-w[0]/tot*Math.PI;
    ORDER.forEach((h,i)=>{const da=w[i]/tot*TAU;fans.push({h:h,a0:a,a1:a+da});a+=da;});
  }else fans.push({h:one,a0:-127*DEG,a1:-53*DEG});
  const cells=[],labels=[];let gridDot='',gridSolid='',figD='';
  fans.forEach(F=>{
    const sec=Mo.sector[F.h],mem=sec.mem,wt=c=>c.mem.length+2;
    const cs=sec.cells.map(c=>({name:c.name,mem:c.mem})),field={name:null,mem:sec.field};
    F.mem=mem;
    /* the open field is the ring nearest the core; the cells fill one, two or three rings beyond it, the largest nearest */
    const rings=[];
    if(field.mem.length||!cs.length)rings.push([field]);
    const nr=cs.length<=3?1:cs.length<=8?2:3;
    if(cs.length){
      const total=sum(cs.map(wt));let from=0,acc=0;
      for(let r=1;r<=nr;r++){
        let to=from;
        if(r===nr)to=cs.length;
        else{while(to<cs.length-(nr-r)&&(to===from||acc+wt(cs[to])/2<=total*r/nr)){acc+=wt(cs[to]);to++;}}
        rings.push(cs.slice(from,to));from=to;
      }
    }
    const W=rings.map(r=>sum(r.map(wt))),WT=sum(W),A0=G.r0*G.r0,A1=G.r1*G.r1;let acc=0,rad=[G.r0];
    W.forEach(x=>{acc+=x;rad.push(Math.sqrt(A0+(A1-A0)*acc/WT));});
    let th=W.map((_,i)=>rad[i+1]-rad[i]),thin=0,wide=0;
    th.forEach(v=>{if(v<G.minT)thin+=G.minT;else wide+=v;});
    if(thin&&wide&&thin<G.r1-G.r0)th=th.map(v=>v<G.minT?G.minT:v*(G.r1-G.r0-thin)/wide);
    rad=[G.r0];th.forEach(v=>rad.push(rad[rad.length-1]+v));
    F.cells=[];
    rings.forEach((ring,ri)=>{
      const ws=ring.map(wt),wsum=sum(ws);let a=F.a0;
      if(ri>0)gridDot+=arc(rad[ri],F.a0,F.a1);
      ring.forEach((c,ci)=>{
        const da=(F.a1-F.a0)*ws[ci]/wsum;
        c.ta=a;c.tb=a+da;c.ra=rad[ri];c.rb=rad[ri+1];c.F=F;c.lines=[];a+=da;
        if(ci>0)gridDot+=spoke(c.ta,c.ra,c.rb);
        if(c.name&&G.lab){
          /* the cell's name is written along its outer edge, on one line or two, as large as it fits; a name that cannot fit is left to the list beside the chart */
          const n=c.mem.length,tier=n>=10?0:n>=5?1:2,mid=(c.ta+c.tb)/2;
          const fs=MAP?[18.5,16.5,15][tier]:small?[42,40,38][tier]:[29,26,24][tier],minFs=MAP?13.5:small?34:18;
          const room=q=>(c.tb-c.ta)*(c.rb-G.pad-G.lab*(q+.5))-(MAP?8:34);
          const tryFit=name=>{
            const oneL=name.toUpperCase(),words=name.split(' ');let a1=null,b1=null,best=null,f;
            for(f=fs;f>=minFs&&!a1;f-=.5)if(wid(oneL,f)<=room(0))a1={lines:[oneL],fs:f};
            if(!MAP&&words.length>1){
              for(let cut=1;cut<words.length;cut++){const l1=words.slice(0,cut).join(' ').toUpperCase(),l2=words.slice(cut).join(' ').toUpperCase(),m=Math.max(wid(l1,1),wid(l2,1));if(!best||m<best.m)best={l1:l1,l2:l2,m:m};}
              for(f=fs;f>=minFs&&!b1;f-=.5)if(best.m*f<=room(1))b1={lines:[best.l1,best.l2],fs:f};
            }
            return (a1&&b1)?(b1.fs>a1.fs+2?b1:a1):(a1||b1);
          };
          const shorter=c.name.replace(/ and /g,' & ');
          const fit=tryFit(c.name)||(shorter!==c.name?tryFit(shorter):null);
          if(fit&&(c.rb-c.ra)>=G.lab*fit.lines.length+G.pad*2+10){
            c.lines=fit.lines;
            const flip=MAP&&Math.sin(mid)>.02;
            fit.lines.forEach((text,li)=>{
              const q=flip?fit.lines.length-1-li:li,r=flip?c.rb-G.pad-G.lab*(q+.2):c.rb-G.pad-G.lab*(q+.75),p=P(r,mid),rot=mid/DEG+(flip?-90:90);
              labels.push({tf:'translate('+f1(p.x)+' '+f1(p.y)+') rotate('+f1(rot)+')',text:text,fs:fit.fs,ls:(fit.fs*.14).toFixed(1),tier:tier,red:F.h==='CLASSIFIED',name:c.name});
            });
          }
        }
        F.cells.push(c);cells.push(c);
      });
    });
    F.cells.forEach(c=>{
      const lab=c.lines.length?G.lab*c.lines.length+G.pad*.4:0,ra=c.ra+G.pad;let rb=c.rb-G.pad-lab;
      if(rb<ra+6)rb=ra+6;
      c.bra=ra;c.brb=rb;
      c.mem.forEach((s,q)=>{
        const u=(.5+(q+1)*.7548776662)%1,v=(.5+(q+1)*.569840291)%1,r=Math.sqrt(ra*ra+u*(rb*rb-ra*ra)),da=G.ap/r;
        let ta=c.ta+da,tb=c.tb-da;if(tb<ta)ta=tb=(c.ta+c.tb)/2;
        pos[s.i]=P(r,ta+v*(tb-ta));cellOf[s.i]=c;
      });
    });
    const clamp=s=>{
      const c=cellOf[s.i],p=pos[s.i],dx=p.x-G.cx,dy=p.y-G.cy,mid=(c.ta+c.tb)/2;let r=Math.hypot(dx,dy),t=Math.atan2(dy,dx);
      while(t<mid-Math.PI)t+=TAU;while(t>mid+Math.PI)t-=TAU;
      r=Math.max(c.bra,Math.min(c.brb,r));
      const da=G.ap/r;let ta=c.ta+da,tb=c.tb-da;if(tb<ta)ta=tb=mid;
      t=Math.max(ta,Math.min(tb,t));
      const q=P(r,t);p.x=q.x;p.y=q.y;
    };
    for(let it=0;it<70;it++){
      for(let i=0;i<mem.length;i++)for(let j=i+1;j<mem.length;j++){
        const a=mem[i],b=mem[j],A=pos[a.i],B=pos[b.i],dx=B.x-A.x,dy=B.y-A.y,d=Math.hypot(dx,dy),need=(a.R+b.R)*G.k+G.gap;
        if(d<need){const p=(need-d)/2,ux=d?dx/d:Math.cos(i*2.4),uy=d?dy/d:Math.sin(i*2.4);A.x-=ux*p;A.y-=uy*p;B.x+=ux*p;B.y+=uy*p;}
      }
      mem.forEach(clamp);
    }
    F.cells.forEach(c=>{if(c.name&&c.mem.length>1)figD+=join(c.mem);});
    if(!MAP)gridSolid+=arc(G.r1,F.a0,F.a1)+arc(G.r0,F.a0,F.a1)+spoke(F.a0,G.r0,G.r1)+spoke(F.a1,G.r0,G.r1);
    else gridSolid+=spoke(F.a0,G.r0,G.r1+G.rim);
  });
  let grat='';const rim=[];
  if(MAP){
    [G.r0,G.r1,G.r1+G.rim].forEach(r=>{gridSolid+=arc(r,0,Math.PI)+arc(r,Math.PI,TAU);});
    for(let q=1;q<6;q++){const rr=G.r0+(G.r1-G.r0)*q/6;grat+=arc(rr,0,Math.PI)+arc(rr,Math.PI,TAU);}
    for(let q=0;q<36;q++)grat+=spoke(q*10*DEG,G.r0,G.r1);
    fans.forEach(F=>{
      const mid=(F.a0+F.a1)/2,flip=Math.sin(mid)>.02,spanW=(F.a1-F.a0)*(G.r1+28)-12,name=sname(F.h).toUpperCase(),rot=mid/DEG+(flip?-90:90),red=F.h==='CLASSIFIED';
      let fs=16.5;while(fs>13&&wid(name,fs)>spanW)fs-=.5;
      if(small){const p=P(G.r1+(flip?18:38),mid);rim.push({tf:'translate('+f1(p.x)+' '+f1(p.y)+') rotate('+f1(rot)+')',text:snum(F.h),fs:27,ls:2,red:red,h:F.h,cls:'n'});return;}
      const p1=P(G.r1+(flip?18:36),mid),p2=P(G.r1+(flip?40:14),mid);
      rim.push({tf:'translate('+f1(p1.x)+' '+f1(p1.y)+') rotate('+f1(rot)+')',text:snum(F.h)+' · '+F.mem.length,fs:19,ls:2.4,red:red,h:F.h,cls:'n'});
      if(wid(name,fs)<=spanW)rim.push({tf:'translate('+f1(p2.x)+' '+f1(p2.y)+') rotate('+f1(rot)+')',text:name,fs:fs,ls:(fs*.14).toFixed(1),red:red,h:F.h,cls:'t'});
    });
  }else{
    const F0=fans[0],ext=9*DEG;
    for(let q=0;q<=8;q++){const rr=G.r0+(G.r1-G.r0)*q/8;grat+=arc(rr,F0.a0-ext,F0.a1+ext);}
    for(let q=-2;q<=18;q++)grat+=spoke(F0.a0+(F0.a1-F0.a0)*q/16,G.r0,G.r1+(q<0||q>16?0:22));
    grat+=spoke(F0.a0,52,G.r0)+spoke(F0.a1,52,G.r0);
  }
  return {G:G,MAP:MAP,one:one,fans:fans,cells:cells,pos:pos,cellOf:cellOf,P:P,seg:seg,join:join,cellPath:cellPath,
    gridDot:gridDot,gridSolid:gridSolid,figD:figD,grat:grat,labels:labels,rim:rim,shown:Mo.stars.filter(s=>pos[s.i])};
}
/* A series on that ground: its own cells lit, a dashed line through its works in every other
   cell, and on the map a line from sector to sector. On one sector's plan the line runs off
   each side toward the sectors that hold the rest of the series, and says how many are there. */
function thread(L,sr){
  const G=L.G;let d='',glow='';const exits=[],runs=[],parts=[];
  L.fans.forEach(F=>{
    const mem=sr.mem.filter(s=>s.home===F.h&&L.pos[s.i]);
    if(!mem.length)return;
    const own=F.cells.filter(c=>c.name===sr.name)[0],base=own?mem.filter(s=>L.cellOf[s.i]===own):null;
    if(own)glow+=L.cellPath(own);
    if(mem.length>1)d+=L.join(mem,base&&base.length?base:null);
    /* the other cells it passes through; on the map a series may have a cell in several sectors, and they are counted together */
    F.cells.forEach(c=>{
      const q=mem.filter(s=>L.cellOf[s.i]===c).length;if(!q||c===own||c.name===sr.name)return;
      const name=c.name||'the open field',was=runs.filter(r=>r.name===name)[0];
      if(was)was.k+=q;else runs.push({name:name,k:q,f:c.name?0:1});
    });
    parts.push(mem);
  });
  if(L.MAP){
    const done=parts.slice(0,1),todo=parts.slice(1);
    while(todo.length){
      let bb=null;
      done.forEach(A=>todo.forEach(B=>A.forEach(a=>B.forEach(b=>{const dd=Math.hypot(L.pos[a.i].x-L.pos[b.i].x,L.pos[a.i].y-L.pos[b.i].y);if(!bb||dd<bb.d)bb={a:a,b:b,d:dd,B:B};}))));
      d+=L.seg(L.pos[bb.a.i],L.pos[bb.b.i],bb.a.R,bb.b.R);done.push(bb.B);todo.splice(todo.indexOf(bb.B),1);
    }
  }else{
    const F0=L.fans[0],here=parts[0]||[],idx=ORDER.indexOf(L.one),left=[],right=[];
    ORDER.forEach((h,i)=>{if(h===L.one)return;const q=sr.mem.filter(s=>s.home===h).length;if(q)(i<idx?left:right).push({h:h,k:q});});
    [[left,F0.a0,-1],[right,F0.a1,1]].forEach(side=>{
      if(!side[0].length)return;
      const ang=s=>Math.atan2(L.pos[s.i].y-G.cy,L.pos[s.i].x-G.cx);let near=null;
      here.forEach(s=>{const da=Math.abs(ang(s)-side[1]);if(!near||da<near.da)near={s:s,da:da};});
      const r=near?Math.max(G.r0+90,Math.min(540,Math.hypot(L.pos[near.s.i].x-G.cx,L.pos[near.s.i].y-G.cy))):G.r0+150,e=L.P(r,side[1]+side[2]*34/r);
      if(near)d+=L.seg(L.pos[near.s.i],e,near.s.R,0);
      side[0].forEach((o,n)=>exits.push({x:e.x+side[2]*12,y:e.y+8+n*36-(side[0].length-1)*18,anchor:side[2]<0?'end':'start',h:o.h,k:o.k,
        text:side[2]<0?'← '+snum(o.h)+' · '+o.k:snum(o.h)+' · '+o.k+' →',red:o.h==='CLASSIFIED'}));
    });
  }
  runs.sort((a,b)=>a.f-b.f||b.k-a.k);
  let txt=runs.map(r=>r.name+' '+r.k);
  if(txt.length>6)txt=txt.slice(0,5).concat(['and '+(txt.length-5)+' more']);
  return {d:d,glow:glow,exits:exits,runs:txt};
}

/* ───────── WHAT THE CHARTS SHARE ───────── */
/* a small note that follows the pointer over a star */
function tipper(host){
  const t1=el('span',{class:'t1'}),t2=el('span',{class:'t2'}),tip=el('div',{class:'stip','aria-hidden':'true',hidden:true},[t1,t2]);
  host.appendChild(tip);
  return {
    show:function(ev,lines,red){
      t1.textContent=lines[0];t2.textContent=lines[1];tip.classList.toggle('red',!!red);tip.hidden=false;
      const r=host.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight;let x=ev.clientX-r.left+16,y=ev.clientY-r.top+18;
      if(x+w>r.width-4)x=Math.max(4,ev.clientX-r.left-w-14);
      if(y+h>r.height-4)y=Math.max(4,ev.clientY-r.top-h-14);
      tip.style.transform='translate('+Math.round(x)+'px,'+Math.round(y)+'px)';
    },
    hide:function(){tip.hidden=true;}
  };
}
/* one name in a bank of series: the name with its count, a bar as long as the series is large, and a line under it */
function bankItem(sr,count){
  /* the count stays with the last word of the name, unless the name is one long word that would then not fit a narrow bank */
  const glue=/\s/.test(sr.name)||sr.name.length<11?'\u00a0':' ';
  const sn=el('span',{class:'sn'},[sr.name,glue,el('span',{class:'sc'},'['+count+']')]),bar=el('i'),com=el('b'),ss=el('span',{class:'ss'});
  const b=el('button',{type:'button',class:'sk','aria-pressed':'false'},[sn,el('span',{class:'sb'},[bar,com]),ss]);
  return {sr:sr,b:b,bar:bar,com:com,ss:ss};
}
/* ───────── A LONG LIST OF NAMES ─────────
   Beside the stage a list is as tall as the stage and no taller. When its names do not all fit, it is drawn
   closer: first without the second line under each name (many), then with the rows closed up (dense). Names
   still out of sight are counted on a tab at the foot of the list, which brings them up when it is pressed,
   as the wheel or a finger does; a tab at the head takes them back. The tabs take no room of their own. */
function fitLists(root,banks){
  if(!root)return;
  banks.forEach(b=>{if(b._up){b._up.hidden=true;b._dn.hidden=true;}});
  root.classList.remove('many','dense');
  const over=()=>banks.some(b=>b.scrollHeight>b.clientHeight+2);
  if(over()){root.classList.add('many');if(over())root.classList.add('dense');}
  banks.forEach(listTabs);
}
function listTabs(b){
  if(!b._up||b._up.parentNode!==b){
    const mk=c=>el('button',{class:'bmore '+c,type:'button',tabindex:'-1','aria-hidden':'true',hidden:''});
    b._up=mk('up');b._dn=mk('dn');b.insertBefore(b._up,b.firstChild);b.appendChild(b._dn);
    const turn=d=>{const by=d*Math.max(120,b.clientHeight-96);if(reduce)b.scrollTop+=by;else b.scrollBy({top:by,behavior:'smooth'});};
    b._up.addEventListener('click',()=>turn(-1));b._dn.addEventListener('click',()=>turn(1));
    if(!b._watch){b._watch=true;b.addEventListener('scroll',()=>{countLists(b);clearTimeout(b._after);b._after=setTimeout(()=>countLists(b),160);},{passive:true});}
  }
  countLists(b);
}
function countLists(b){
  const up=b._up,dn=b._dn;if(!up)return;
  let above=0,below=0;
  if(b.scrollHeight>b.clientHeight+2){
    const r=b.getBoundingClientRect(),ks=b.querySelectorAll('.sk');
    const head=b.scrollTop>1,foot=b.scrollTop<b.scrollHeight-b.clientHeight-1;
    for(let i=0;i<ks.length;i++){const q=ks[i].getBoundingClientRect();if(head&&q.top<r.top-1)above++;else if(foot&&q.bottom>r.bottom+1)below++;}
  }
  up.hidden=!above;dn.hidden=!below;
  if(above)up.setAttribute('data-t','\u25B4  '+above+' above');
  if(below)dn.setAttribute('data-t','\u25BE  '+below+' more');
}
let planFit=null,planFitT=0;
addEventListener('resize',()=>{clearTimeout(planFitT);planFitT=setTimeout(()=>{if(planFit)planFit();},260);});

/* how the names answer the pointer, a finger and the keyboard, for both charts:
   resting on a name shows it for as long as the pointer stays; pressing it holds it */
function wire(it,api){
  let wait=0;
  it.b.addEventListener('pointerenter',ev=>{if(ev.pointerType==='touch')return;clearTimeout(wait);wait=setTimeout(()=>api.rest(it.sr.name),40);});
  it.b.addEventListener('pointerleave',ev=>{clearTimeout(wait);if(ev.pointerType!=='touch')api.rest(null);});
  it.b.addEventListener('focus',()=>{let seen=true;try{seen=it.b.matches(':focus-visible');}catch(e){}if(seen)api.rest(it.sr.name);});
  it.b.addEventListener('blur',()=>api.rest(null));
  it.b.addEventListener('click',()=>{clearTimeout(wait);api.press(it.sr.name);});
}
const say=(node,text)=>{if(node&&node.textContent!==text)node.textContent=text;};
const worksWord=n=>n===1?'1 work':n+' works';

/* ───────── THE CONSTELLATION VIEW AND THE MAP ─────────
   o.root      the console: it is given the class 'many' when there are too many series to list in full
   o.host      the element the chart is drawn in, over the flower
   o.banks     [left, right]: the two elements the series are listed in
   o.read      [line one, line two, line three]: the readout
   o.release   the button that lets a held series go
   o.list      an element under the console for the held series' works, written out as links
   o.heart()   where the heart of the flower is in the window ([x,y]): the chart opens out of it and draws back into it
   o.address(mode,pin,cross)   called when what is shown changes, so the page can keep its address in step
   o.open(star)                a star was chosen: open that work (or, for a nameless mark, ask at the door)
   o.sector(key,series)        a sector's circle or name was chosen: open that sector's plan
   It answers with: show(mode,opt) seat the chart (opt.instant: no entrance); hide(done) fold it away;
   choose(pin,cross); state(); refit(). */
function chart(o){
  const host=o.host;
  let Mo=null,L=null,small=false,S=null,els=null,items=[],tip=null,sig='',listSig='',seedC=[500,500],top0=1,figSig='',setT=0;
  const st={on:false,mode:'c',pin:null,cross:null,hover:null,seed:true};

  function build(){
    Mo=model();small=host.clientWidth>0&&host.clientWidth<560;L=layout('map',null,small);
    host.textContent='';sig='';listSig='';figSig='';clearTimeout(setT);
    S=svg('svg',{class:'schart',viewBox:'0 0 1000 1000',role:'img'});
    const ring=svg('circle',{class:'mv ring',r:100}),dial=svg('g',{class:'dial'});
    ORDER.forEach((h,m)=>{const a=(m*30-90)*DEG;dial.appendChild(svg('text',{x:f1(500+392*Math.cos(a)),y:f1(500+392*Math.sin(a)+6),class:h==='CLASSIFIED'?'red':null},snum(h)));});
    const chord=svg('g',{class:'mv chord'},[svg('path',{d:'M140 500H860M320 188.2L680 811.8M680 188.2L320 811.8M500 140V860M188.2 320L811.8 680M811.8 320L188.2 680'}),dial]);
    const petals=ORDER.map(h=>{const c=svg('circle',{class:'mv petal'+(h==='CLASSIFIED'?' red':''),r:100});c.addEventListener('click',()=>{const g=c._g;if(g&&st.pin)o.sector(g.h,st.pin);});return c;});
    const layC=svg('g',{class:'lay lay-c'},[ring,chord]);
    const layM=svg('g',{class:'lay lay-m'},[svg('circle',{class:'core',cx:500,cy:500,r:58}),svg('circle',{class:'heart',cx:500,cy:500,r:2.4}),
      svg('path',{class:'grat',d:L.grat}),svg('path',{class:'cellrule',d:L.gridDot||'M0 0'}),svg('path',{class:'strong',d:L.gridSolid}),svg('path',{class:'cellfig',d:L.figD||'M0 0'})]);
    L.labels.forEach(b=>layM.appendChild(svg('text',{class:'clab t'+b.tier+(b.red?' red':''),transform:b.tf,'font-size':b.fs,'letter-spacing':b.ls},b.text)));
    L.rim.forEach(b=>{const t=svg('text',{class:'rim '+b.cls+(b.red?' red':''),transform:b.tf,'font-size':b.fs,'letter-spacing':b.ls},b.text);t.addEventListener('click',()=>o.sector(b.h,st.pin));layM.appendChild(t);});
    const glow=svg('path',{class:'glow',d:'M0 0'}),lines=svg('g',{class:'lines'}),gStars=svg('g',{class:'stars'}),labs=svg('g',{class:'glabs'});
    tip=tipper(host);
    const marks=Mo.stars.map(s=>{
      const g=markOf(s);g.classList.add('mv','st');
      g.addEventListener('pointerenter',ev=>{if(ev.pointerType!=='touch')tip.show(ev,tipOf(s,Mo),s.door);});
      g.addEventListener('pointermove',ev=>{if(ev.pointerType!=='touch')tip.show(ev,tipOf(s,Mo),s.door);});
      g.addEventListener('pointerleave',()=>tip.hide());
      g.addEventListener('click',()=>{tip.hide();o.open(s,st.pin);});
      gStars.appendChild(g);return g;
    });
    [dust(150,7,1000,1000),layC].concat(petals,[layM,glow,lines,gStars,labs]).forEach(x=>S.appendChild(x));
    host.insertBefore(S,host.firstChild);
    els={ring:ring,chord:chord,petals:petals,layC:layC,layM:layM,glow:glow,lines:lines,marks:marks,labs:labs};
    /* the two banks: every series, the largest first */
    o.banks.forEach(b=>{b.textContent='';});
    const half=Math.ceil(Mo.series.length/2),top=Mo.series.length?Mo.series[0].n:1;
    items=Mo.series.map((sr,n)=>{const it=bankItem(sr,sr.n);it.bar.style.width=Math.max(6,Math.round(100*sr.n/top))+'%';say(it.ss,sr.homes.map(snum).join(' · '));wire(it,api);o.banks[n<half?0:1].appendChild(it.b);return it;});
    top0=top;fitBanks();
  }
  /* where the banks would run past the chart, each name gives up the line under it: what that line says is in the readout */
  function fitBanks(){fitLists(o.root,o.banks);}

  /* Leaving a name lets its figure go a moment later, so that passing from one name to the next
     goes straight from figure to figure and never through the chart at rest. */
  let restT=0;
  const api={
    rest:function(name){
      clearTimeout(restT);
      if(st.hover===name)return;
      if(name===null){restT=setTimeout(()=>{if(st.hover!==null){st.hover=null;paint();}},reduce?0:110);return;}
      st.hover=name;paint();
    },
    /* pressing a name holds it. With one held, pressing a second holds the two crossed; pressing
       that second again leaves it alone on the chart; pressing the first lets everything go. */
    press:function(name){
      if(!st.pin){st.pin=name;st.cross=null;}
      else if(name===st.pin){st.pin=null;st.cross=null;}
      else if(st.mode==='m'||name===st.cross){st.pin=name;st.cross=null;}
      else st.cross=name;
      clearTimeout(restT);st.hover=null;paint();told();
    }
  };
  function told(){if(o.address)o.address(st.mode,st.pin,st.cross);}

  function paint(){
    if(!els)return;
    const map=st.mode==='m',seed=st.seed||!st.on;
    const shown=seed?null:(Mo.by[st.pin||st.hover]||null);
    const crossName=(!map&&st.pin&&shown)?((st.hover&&st.hover!==st.pin)?st.hover:st.cross):null,cross=crossName&&Mo.by[crossName]?Mo.by[crossName]:null;
    const now=[st.mode,seed?1:0,shown?shown.name:'',cross?cross.name:'',small?1:0].join('|');
    if(now!==sig){
      sig=now;
      const fig=(shown&&!map)?figure(shown,small):null,th=(shown&&map)?thread(L,shown):null;
      S.classList.toggle('map',map);S.classList.toggle('held',!!shown);S.classList.toggle('seed',seed);
      /* The circles travel a long way to a new figure, some of them across the lists of names. They take the
         pointer only once they have arrived, or one passing under it would take a name's place there. */
      const fs=[st.mode,seed?1:0,shown?shown.name:'',small?1:0].join('|');
      if(fs!==figSig){
        figSig=fs;clearTimeout(setT);S.classList.remove('settled');
        if(fig){const S0=S;setT=setTimeout(()=>{if(S===S0)S.classList.add('settled');},reduce?0:1200);}
      }
      Mo.stars.forEach((s,i)=>{
        const inS=shown&&has(s,shown.name),inX=cross&&has(s,cross.name);let x,y,op,sc;
        if(seed){x=seedC[0]+(s.rx-500)*.14;y=seedC[1]+(s.ry-500)*.14;op=0;sc=.3;}
        else if(map){const p=L.pos[s.i];x=p.x;y=p.y;sc=.6;op=!shown?.96:inS?1:.42;}
        else if(!shown){x=s.rx;y=s.ry;op=.94;sc=.9;}
        else if(inS){x=fig.pos[s.i].x;y=fig.pos[s.i].y;op=(cross&&!inX)?.36:1;sc=1.25;}
        else{const q=408+(s.i%3)*11;x=500+q*Math.cos(s.th);y=500+q*Math.sin(s.th);op=.24;sc=.5;}
        const m=els.marks[i];
        m.style.transform='translate('+f1(x)+'px,'+f1(y)+'px) scale('+sc+')';m.style.opacity=op;
        m.classList.toggle('both',!!(map?inS:(inS&&inX)));
      });
      els.petals.forEach((c,m)=>{
        const h=ORDER[m],a=(m*30-90)*DEG;let G=null,tf,op;
        if(fig)fig.groups.forEach(x=>{if(x.h===h)G=x;});
        if(seed){tf='translate('+f1(seedC[0])+'px,'+f1(seedC[1])+'px) scale(.2)';op=0;}
        else if(map){tf='translate('+f1(500+24.4*Math.cos(a))+'px,'+f1(500+24.4*Math.sin(a))+'px) scale(.336)';op=.5;}
        else if(!shown){tf='translate('+f1(500+150*Math.cos(a))+'px,'+f1(500+150*Math.sin(a))+'px) scale(2.05)';op=.42;}
        else if(G){tf='translate('+f1(G.cx)+'px,'+f1(G.cy)+'px) scale('+(G.r/100).toFixed(3)+')';op=.85;}
        else{tf='translate('+f1(500+520*Math.cos(a))+'px,'+f1(500+520*Math.sin(a))+'px) scale(3.2)';op=0;}
        c.style.transform=tf;c.style.opacity=op;c._g=G;c.classList.toggle('group',!!G);
      });
      els.ring.style.transform=seed?'translate('+f1(seedC[0])+'px,'+f1(seedC[1])+'px) scale(.5)':'translate(500px,500px) scale('+(shown?4.36:3.6)+')';els.ring.style.opacity=seed||map?0:shown?.2:.5;
      els.chord.style.transform=shown?'rotate(30deg) scale(1.16)':'rotate(0deg) scale(1)';els.chord.style.opacity=seed||map||shown?0:1;
      els.layM.style.opacity=map&&!seed?1:0;
      /* the lines are written once the stars have arrived */
      els.lines.textContent='';els.labs.textContent='';
      if(fig){
        fig.lines.forEach((l,q)=>els.lines.appendChild(svg('path',{class:'ln'+(l.cross?' x':''),d:l.d,style:'animation-delay:'+(1+.04*q).toFixed(2)+'s'})));
        fig.groups.forEach(G=>{
          const g=svg('g',{class:'ln glab'+(G.red?' red':''),'text-anchor':G.anchor,style:'animation-delay:.9s'},[
            svg('text',{x:f1(G.x),y:f1(G.y1),'font-size':G.fs1,'letter-spacing':(G.fs1*.12).toFixed(1)},G.l1),
            G.l2?svg('text',{class:'l2',x:f1(G.x),y:f1(G.y2),'font-size':G.fs2,'letter-spacing':(G.fs2*.13).toFixed(1)},G.l2):null]);
          g.addEventListener('click',()=>{if(st.pin)o.sector(G.h,st.pin);});
          els.labs.appendChild(g);
        });
      }
      els.glow.setAttribute('d',th&&th.glow?th.glow:'M0 0');
      if(th&&th.d)els.lines.appendChild(svg('path',{class:'ln thread',d:th.d,style:'animation-delay:.25s'}));
      /* the banks */
      items.forEach(it=>{
        const sr=it.sr,isS=shown&&sr===shown,isX=cross&&sr===cross,x=(shown&&!isS&&!map)?shared(sr,shown):0;
        it.b.classList.toggle('on',!!(isS||isX));it.b.classList.toggle('held',st.pin===sr.name);it.b.classList.toggle('crossed',st.cross===sr.name&&!map);
        it.b.classList.toggle('dimmed',!!(shown&&!map&&!isS&&!isX&&!x));it.b.classList.toggle('common',!!x);
        it.b.setAttribute('aria-pressed',String(st.pin===sr.name||(st.cross===sr.name&&!map)));
        say(it.ss,x?x+' in common':sr.homes.map(snum).join(' · '));
        it.com.style.width=x?Math.max(4,Math.round(100*x/top0))+'%':'0';
      });
      /* the readout */
      const withSer=Mo.stars.filter(s=>s.ser.length),doorSer=withSer.filter(s=>s.door).length;
      let a,b,c;
      if(map){
        const inCells=L.shown.filter(s=>L.cellOf[s.i].name).length,nCells=L.cells.filter(x=>x.name).length;
        a='Map of the constellations';b='Choose a series';
        c=L.shown.length+' works across twelve sectors. '+inCells+' stand in '+nCells+' cells, and the rest lie in open field.';
        if(shown){
          a=shown.name+' ['+shown.n+']';
          b=shown.homes.filter(h=>h!=='CLASSIFIED').map(sboth).join(' · ')+(shown.door?' · '+shown.door+' behind the door':'');
          c=th.runs.length?'Its line runs through '+th.runs.join(' · ')+'.':shown.homes.length>1?'It keeps to its own cells.':'It keeps to its own cell.';
        }
      }else{
        a='Constellation view';b='Choose a series';
        c=withSer.length+' of the '+Mo.stars.length+' works carry a series: '+(withSer.length-doorSer)+' in the open sectors and '+doorSer+' behind the door.';
        if(shown&&!cross){
          a=shown.name+' ['+shown.n+']';
          b=shown.homes.filter(h=>h!=='CLASSIFIED').map(sboth).join(' · ')+(shown.door?' · '+shown.door+' behind the door':'');
          let xs=Mo.series.filter(q=>q!==shown&&shared(q,shown)).sort((p,q)=>shared(q,shown)-shared(p,shown)).map(q=>q.name+' '+shared(q,shown));
          if(xs.length>6)xs=xs.slice(0,5).concat(['and '+(xs.length-5)+' more']);
          c=xs.length?'Crosses '+xs.join(' · ')+'.':shown.homes.length>1?'Shares no work with another series. It runs across '+shown.homes.length+' sectors.':'Shares no work with another series. It sits inside one sector.';
        }else if(shown&&cross){
          const both=shown.mem.filter(s=>has(s,cross.name)),bd=both.filter(s=>s.door).length;
          a=shown.name+' × '+cross.name;
          b=both.length?(both.length===1?'1 work stands':both.length+' works stand')+' in both'+(bd?' · '+bd+' behind the door':''):'These two do not cross';
          c=both.length?'The ringed stars carry both names.':'No work carries both names.';
        }
      }
      if(st.on){say(o.read[0],a);say(o.read[1],b);say(o.read[2],c);}
      /* for a reader who cannot see the chart, it says what the readout says; the works themselves are the links under it */
      S.setAttribute('aria-label',(map?'A map of the twelve sectors from above, ruled into cells for the series. ':'A star chart of the series. ')+a+'. '+b+'. '+c+(st.pin?' Its works are listed as links under the chart.':''));
      if(o.release)o.release.hidden=!st.pin||!st.on;
    }
    list();
  }
  /* the held series written out: every work a link, under the sector it stands in */
  function list(){
    const host2=o.list;if(!host2)return;
    const pin=st.on&&!st.seed?Mo.by[st.pin]:null,cross=pin&&st.mode==='c'&&st.cross?Mo.by[st.cross]:null,now=(pin?pin.name:'')+'|'+(cross?cross.name:'')+'|'+Mcount;
    if(now===listSig)return;listSig=now;
    host2.textContent='';host2.hidden=!pin;
    if(!pin)return;
    const mem=cross?pin.mem.filter(s=>has(s,cross.name)):pin.mem,also=s=>s.ser.filter(n=>n!==pin.name&&!(cross&&n===cross.name));
    host2.appendChild(el('h2',{class:'sec'},(cross?pin.name+' × '+cross.name:pin.name)+' · '+worksWord(mem.length)));
    if(!mem.length){host2.appendChild(el('p',{class:'hint'},'No work carries both names.'));return;}
    ORDER.forEach(h=>{
      const here=mem.filter(s=>s.home===h);if(!here.length)return;
      const head=el('h3',{},el('a',{href:'#/arm/'+h+'?view=plan&series='+encodeURIComponent(pin.name)},sboth(h)+' · '+here.length));
      const ul=el('ul',{class:'armlist'});
      if(here[0].anon)ul.appendChild(el('li',{},el('a',{href:'#/arm/CLASSIFIED?series='+encodeURIComponent(pin.name)},[el('i',{class:'door'}),el('span',{class:'stt'},worksWord(here.length)+' behind the door'),el('span',{class:'sid'},'Adults only · ask at the door')])));
      else here.forEach(s=>ul.appendChild(el('li',{},el('a',{href:'#/star/'+s.key+'?arm='+s.home},[el('i',{class:s.w.stage}),el('span',{class:'stt'},s.title),el('span',{class:'sid'},s.id+(also(s).length?' · also '+also(s).join(', '):''))]))));
      host2.appendChild(el('div',{class:'sgroup'+(h==='CLASSIFIED'?' classified':'')},[head,ul]));
    });
  }

  if(o.release)o.release.addEventListener('click',()=>{st.pin=null;st.cross=null;st.hover=null;paint();told();});
  document.addEventListener('keydown',ev=>{
    if(ev.key!=='Escape'||!st.on||!st.pin||host.offsetParent===null||document.querySelector('#modal-bg.open,dialog[open],.hexgate'))return;
    if(st.cross)st.cross=null;else st.pin=null;
    st.hover=null;paint();told();
  });
  /* where the flower's heart is, in the chart's own measure */
  function aim(){
    seedC=[500,500];
    if(!o.heart||!S)return;
    try{const m=S.getScreenCTM(),h=o.heart();if(m&&h){const p=new DOMPoint(h[0],h[1]).matrixTransform(m.inverse());if(isFinite(p.x)&&isFinite(p.y))seedC=[p.x,p.y];}}catch(e){}
  }
  /* a chart seated on a phone is rebuilt if the screen grows past it, and the other way */
  let rz=0;
  addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{if(!st.on||!els)return;if((host.clientWidth<560)!==small){build();paint();}else fitBanks();},240);});

  return {
    show:function(mode,opt){
      opt=opt||{};
      host.hidden=false;                                   // it is measured before it is drawn
      if(S)S.classList.remove('leaving');
      if(!els||model()!==Mo||(host.clientWidth>0&&(host.clientWidth<560)!==small))build();
      const was=st.on;st.on=true;st.mode=mode==='m'?'m':'c';
      if('pin' in opt){st.pin=Mo.by[opt.pin]?opt.pin:null;st.cross=st.pin&&st.mode==='c'&&Mo.by[opt.cross]&&opt.cross!==st.pin?opt.cross:null;}
      if(st.mode==='m')st.cross=null;
      fitBanks();
      if(was&&!st.seed){paint();return;}
      if(opt.instant||reduce){st.seed=false;S.classList.add('now');paint();void S.getBoundingClientRect();S.classList.remove('now');return;}
      /* out of the seed head: everything begins at the heart of the flower and spreads to its place */
      aim();st.seed=true;sig='';S.classList.add('now');paint();void S.getBoundingClientRect();S.classList.remove('now');
      requestAnimationFrame(()=>requestAnimationFrame(()=>{if(st.on){st.seed=false;paint();}}));
    },
    hide:function(done,now){
      if(!els||!st.on){host.hidden=true;if(done)done();return;}
      aim();clearTimeout(restT);st.hover=null;st.seed=true;if(tip)tip.hide();
      if(now)S.classList.add('now');else if(!reduce)S.classList.add('leaving');
      paint();st.on=false;
      if(now){void S.getBoundingClientRect();S.classList.remove('now');}
      if(o.release)o.release.hidden=true;
      if(o.list){o.list.hidden=true;}
      if(now||reduce){host.hidden=true;if(done)done();return;}
      setTimeout(()=>{if(!st.on){host.hidden=true;S.classList.remove('leaving');}if(done)done();},620);
    },
    choose:function(pin,cross){st.pin=Mo&&Mo.by[pin]?pin:null;st.cross=st.pin&&Mo.by[cross]&&cross!==st.pin&&st.mode==='c'?cross:null;paint();},
    state:function(){return {on:st.on,mode:st.mode,pin:st.pin,cross:st.cross,hover:st.hover,seed:st.seed,small:small};},
    refit:function(){if(st.on&&els){build();paint();}}
  };
}

/* ───────── ONE SECTOR'S PLAN ─────────
   o.host      the element the plan is drawn in
   o.banks     [left, right]: the series that keep a cell here, and the series that only pass through
   o.read      [line one, line two, line three]: the readout
   o.release   the button that lets a held series go
   o.list      an element under the plan for the sector's works, written out as links, cell by cell
   o.sector    the sector's key
   o.pin       a series to hold from the start, if it has works here
   o.address(pin)        called when the held series changes
   o.open(star)          a star was chosen
   o.go(key,series)      another sector was chosen, by one of the line's ends or a name in a corner
   It answers with: set(pin), state(). */
function plan(o){
  const host=o.host,Mo=model(),one=o.sector,small=host.clientWidth>0&&host.clientWidth<560,L=layout('plane',one,small),G=L.G,F0=L.fans[0];
  const st={pin:Mo.by[o.pin]&&Mo.by[o.pin].mem.some(s=>s.home===one)?o.pin:null,hover:null};
  const hereN=sr=>sr.mem.filter(s=>s.home===one).length;
  host.textContent='';
  const S=svg('svg',{class:'schart plane'+(one==='CLASSIFIED'?' classified':''),viewBox:'0 0 1100 950',role:'img',
    'aria-label':'The sector '+sname(one)+' seen from above: a fan widening upward from the core of the galaxy, ruled by dotted lines into cells, one for each series that lives here. Each cell holds its works as stars joined by lines. The same works are listed as links under the chart.'});
  S.appendChild(dust(200,11,1100,950));
  /* the galaxy's core at the fan's point, as a small flower of twelve circles */
  const core=svg('g',{class:'coreflower','aria-hidden':'true'});
  for(let m=0;m<12;m++){const a=(m*30-90)*DEG;core.appendChild(svg('circle',{cx:f1(G.cx+16.8*Math.cos(a)),cy:f1(G.cy+16.8*Math.sin(a)),r:23.2}));}
  core.appendChild(svg('circle',{class:'out',cx:G.cx,cy:G.cy,r:40}));core.appendChild(svg('circle',{class:'heart',cx:G.cx,cy:G.cy,r:2.4}));
  [core,svg('path',{class:'grat',d:L.grat}),svg('path',{class:'cellrule',d:L.gridDot||'M0 0'}),svg('path',{class:'strong',d:L.gridSolid}),svg('path',{class:'cellfig',d:L.figD||'M0 0'})].forEach(x=>S.appendChild(x));
  L.labels.forEach(b=>S.appendChild(svg('text',{class:'clab t'+b.tier+(b.red?' red':''),transform:b.tf,'font-size':b.fs,'letter-spacing':b.ls},b.text)));
  /* the sectors on either side, named in the corners; each leads to its own plan */
  const idx=ORDER.indexOf(one),prev=ORDER[(idx+11)%12],next=ORDER[(idx+1)%12],cfs=small?40:23;
  const corner=(h,x,anchor,text)=>{const a=svg('a',{class:'corner'+(h==='CLASSIFIED'?' red':''),href:'#/arm/'+h+'?view=plan','aria-label':'The plan of '+sboth(h)},svg('text',{x:x,y:small?52:58,'text-anchor':anchor,'font-size':cfs,'letter-spacing':(cfs*.15).toFixed(1)},text));
    a.addEventListener('click',ev=>{if(ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.button)return;ev.preventDefault();o.go(h,st.pin);});S.appendChild(a);};
  corner(prev,24,'start','← '+snum(prev)+(small?'':' · '+sname(prev).toUpperCase()));
  corner(next,1076,'end',snum(next)+(small?'':' · '+sname(next).toUpperCase())+' →');
  const glow=svg('path',{class:'glow',d:'M0 0'}),lines=svg('g',{class:'lines'}),gStars=svg('g',{class:'stars'}),gExit=svg('g',{class:'exits'});
  const tip=tipper(host);
  const marks=L.shown.map(s=>{
    const g=markOf(s),p=L.pos[s.i];g.classList.add('st');g.setAttribute('transform','translate('+f1(p.x)+' '+f1(p.y)+') scale('+G.k+')');
    const lines2=()=>{const t=tipOf(s,Mo);if(!s.anon&&s.ser.length)t[1]+=' · '+s.ser.join(', ');return t;};
    g.addEventListener('pointerenter',ev=>{if(ev.pointerType!=='touch')tip.show(ev,lines2(),s.door);});
    g.addEventListener('pointermove',ev=>{if(ev.pointerType!=='touch')tip.show(ev,lines2(),s.door);});
    g.addEventListener('pointerleave',()=>tip.hide());
    g.addEventListener('click',()=>{tip.hide();o.open(s);});
    gStars.appendChild(g);return g;
  });
  [glow,lines,gStars,gExit].forEach(x=>S.appendChild(x));
  host.insertBefore(S,host.firstChild);

  /* the banks: on the left the series that keep a cell here, on the right those that only pass through */
  const cellNames=F0.cells.filter(c=>c.name).map(c=>c.name);
  const lists=[cellNames.map(n=>Mo.by[n]),Mo.series.filter(sr=>cellNames.indexOf(sr.name)<0&&hereN(sr)>0).sort((a,b)=>hereN(b)-hereN(a))];
  const top=Math.max.apply(null,[1].concat(Mo.series.map(hereN))),items=[];
  let restT=0;
  const api={
    rest:function(name){
      clearTimeout(restT);
      if(st.hover===name)return;
      if(name===null){restT=setTimeout(()=>{if(st.hover!==null){st.hover=null;paint();}},reduce?0:110);return;}
      st.hover=name;paint();
    },
    press:function(name){clearTimeout(restT);st.pin=st.pin===name?null:name;st.hover=null;paint();if(o.address)o.address(st.pin);}
  };
  o.banks.forEach((b,side)=>{
    b.textContent='';
    b.appendChild(el('p',{class:'bcap'},side?'Passing through':'Standing here'));
    if(!lists[side].length)b.appendChild(el('p',{class:'bnone'},side?'No other series reaches this sector.':'No series keeps a cell here yet.'));
    lists[side].forEach(sr=>{
      const k=hereN(sr),it=bankItem(sr,k);it.bar.style.width=Math.max(6,Math.round(100*k/top))+'%';
      say(it.ss,sr.n-k?(sr.n-k)+' more elsewhere':'all of it here');
      wire(it,api);b.appendChild(it.b);items.push(it);
    });
  });
  const proot=o.banks[0]&&o.banks[0].closest?o.banks[0].closest('.console'):null;
  planFit=()=>{if(host.clientWidth)fitLists(proot,o.banks);};
  planFit();
  /* the same works written out, cell by cell: the plan for a keyboard, a screen reader or a small screen */
  if(o.list){
    o.list.textContent='';
    o.list.appendChild(el('h2',{class:'sec'},'The works here, cell by cell'));
    F0.cells.filter(c=>c.name).concat(F0.cells.filter(c=>!c.name)).forEach(c=>{
      if(!c.mem.length)return;
      const ul=el('ul',{class:'armlist'});
      c.mem.forEach(s=>ul.appendChild(el('li',{},el('a',{href:'#/star/'+s.key+'?arm='+one},[el('i',{class:s.w?s.w.stage:'door'}),el('span',{class:'stt'},s.title||'Behind the door'),
        el('span',{class:'sid'},s.id+(s.ser.length>(c.name?1:0)?' · '+(c.name?'also ':'')+s.ser.filter(n=>n!==c.name).join(', '):''))]))));
      o.list.appendChild(el('div',{class:'sgroup'},[el('h3',{},(c.name||'Open field')+' · '+c.mem.length),ul]));
    });
  }
  let sig=null;
  function paint(){
    const sr=Mo.by[st.pin||st.hover]||null,now=sr?sr.name:'';
    if(now===sig)return;sig=now;
    const th=sr?thread(L,sr):null;
    S.classList.toggle('held',!!sr);
    L.shown.forEach((s,i)=>{const inS=sr&&has(s,sr.name);marks[i].classList.toggle('both',!!inS);marks[i].classList.toggle('off',!!(sr&&!inS));});
    glow.setAttribute('d',th&&th.glow?th.glow:'M0 0');
    lines.textContent='';gExit.textContent='';
    if(th&&th.d)lines.appendChild(svg('path',{class:'ln thread',d:th.d}));
    if(th)th.exits.forEach(e=>{
      const efs=small?40:24,a=svg('a',{class:'ln exit'+(e.red?' red':''),href:'#/arm/'+e.h+'?view=plan&series='+encodeURIComponent(sr.name),'aria-label':e.k+' more of '+sr.name+' in '+sboth(e.h)},
        svg('text',{x:f1(e.x),y:f1(e.y),'text-anchor':e.anchor,'font-size':efs,'letter-spacing':2},e.text));
      a.addEventListener('click',ev=>{if(ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.button)return;ev.preventDefault();o.go(e.h,sr.name);});
      gExit.appendChild(a);
    });
    items.forEach(it=>{it.b.classList.toggle('on',it.sr===sr);it.b.classList.toggle('held',st.pin===it.sr.name);it.b.setAttribute('aria-pressed',String(st.pin===it.sr.name));});
    const total=L.shown.length,inCells=L.shown.filter(s=>L.cellOf[s.i].name).length,nCells=cellNames.length;
    const cellsWord=nCells===1?'1 cell':nCells+' cells';
    let a='Plan of the sector',b='Choose a series',
      c=!nCells?'No series keeps a cell here yet, so '+(total===1?'the one work lies':'all '+total+' works lie')+' in the open field.'
        :inCells===total?(total===1?'The one work stands':'All '+total+' works stand')+' in '+cellsWord+'.'
        :worksWord(total)+' stand here: '+inCells+' in '+cellsWord+' and '+(total-inCells)+' in the open field.';
    if(sr){
      const k=hereN(sr),parts=[];
      ORDER.forEach(h=>{if(h===one||h==='CLASSIFIED')return;const n=sr.mem.filter(s=>s.home===h).length;if(n)parts.push(n+' in '+sboth(h));});
      if(one!=='CLASSIFIED'&&sr.door)parts.push(sr.door+' behind the door');
      a=sr.name+' ['+k+']';b=k+' here'+(parts.length?' · '+parts.join(' · '):' · none elsewhere');
      c=th.runs.length?'Its line runs through '+th.runs.join(' · ')+'.':'It keeps to its own cell.';
    }
    say(o.read[0],a);say(o.read[1],b);say(o.read[2],c);
    if(o.release)o.release.hidden=!st.pin;
  }
  const let_go=()=>{st.pin=null;st.hover=null;paint();if(o.address)o.address(null);};
  if(o.release)o.release.onclick=let_go;
  paint();
  return {set:function(pin){st.pin=Mo.by[pin]&&hereN(Mo.by[pin])?pin:null;paint();planFit=()=>{if(host.clientWidth)fitLists(proot,o.banks);};planFit();},state:function(){return {pin:st.pin,hover:st.hover,small:small,sector:one};},small:small,width:host.clientWidth};
}

root.VaultSeries={chart:chart,plan:plan,key:key,model:model,names:function(){return model().series.map(s=>s.name);},ORDER:ORDER};
})(window);
