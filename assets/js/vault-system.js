/* Chrysanthemum Vault: one work, charted as a planetary system and shown as a hologram.

   The deepest level of the galaxy. A work's pictures are bodies in a small system, drawn to
   something nearer the scale of real space: small bodies, wide orbits and a great deal of
   black. The first reference is the star, the seed the work grew from. Every other reference
   and every stage of the making has an orbit of its own, in order outward from the star, and
   the work itself is the largest body, on the outermost orbit. Close views of the finished
   piece are its moons.

   No picture is wrapped onto a sphere. Each body is a closed bud: a globe of fine gold points
   set out on the same spiral the flower uses, lightly shaded on the side that faces the star.
   The orbits are the brightest lines on the chart. Only the elbow arms say what a body holds.
   Resting on a body, or on its name, holds the system still and shows a small flat picture of
   what is inside, the size of a postage stamp; choosing it closes a reticle on the body and
   opens the picture flat and whole. Under the chart a strip reads out the chosen picture and
   the work's own label.

   On arriving, the system is first seen whole and far off, as fine points and lines. A cube
   of space closes on it, and the view travels in until the bodies can be told apart. The
   chart can be taken hold of and turned. On a narrow screen it stands still, and the
   pictures are stepped through one at a time.

   Use:  const sys = VaultSystem.mount(element);  sys.set(work, {where:'5000 · Fantasy'});
         sys.wake() when the element is shown again after being put away.
   Needs assets/js/vault.js (for its elements and its close view). */
(function(root){
'use strict';
const V=root.Vault,el=V.el;
const TAU=Math.PI*2,GOLDEN=Math.PI*(3-Math.sqrt(5)),GOLD='232,201,122',IVORY='255,243,207';
const ROMAN=['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
const MAXREF=6,MAXSTAGE=10,MAXDETAIL=8;      // more than these are still shown in full further down the page
const LEAN=-.2;                              // the disc sits on a slight diagonal, as the galaxy flower does
const LEN=[16,38,66,98];                     // how far out an elbow arm may reach before it turns level
const clamp=(x,a,b)=>x<a?a:x>b?b:x,seg=(t,a,b)=>clamp((t-a)/(b-a),0,1),lerp=(a,b,t)=>a+(b-a)*t;
const smooth=x=>x*x*(3-2*x),easeOut=x=>1-Math.pow(1-x,3),easeIO=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
const f=n=>n.toFixed(1);
const plural=(n,s)=>n+' '+s+(n===1?'':'s');
function rng(seed){let s=0;for(let i=0;i<seed.length;i++)s=(s*31+seed.charCodeAt(i))>>>0;s=s||7;
  return function(){s=(s+0x6D2B79F5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;return ((t^(t>>>14))>>>0)/4294967296;};}
/* points on a globe along the golden-angle spiral: the pattern of a seed head, closed into a bud */
function lattice(n){const p=new Float32Array(n*3);for(let i=0;i<n;i++){const y=1-(2*i+1)/n,r=Math.sqrt(1-y*y),a=i*GOLDEN;p[i*3]=r*Math.cos(a);p[i*3+1]=y;p[i*3+2]=r*Math.sin(a);}return p;}
const DOT=[];for(let i=0;i<=8;i++)DOT.push('rgba('+IVORY+','+(i/8).toFixed(3)+')');
const CIRC=[];for(let i=0;i<=72;i++)CIRC.push([Math.cos(i*TAU/72),Math.sin(i*TAU/72)]);

function mount(host,opt){
  opt=opt||{};
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isSmall=()=>matchMedia('(max-width:900px)').matches;

  /* ── what stands on the page: the chart, and under it the strip that reads out a picture and the work's label ── */
  const canvas=el('canvas',{'aria-hidden':'true'}),ctx=canvas.getContext('2d');
  const tags=el('div',{class:'sys-tags'});
  const stampImg=el('img',{alt:''}),stamp=el('div',{class:'sys-stamp','aria-hidden':'true'},stampImg);
  const cTL=el('p',{class:'sys-corner tl'}),cTR=el('p',{class:'sys-corner tr','aria-hidden':'true'}),cBR=el('p',{class:'sys-corner br'});
  const resetBtn=el('button',{type:'button',class:'btn sys-reset',hidden:true},'Reset the view');
  const view=el('div',{class:'sys-view'},[canvas,tags,stamp,cTL,cTR,cBR,resetBtn]);
  const shotImg=el('img',{alt:''}),shot=el('button',{type:'button',class:'sys-shot'},shotImg);
  const rk=el('p',{class:'sys-k'}),rd=el('p',{class:'sys-d'}),rs=el('p',{class:'sys-s'});
  const what=el('div',{class:'sys-what','aria-live':'polite'},[rk,rd,rs]);
  const stats=el('dl',{class:'sys-stats'});
  const prev=el('button',{type:'button',class:'btn','aria-label':'Previous picture'},'←'),next=el('button',{type:'button',class:'btn','aria-label':'Next picture'},'→'),pos=el('span',{class:'sys-pos'});
  const openBtn=el('button',{type:'button',class:'btn solid sys-open'},'Open picture');
  const read=el('div',{class:'sys-read'},[shot,what,stats,el('div',{class:'sys-act'},[el('div',{class:'sys-step'},[prev,pos,next]),openBtn])]);
  host.textContent='';host.classList.add('sys');host.appendChild(view);host.appendChild(read);

  let W=0,H=0,dpr=1,small=false,bg=null,work=null,bodies=[],star=null,fin=null,walk=[],ringN=[1.2,0,.9],ringU=[1,0,0],ringV=[0,1,0];
  let A=100,K=100,cx=0,cy=0,elv0=.35,elv=.35,elvMax=.7,yawU=0,yawNow=0;
  let cyw=1,syw=0,ce=1,se=0;const cl=Math.cos(LEAN),sl=Math.sin(LEAN);
  let named=0,still=false;
  let raf=0,last=0,clock=0,tw=0,speed=0,born=-1e9,arr=9,hot=null,sel=null,going=null,drag=null,dragTimer=0,letGo=0,resetting=null,touchLast=false,azel='';
  const zones=[];                                  // corners of the chart that names keep out of

  /* the eye: turned about the upright of the system, tipped down toward its plane, and leaned */
  function aim(yaw){yawNow=yaw;cyw=Math.cos(yaw);syw=Math.sin(yaw);ce=Math.cos(elv);se=Math.sin(elv);}
  /* a place in the system (across, up from the plane, toward the eye) to a place on the chart, and how near the eye it is */
  function proj(X,Y,Z){const x1=X*cyw+Z*syw,z1=-X*syw+Z*cyw,sy=z1*se-Y*ce;return [cx+K*(x1*cl-sy*sl),cy+K*(x1*sl+sy*cl),z1*ce+Y*se];}
  let ox=0,oy=0,od=0;                              // the same, left in these three for the many points of a ring or a ruling
  function pj(X,Y,Z){const x1=X*cyw+Z*syw,z1=-X*syw+Z*cyw,sy=z1*se-Y*ce;ox=cx+K*(x1*cl-sy*sl);oy=cy+K*(x1*sl+sy*cl);od=z1*ce+Y*se;}
  const RX=new Float32Array(73),RY=new Float32Array(73),RN=new Uint8Array(73);

  /* ── a work becomes a system ── */
  function set(w,info){
    work=w;info=info||{};bodies=[];tags.textContent='';hot=null;going=null;drag=null;resetting=null;clock=0;speed=0;yawU=0;
    view.classList.remove('going','turning','aim');resetBtn.hidden=true;stamp.classList.remove('on');
    const refs=w.refs.slice(0,1+MAXREF),stages=w.process.slice(0,MAXSTAGE),details=(w.details||[]).slice(0,MAXDETAIL);
    const r=rng(w.key+'sys');
    const add=(kind,p,name,tag)=>{
      const main=kind==='final',n=main?89:kind==='star'?55:kind==='detail'?13:34;
      const b={kind:kind,p:p,name:name,tag:tag||'',src:p?(main?w.full:p.src):'',thumb:p?(main?w.thumb:(p.thumb||p.src)):'',alt:p?p.alt||'':'',cap:p&&!main?p.cap||'':'',
        a:0,th0:0,ang:0,per:1,r:6,rr:6,x:0,y:0,d:0,P:[0,0,0],L:[-.35,.4,.85],n:n,pts:lattice(n),q:new Float32Array(n*3),fam:main?[8,13]:kind==='star'?[5,8]:kind==='detail'?[]:[3,5],
        spin0:r()*TAU,spinRate:(.16+r()*.2)*(r()<.5?-1:1),roll:(r()-.5)*.7,tip:.3+r()*.25,tagEl:null,tw:0,th:0,nh:0,lx:0,ly:0,cand:-1,la:0,hid:false,i:bodies.length};
      if(p){
        b.say=name+(tag&&!main?', '+tag.toLowerCase():'');
        b.tagEl=el('button',{type:'button',class:'sys-tag '+kind,'aria-label':b.say+'. '+(main?w.alt:b.cap)+' Open the picture.'},[el('span',{class:'tn'},name),tag?el('span',{class:'ts'},tag):null]);
        b.tagEl.addEventListener('pointerenter',ev=>{if(ev.pointerType!=='touch')setHot(b);});
        b.tagEl.addEventListener('pointerleave',()=>{if(hot===b)setHot(null);});
        b.tagEl.addEventListener('focus',()=>setHot(b));b.tagEl.addEventListener('blur',()=>{if(hot===b)setHot(null);});
        b.tagEl.addEventListener('click',()=>choose(b));
        tags.appendChild(b.tagEl);
        const im=new Image();im.decoding='async';im.src=b.thumb;      // so the stamp is there the moment it is wanted
      }
      bodies.push(b);return b;
    };
    star=add('star',refs[0]||null,'Seed reference',refs[0]?refs[0].tag:'');
    refs.slice(1).forEach((p,i)=>add('ref',p,'Reference '+ROMAN[i+1],p.tag));
    stages.forEach((p,i)=>add('stage',p,'In progress'+(w.process.length>1?' '+ROMAN[i]:''),p.tag));
    fin=add('final',w,w.wip?'As it stands':'The finished work',w.id);
    details.forEach((p,i)=>add('detail',p,'Detail'+(details.length>1?' '+ROMAN[i]:''),p.tag));
    /* an orbit each, in order out from the star; the work keeps the outermost to itself */
    const pl=bodies.filter(b=>b.kind==='ref'||b.kind==='stage'),n=pl.length,rIn=n>=5?.17:n>=3?.22:.3,rOut=n>=5?.8:n>=3?.74:.66;
    fin.a=1;fin.th0=.34;fin.per=600;
    pl.forEach((b,i)=>{b.a=n===1?.46:lerp(rIn,rOut,i/(n-1));b.th0=fin.th0+2+i*GOLDEN;b.per=600*Math.pow(b.a,1.1);});
    /* the moons share one ring, or two when there are many, tilted out of the plane of the system */
    const mo=bodies.filter(b=>b.kind==='detail'),first=Math.min(mo.length,4);
    mo.forEach((b,i)=>{const outer=i>=first,m=outer?mo.length-first:first,j=outer?i-first:i;b.ring=outer?1:0;b.th0=j*TAU/m+(outer?.5:0);b.per=outer?110:74;});
    const inc=1.05,node=.9;ringU=[Math.cos(node),0,Math.sin(node)];ringV=[-Math.sin(node)*Math.cos(inc),Math.sin(inc),Math.cos(node)*Math.cos(inc)];
    walk=bodies.filter(b=>b.p&&b.kind!=='detail'&&b.kind!=='final').concat([fin],mo);
    sel=fin;
    named=bodies.filter(b=>b.tagEl).length;still=named>12;                 // a crowded system stands still, so its names keep their places
    /* the corners, and the work's own label in the strip */
    cTL.textContent='';cTL.appendChild(document.createTextNode('◈  '+w.id));if(info.where)cTL.appendChild(el('small',{},info.where));
    const orbits=n+1;
    cBR.textContent='1 star · '+plural(orbits,'orbit')+' · '+plural(bodies.length-1,'body').replace('bodys','bodies');
    const parts=w.label.split(' · ').map(s=>s.trim()).filter(Boolean),isSize=s=>/\d\s*[×x]\s*\d/.test(s)||/^[ABF]\d\b/.test(s);
    const rows=[['Materials',parts.filter(s=>!isSize(s)).join(' · ')],['Size',parts.filter(isSize).join(' · ')],['Date',w.date||(w.wip?'In progress':'Undated')],
      ['Status',w.status],['Kind',[V.CLS[w.cls],V.GEN[w.gen]].filter(Boolean).join(' · ')],['Series',(w.series||[]).join(', ')],['Sector',V.themeNames(w).join(', ').replace(/ /g,' ')]];
    stats.textContent='';rows.forEach(x=>{if(x[1])stats.appendChild(el('div',{},[el('dt',{},x[0]),el('dd',{},x[1])]));});
    prev.disabled=next.disabled=walk.length<2;
    fit();readout();
    born=performance.now();if(reduce)born=-1e9;
    place(0,true);kick();
  }

  /* ── sizes: the chart is measured, and the system given as much of it as leaves the names room ── */
  function fit(){
    small=isSmall();W=view.clientWidth;H=view.clientHeight;dpr=Math.min(2,root.devicePixelRatio||1);
    if(!W||!H)return;
    canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);
    elv0=small?.5:.35;elv=elv0;yawU=0;resetBtn.hidden=true;
    const flat=Math.sqrt(sl*sl+Math.pow(Math.sin(elv0)*cl,2));
    A=Math.max(60,Math.min(W*(small?.42:.33),(H/2-(small?24:64))/flat));
    elvMax=Math.asin(clamp(Math.sqrt(Math.max(0,Math.pow((H/2-(small?20:40))/A,2)-sl*sl))/cl,.3,.8));
    cx=W/2;cy=H*(small?.5:.49);
    const Rf=clamp(A*.058,small?11:15,24);
    bodies.forEach(b=>{b.r=b.kind==='final'?Rf:b.kind==='star'?(b.p?Rf*.62:Rf*.34):b.kind==='detail'?Math.max(3.2,Rf*.2):b.kind==='ref'?Rf*.34:Rf*.4;});
    ringN=[Rf*2.15/A,Rf*3.05/A];
    host.classList.toggle('dense',named>9||(named>6&&H<470));          // where room is short the names stand alone, without their second line
    measure();
    zones.length=0;
    if(!small){zones.push([0,0,cTL.offsetWidth+40,cTL.offsetHeight+28],[W-210,0,W,44],[0,H-92,104,H],[W-cBR.offsetWidth-40,H-42,W,H]);}
    backdrop();
  }
  function measure(){bodies.forEach(b=>{if(b.tagEl){b.tw=b.tagEl.offsetWidth;b.th=b.tagEl.offsetHeight;b.nh=b.tagEl.firstChild.offsetHeight;}});}
  /* what does not move: the dust and the stars, and the level grid of the console itself */
  function backdrop(){
    bg=document.createElement('canvas');bg.width=canvas.width;bg.height=canvas.height;
    const c=bg.getContext('2d'),r=rng(work.key+'dust');
    c.scale(dpr,dpr);
    for(let i=0;i<7;i++){
      const x=r()*W,y=r()*H,rad=(.14+r()*.22)*Math.max(W,H),g=c.createRadialGradient(x,y,0,x,y,rad),warm=r()<.7;
      g.addColorStop(0,warm?'rgba(201,161,51,.045)':'rgba(120,140,205,.04)');g.addColorStop(1,'rgba(0,0,0,0)');
      c.fillStyle=g;c.fillRect(x-rad,y-rad,rad*2,rad*2);
    }
    const n=Math.round(W*H/700);
    for(let i=0;i<n;i++){
      const x=r()*W,y=r()*H,u=r(),s=.35+r()*r()*1.1,k=r();
      c.fillStyle=(k<.6?'rgba(240,232,210,':k<.85?'rgba(232,201,122,':'rgba(170,190,235,')+(.06+.5*u*u*u).toFixed(3)+')';
      c.fillRect(x,y,s,s);
    }
    const g=Math.max(24,Math.round(W/(small?10:28)));
    c.lineWidth=1;
    for(let k=Math.ceil(-cx/g);cx+k*g<W;k++){const x=Math.round(cx+k*g)+.5;c.strokeStyle='rgba('+GOLD+','+(k%4?.045:.1)+')';c.beginPath();c.moveTo(x,0);c.lineTo(x,H);c.stroke();}
    for(let k=Math.ceil(-cy/g);cy+k*g<H;k++){const y=Math.round(cy+k*g)+.5;c.strokeStyle='rgba('+GOLD+','+(k%4?.045:.1)+')';c.beginPath();c.moveTo(0,y);c.lineTo(W,y);c.stroke();}
  }

  /* ── where each body is now ── */
  function move(){
    star.P[0]=star.P[1]=star.P[2]=0;
    bodies.forEach(b=>{
      if(b.kind==='star')return;
      if(b.kind==='detail'){
        const th=b.th0+clock*TAU/b.per,R=ringN[b.ring],c=Math.cos(th)*R,s=Math.sin(th)*R,F=fin.P;
        b.P[0]=F[0]+ringU[0]*c+ringV[0]*s;b.P[1]=F[1]+ringU[1]*c+ringV[1]*s;b.P[2]=F[2]+ringU[2]*c+ringV[2]*s;
      }else{const th=b.th0+clock*TAU/b.per;b.ang=th;b.P[0]=b.a*Math.cos(th);b.P[1]=0;b.P[2]=b.a*Math.sin(th);}
    });
  }
  function see(z){
    bodies.forEach(b=>{const p=proj(b.P[0],b.P[1],b.P[2]);b.x=p[0];b.y=p[1];b.d=p[2];b.rr=Math.max(1.1,b.r*z*(1+.06*clamp(b.d,-1,1)));});
    /* a body is lit from the star; the star lights itself */
    bodies.forEach(b=>{
      if(b===star)return;
      const o=b.kind==='detail'?fin:b,dx=star.x-o.x,dy=star.y-o.y,n=Math.hypot(dx,dy)||1;
      b.L[0]=.74*dx/n;b.L[1]=-.74*dy/n;b.L[2]=.67;
    });
    /* hidden for now: a small body that has gone behind a larger one */
    bodies.forEach(b=>{b.hid=false;if(b===fin||b===star)return;[fin,star].forEach(o=>{if(o.d>b.d&&Math.hypot(o.x-b.x,o.y-b.y)<o.rr+b.rr*.3)b.hid=true;});});
  }

  /* ── a body: a closed bud of light ── */
  function bud(b,bright,detail){
    const x=b.x,y=b.y,r=b.rr,isStar=b===star,lit=isStar?(b.p?1:.5):1;
    const hr=r*(isStar?(b.p?4.8:3.2):2.3),h=ctx.createRadialGradient(x,y,r*.7,x,y,hr);
    h.addColorStop(0,'rgba('+GOLD+','+((isStar?(b.p?.36:.16):.11)*bright).toFixed(3)+')');h.addColorStop(1,'rgba('+GOLD+',0)');
    ctx.globalCompositeOperation='lighter';ctx.fillStyle=h;ctx.beginPath();ctx.arc(x,y,hr,0,TAU);ctx.fill();ctx.globalCompositeOperation='source-over';
    if(detail<=0||r<2.2){                              // far off: a point
      ctx.fillStyle='rgba('+IVORY+','+(.95*bright*lit).toFixed(3)+')';ctx.beginPath();ctx.arc(x,y,Math.max(1.1,r),0,TAU);ctx.fill();
      return;
    }
    const L=b.L;
    ctx.fillStyle='#06070a';ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();
    const g=ctx.createRadialGradient(x+L[0]*r*.5,y-L[1]*r*.5,r*.05,x,y,r*1.05);
    g.addColorStop(0,'rgba('+IVORY+','+((isStar?.62:.36)*bright*lit*detail).toFixed(3)+')');g.addColorStop(.55,'rgba('+GOLD+','+((isStar?.24:.11)*bright*lit*detail).toFixed(3)+')');g.addColorStop(1,'rgba('+GOLD+',.02)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();
    /* the spiral lattice, turned about the bud's own axis */
    const s=b.spin0+tw*b.spinRate,cs=Math.cos(s),sn=Math.sin(s),cb=Math.cos(b.tip),sb=Math.sin(b.tip),cr=Math.cos(b.roll),sr=Math.sin(b.roll),P=b.pts,Q=b.q,n=b.n;
    for(let i=0;i<n;i++){
      const px=P[i*3],py=P[i*3+1],pz=P[i*3+2],X=px*cs+pz*sn,Z=-px*sn+pz*cs,Y2=py*cb-Z*sb,Z2=py*sb+Z*cb;
      Q[i*3]=X*cr-Y2*sr;Q[i*3+1]=X*sr+Y2*cr;Q[i*3+2]=Z2;
    }
    const amb=isStar?.55:.12;
    if(b.fam.length&&r>5){
      ctx.lineWidth=clamp(r/30,.5,.8);
      for(let lev=0;lev<3;lev++){
        ctx.beginPath();
        for(let k=0;k<b.fam.length;k++){const step=b.fam[k];
          for(let i=0;i+step<n;i++){
            const j=i+step,az=Q[i*3+2],bz=Q[j*3+2];if(az<.02||bz<.02)continue;
            const mx=(Q[i*3]+Q[j*3])/2,my=(Q[i*3+1]+Q[j*3+1])/2,mz=(az+bz)/2,l=clamp(amb+mx*L[0]+my*L[1]+mz*L[2],0,.999);
            if(((l*3)|0)!==lev)continue;
            ctx.moveTo(x+Q[i*3]*r,y-Q[i*3+1]*r);ctx.lineTo(x+Q[j*3]*r,y-Q[j*3+1]*r);
          }
        }
        ctx.strokeStyle='rgba('+GOLD+','+([.13,.34,.66][lev]*bright*detail).toFixed(3)+')';ctx.stroke();
      }
    }
    const ds=clamp(r/11,.9,1.9);
    for(let i=0;i<n;i++){
      const z=Q[i*3+2];if(z<=0)continue;
      const l=clamp(amb+Q[i*3]*L[0]+Q[i*3+1]*L[1]+z*L[2],0,1),a=(.2+.8*Math.pow(l,1.2))*(reduce?1:.72+.28*Math.sin(tw*2.6+i*1.7+b.i))*bright*detail*lit;
      ctx.fillStyle=DOT[clamp((a*8+.5)|0,0,8)];ctx.fillRect(x+Q[i*3]*r-ds/2,y-Q[i*3+1]*r-ds/2,ds,ds);
    }
    ctx.strokeStyle='rgba('+IVORY+','+((isStar?.85:.7)*bright*lit*detail).toFixed(3)+')';ctx.lineWidth=1;ctx.beginPath();ctx.arc(x,y,r+.5,0,TAU);ctx.stroke();
    if(isStar){
      const k=b.p?2.5:1.9,pulse=reduce?1:.9+.1*Math.sin(tw*1.7);
      ctx.strokeStyle='rgba('+IVORY+','+((b.p?.75:.4)*detail).toFixed(3)+')';ctx.lineWidth=1;ctx.beginPath();
      ctx.moveTo(x-r*k*pulse,y);ctx.lineTo(x-r-2,y);ctx.moveTo(x+r+2,y);ctx.lineTo(x+r*k*pulse,y);ctx.moveTo(x,y-r*k*pulse);ctx.lineTo(x,y-r-2);ctx.moveTo(x,y+r+2);ctx.lineTo(x,y+r*k*pulse);ctx.stroke();
    }
  }

  /* an orbit: bright where it passes in front of the star, fainter and broken where it goes behind */
  function ring(center,U,Vv,R,alpha,width,colour){
    const d0=center===ORIGIN?0:fin.d;
    for(let i=0;i<=72;i++){const c=CIRC[i][0]*R,s=CIRC[i][1]*R;pj(center[0]+U[0]*c+Vv[0]*s,center[1]+U[1]*c+Vv[1]*s,center[2]+U[2]*c+Vv[2]*s);RX[i]=ox;RY[i]=oy;RN[i]=od-d0>=0?1:0;}
    for(let pass=0;pass<2;pass++){
      ctx.beginPath();let open=false;
      for(let i=0;i<=72;i++){
        if(RN[i]===pass){if(open)ctx.lineTo(RX[i],RY[i]);else{ctx.moveTo(RX[i],RY[i]);open=true;}}
        else{if(open)ctx.lineTo(RX[i],RY[i]);open=false;}
      }
      ctx.strokeStyle='rgba('+colour+','+(alpha*(pass?1:.42)).toFixed(3)+')';ctx.lineWidth=width;ctx.setLineDash(pass?[]:[2,5]);ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  const ORIGIN=[0,0,0],PX=[1,0,0],PZ=[0,0,1];

  /* ── one frame ── */
  function draw(){
    const zt=reduce?1:easeIO(seg(arr,.6,1.2)),z=lerp(.3,1,zt),fade=seg(arr,0,.2),acq=1-seg(arr,1.2,1.7);
    K=A*z;aim(yawU-.62*(1-zt));
    move();see(z);
    const detail=smooth(seg(z,.5,1)),focus=hot||sel;
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);
    if(bg){ctx.globalAlpha=.35+.65*fade;ctx.drawImage(bg,0,0,W,H);ctx.globalAlpha=1;}
    ctx.lineCap='butt';
    /* hints of depth: the plane of the system ruled in squares, and the box of space it was chosen with */
    const G=1.2,gs=.2,ga=fade*(.55+.45*detail);
    for(let lev=0;lev<3;lev++){
      ctx.beginPath();
      for(let k=-6;k<=6;k++){
        if((k===0?2:k%2?0:1)!==lev)continue;
        pj(k*gs,0,-G);ctx.moveTo(ox,oy);pj(k*gs,0,G);ctx.lineTo(ox,oy);
        pj(-G,0,k*gs);ctx.moveTo(ox,oy);pj(G,0,k*gs);ctx.lineTo(ox,oy);
      }
      ctx.strokeStyle='rgba('+GOLD+','+([.05,.1,.3][lev]*ga).toFixed(3)+')';ctx.lineWidth=1;ctx.stroke();
    }
    const ca=reduce?1:seg(arr,.1,.4),bs=lerp(1.9,1,easeOut(ca)),blink=(arr>.4&&arr<.6&&(Math.floor((arr-.4)/.05)%2))?.2:1;
    if(ca>0){
      const bx=G*bs,by=lerp(G,.3,zt)*bs,C=[];
      for(let i=0;i<8;i++)C.push(proj(i&1?bx:-bx,i&2?by:-by,i&4?bx:-bx));
      const E=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
      for(let pass=0;pass<2;pass++){
        ctx.beginPath();
        E.forEach(e=>{const a=C[e[0]],b=C[e[1]];if(((a[2]+b[2])/2>=0)!==(pass===1))return;ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);});
        ctx.strokeStyle='rgba('+(acq>0?IVORY:GOLD)+','+(lerp(pass?.22:.09,pass?.95:.5,acq)*ca*blink).toFixed(3)+')';ctx.lineWidth=lerp(1,1.3,acq);ctx.stroke();
      }
      /* its corners are marked, the nearer ones more strongly */
      ctx.beginPath();
      for(let i=0;i<8;i++)for(let ax=0;ax<3;ax++){const j=i^(1<<ax),a=C[i],b=C[j],t=.085;ctx.moveTo(a[0],a[1]);ctx.lineTo(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t);}
      ctx.strokeStyle='rgba('+IVORY+','+(lerp(.42,1,acq)*ca*blink).toFixed(3)+')';ctx.lineWidth=1.3;ctx.stroke();
    }
    /* the orbits, the brightest lines here */
    const oa=fade*lerp(.75,1,detail);
    bodies.forEach(b=>{if(b.kind==='ref'||b.kind==='stage'||b===fin)ring(ORIGIN,PX,PZ,b.a,(b===focus?1:b===fin?.82:.5)*oa,b===focus?1.5:1.1,b===focus?IVORY:b===fin?IVORY:GOLD);});
    if(bodies.some(b=>b.kind==='detail')&&detail>.3){
      const rings=bodies.some(b=>b.kind==='detail'&&b.ring===1)?2:1;
      for(let k=0;k<rings;k++)ring(fin.P,ringU,ringV,ringN[k],.5*detail,1,IVORY);
    }
    /* a short wake behind each body shows which way it travels */
    if(!reduce&&!small&&!still&&speed>.05&&detail>.9){
      bodies.forEach(b=>{
        if(b.kind==='star'||b.kind==='detail')return;
        for(let j=0;j<9;j++){
          const t0=b.ang-j*.05/Math.max(.3,b.a),t1=b.ang-(j+1)*.05/Math.max(.3,b.a),p0=proj(b.a*Math.cos(t0),0,b.a*Math.sin(t0)),p1=proj(b.a*Math.cos(t1),0,b.a*Math.sin(t1));
          ctx.beginPath();ctx.moveTo(p0[0],p0[1]);ctx.lineTo(p1[0],p1[1]);ctx.strokeStyle='rgba('+IVORY+','+((1-j/9)*.7*speed).toFixed(3)+')';ctx.lineWidth=1.7;ctx.stroke();
        }
      });
    }
    /* the bodies, the farthest first */
    bodies.slice().sort((a,b)=>a.d-b.d).forEach(b=>{bud(b,(b===focus?1.35:1)*fade,b.kind==='detail'?detail*seg(detail,.6,1):detail);});

    /* the names: each over a line of its own, on an elbow from its body */
    if(!small){
      bodies.forEach((b,i)=>{b.la=b.tagEl&&!b.hid?(reduce?1:seg(arr,1.15+i*.03,1.35+i*.03)):0;});
      place(dtNow,false);
      bodies.forEach(b=>{
        if(!b.tagEl)return;
        b.tagEl.style.transform='translate('+f(b.lx)+'px,'+f(b.ly)+'px)';
        b.tagEl.style.opacity=b.la<.999?f(b.la):'';b.tagEl.style.pointerEvents=b.la<.6?'none':'';
        if(b.la<=0)return;
        const ly=b.ly+b.nh,x1=b.lx,x2=b.lx+b.tw,kx=Math.abs(x1-b.x)<Math.abs(x2-b.x)?x1:x2,fx=kx===x1?x2:x1;
        const dx=kx-b.x,dy=ly-b.y,n=Math.hypot(dx,dy)||1,ex=b.x+dx/n*(b.rr+1.5),ey=b.y+dy/n*(b.rr+1.5),on=b===focus;
        ctx.beginPath();ctx.moveTo(ex,ey);ctx.lineTo(kx,ly);ctx.lineTo(fx,ly);
        ctx.strokeStyle='rgba('+(on?IVORY:GOLD)+','+((on?1:.8)*b.la).toFixed(3)+')';ctx.lineWidth=on?1.3:1;ctx.stroke();
        ctx.fillStyle='rgba('+IVORY+','+b.la.toFixed(3)+')';ctx.beginPath();ctx.arc(ex,ey,2,0,TAU);ctx.fill();
      });
    }
    /* the body the strip is reading out is held in brackets */
    if(focus&&arr>1.2&&!going){
      const b=focus,q=b.rr+7,t=Math.max(4,q*.34),a=(hot?1:.6)*seg(arr,1.2,1.5);
      ctx.beginPath();
      [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(c=>{ctx.moveTo(b.x+c[0]*q,b.y+c[1]*(q-t));ctx.lineTo(b.x+c[0]*q,b.y+c[1]*q);ctx.lineTo(b.x+c[0]*(q-t),b.y+c[1]*q);});
      ctx.strokeStyle='rgba('+IVORY+','+a.toFixed(3)+')';ctx.lineWidth=1.3;ctx.stroke();
    }
    /* choosing a body: a reticle closes on it and blinks, and then its picture opens */
    if(going){
      const b=going.b,tg=(performance.now()-going.t0)/1000,k=lerp(3.6,1,easeOut(seg(tg,0,.3))),q=(b.rr+11)*k,a=seg(tg,0,.12)*((tg>.3&&tg<.56&&(Math.floor((tg-.3)/.065)%2))?.15:1);
      ctx.strokeStyle='rgba('+IVORY+','+a.toFixed(3)+')';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(b.x,b.y,q,0,TAU);
      [[1,0],[-1,0],[0,1],[0,-1]].forEach(c=>{ctx.moveTo(b.x+c[0]*(q+5),b.y+c[1]*(q+5));ctx.lineTo(b.x+c[0]*(q+15),b.y+c[1]*(q+15));});ctx.stroke();
    }
    /* which way is which: three short axes that turn with the view */
    const gx=small?30:48,gy=H-(small?30:46),gl=small?14:20,ax=[[1,0,0,'X'],[0,1,0,'Y'],[0,0,1,'Z']];
    ctx.font=(small?10:11)+"px 'Barlow Semi Condensed','Arial Narrow',Arial,sans-serif";ctx.textAlign='center';ctx.textBaseline='middle';
    ax.forEach(v=>{
      const x1=v[0]*cyw+v[2]*syw,z1=-v[0]*syw+v[2]*cyw,sy=z1*se-v[1]*ce,px=x1*cl-sy*sl,py=x1*sl+sy*cl;
      ctx.strokeStyle='rgba('+GOLD+','+(.75*fade).toFixed(3)+')';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(gx,gy);ctx.lineTo(gx+px*gl,gy+py*gl);ctx.stroke();
      ctx.fillStyle='rgba('+GOLD+','+(.8*fade).toFixed(3)+')';ctx.fillText(v[3],gx+px*(gl+8),gy+py*(gl+8));
    });
    const deg=x=>Math.round(x*180/Math.PI),now=('00'+((deg(yawNow)%360+360)%360)).slice(-3)+'° · '+('0'+deg(elv)).slice(-2)+'°';
    if(now!==azel){azel=now;cTR.textContent='Az '+now.replace(' · ',' · El ');}
    stampAt();
  }

  /* ── where the names go ──
     Each name tries its four slants at four lengths and takes the place where it lies over no
     other name, no body and no corner of the chart; it keeps the place it has unless another is
     clearly better, and glides to a new one. */
  let dtNow=0;
  const ov=(a,b)=>{const w=Math.min(a[2],b[2])-Math.max(a[0],b[0]),h=Math.min(a[3],b[3])-Math.max(a[1],b[1]);return w>0&&h>0?w*h:0;};
  const inside=(x,y,q)=>x>q[0]&&x<q[2]&&y>q[1]&&y<q[3];
  function place(dt,snap){
    if(small||!bodies.length)return;
    const list=[fin].concat(bodies.filter(b=>b.kind==='detail'),[star],bodies.filter(b=>b.kind==='ref'||b.kind==='stage')).filter(b=>b.tagEl&&!b.hid);
    const lens=list.length>9?LEN.concat([134]):LEN,nc=lens.length*4;
    const discs=bodies.map(b=>[b.x-b.rr-5,b.y-b.rr-5,b.x+b.rr+5,b.y+b.rr+5]);
    /* a name's place for one of its slants and lengths: where its words start, and the room it takes */
    const at=(b,c)=>{const dx=c&1?1:-1,dy=c&2?1:-1,k=(b.rr+lens[c>>2])*.7071,kx=b.x+dx*k,ky=b.y+dy*k,tx=dx>0?kx:kx-b.tw,ty=ky-b.nh;return [tx,ty,[tx-7,ty-5,tx+b.tw+7,ty+b.th+5],kx,ky,dx,dy];};
    const cost=(b,c,p)=>{
      const R=p[2],L=lens[c>>2];
      let v=L*.06+(c===b.was?0:22);
      const out=Math.max(0,6-R[0])+Math.max(0,6-R[1])+Math.max(0,R[2]-(W-6))+Math.max(0,R[3]-(H-6));
      if(out>0)v+=600+out*8;
      for(let i=0;i<list.length;i++){
        const o=list[i];if(o===b||!o.box)continue;
        v+=ov(R,o.box)*.06;
        /* an arm should not run through another name, nor another's arm through this one */
        for(let t=.35;t<1;t+=.3){if(inside(b.x+(p[3]-b.x)*t,b.y+(p[4]-b.y)*t,o.box))v+=30;if(inside(o.x+(o.knee[0]-o.x)*t,o.y+(o.knee[1]-o.y)*t,R))v+=30;}
      }
      for(let i=0;i<discs.length;i++)if(bodies[i]!==b)v+=ov(R,discs[i])*.05;
      const own=b.rr+(b===fin?9:2);v+=ov([p[0],p[1],p[0]+b.tw,p[1]+b.th],[b.x-own,b.y-own,b.x+own,b.y+own])*.05;      // nor over its own body and the brackets that hold it
      for(let i=0;i<zones.length;i++)v+=ov(R,zones[i])*.05;
      if(b!==star){if(p[5]*(b.x-star.x)+p[6]*(b.y-star.y)<0)v+=b===fin?16:9;}else if(c&3)v+=4;      // away from the star; the star's own name up and to the left
      if(b===fin&&!(p[5]>0&&p[6]<0))v+=3;
      return v;
    };
    list.forEach(b=>{b.was=b.cand;b.box=null;});
    /* once through in order of importance, each name seeing only those already placed; then twice more, each seeing all the others */
    for(let pass=0;pass<3;pass++){
      list.forEach(b=>{
        let best=0,bc=1e12,bp=null;
        for(let c=0;c<nc;c++){const p=at(b,c),v=cost(b,c,p);if(v<bc){bc=v;best=c;bp=p;}}
        b.cand=best;b.box=bp[2];b.knee=[bp[3],bp[4]];b.gx=bp[0];b.gy=bp[1];
      });
    }
    list.forEach(b=>{if(snap||reduce){b.lx=b.gx;b.ly=b.gy;}else{const k=Math.min(1,dt*10);b.lx+=(b.gx-b.lx)*k;b.ly+=(b.gy-b.ly)*k;}});
  }

  /* ── the postage stamp: a small flat picture of what the body holds, beside its name ── */
  let stampFor=null;
  function stampAt(){
    const b=small?null:(hot||(sel!==fin?sel:null)),show=!!(b&&b.tagEl&&b.la>.9&&!going&&arr>1.3);
    if(show&&stampFor!==b){stampFor=b;stampImg.src=b.thumb;}
    stamp.classList.toggle('on',show);
    if(!show)return;
    const sw=stamp.offsetWidth,sh=stamp.offsetHeight,up=b.cand<0?true:!(b.cand&2),right=b.cand<0?true:!!(b.cand&1);
    let x=right?b.lx:b.lx+b.tw-sw,y=up?b.ly-sh-8:b.ly+b.th+8;
    if(y<6||y+sh>H-6){y=clamp(b.ly+b.nh-sh/2,6,H-sh-6);x=right?b.lx+b.tw+10:b.lx-sw-10;}
    stamp.style.transform='translate('+f(clamp(x,6,W-sw-6))+'px,'+f(y)+'px)';
  }

  /* ── the strip: the picture being read out, and the work's label beside it ── */
  function readout(){
    const b=hot||sel||fin;if(!b||!work)return;
    if(shotImg.getAttribute('src')!==b.thumb)shotImg.src=b.thumb;
    shot.setAttribute('aria-label','Open the picture: '+b.say);
    if(b===fin){
      const nr=work.refs.length,np=work.process.length,nd=(work.details||[]).length;
      rk.textContent=b.name+' · '+work.id;rd.textContent=work.alt;
      rs.textContent=[nr?plural(nr,'reference'):'',np?plural(np,'stage')+' in progress':'',nd?plural(nd,'close view'):''].filter(Boolean).join(' · ')||'No reference or in-progress pictures have been added yet.';
    }else{rk.textContent=b.name+(b.tag?' · '+b.tag:'');rd.textContent=b.cap;rs.textContent=b.alt&&b.alt!==b.cap?'It shows: '+b.alt.charAt(0).toLowerCase()+b.alt.slice(1)+'.':'';}
    const at=walk.indexOf(hot||sel);pos.textContent=at<0?'':(at+1)+' of '+walk.length;
    bodies.forEach(o=>{if(o.tagEl)o.tagEl.classList.toggle('on',o===b&&(o===hot||o!==fin));});
  }
  function setHot(b){
    if(b===hot)return;hot=b;view.classList.toggle('aim',!!b);readout();kick();
  }
  function step(d){
    if(walk.length<2)return;
    const at=Math.max(0,walk.indexOf(sel));sel=walk[(at+d+walk.length)%walk.length];hot=null;readout();kick();
  }
  /* a mouse opens at once; a finger first chooses, so the stamp and the strip can be read, and opens at the second touch */
  function choose(b){
    if(!b||!b.p||going||(!reduce&&arr<1.1))return;
    if((touchLast||small)&&sel!==b){sel=b;hot=null;readout();kick();return;}
    open(b);
  }
  function open(b){
    if(!b||!b.p||going)return;
    sel=b;readout();
    const show=()=>{
      const dlg=V.zoom(b.src,b.alt,b===fin?work.title+' · '+work.id:b.name+(b.tag?' · '+b.tag:'')+' · '+work.id);
      const done=()=>{view.classList.remove('going');going=null;if(!touchLast&&!small){sel=fin;readout();}kick();};      // with a mouse the strip goes back to the work; under a finger the picture just seen stays chosen
      if(dlg&&dlg.addEventListener)dlg.addEventListener('close',done,{once:true});else done();
    };
    if(reduce||host.offsetParent===null){show();return;}
    going={b:b,t0:performance.now()};
    setTimeout(()=>{if(!going)return;view.style.transformOrigin=f(b.x)+'px '+f(b.y)+'px';view.classList.add('going');},400);
    setTimeout(()=>{if(going)show();},660);
    kick();
  }

  /* ── pointing, choosing and taking hold ── */
  function pick(ev){
    const g=view.getBoundingClientRect(),px=ev.clientX-g.left,py=ev.clientY-g.top;let best=null,bd=1e9;
    bodies.forEach(b=>{if(!b.p||b.hid)return;const d=Math.hypot(b.x-px,b.y-py);if(d<=Math.max(b.rr+9,small?26:20)&&d-b.rr<bd){bd=d-b.rr;best=b;}});
    return best;
  }
  view.addEventListener('pointerdown',ev=>{
    touchLast=ev.pointerType==='touch';
    if(ev.button||small||going||(!reduce&&arr<1.2)||ev.target.closest('.sys-tag,.sys-reset')||pick(ev))return;
    drag={id:ev.pointerId,x:ev.clientX,y:ev.clientY,on:false,held:!touchLast};
    clearTimeout(dragTimer);
    if(touchLast)dragTimer=setTimeout(()=>{if(drag)drag.held=true;},300);
  });
  view.addEventListener('pointermove',ev=>{
    if(drag&&ev.pointerId===drag.id){
      const dx=ev.clientX-drag.x,dy=ev.clientY-drag.y;
      if(!drag.on){
        if(!drag.held){
          if(Math.hypot(dx,dy)<=9)return;
          clearTimeout(dragTimer);
          if(Math.abs(dx)<1.3*Math.abs(dy)){drag=null;return;}        // a stroke up or down: the page scrolls
          drag.held=true;
        }
        if(Math.hypot(dx,dy)<4)return;
        drag.on=true;view.classList.add('turning');resetting=null;
        try{view.setPointerCapture(ev.pointerId);}catch(e){}
      }
      drag.x=ev.clientX;drag.y=ev.clientY;
      yawU+=dx*.006;elv=clamp(elv+dy*.004,.1,elvMax);resetBtn.hidden=false;kick();
      return;
    }
    if(ev.pointerType==='touch'||ev.target.closest('.sys-tag,.sys-reset'))return;
    setHot(pick(ev));
  });
  const endDrag=()=>{clearTimeout(dragTimer);if(drag&&drag.on)letGo=Date.now();drag=null;view.classList.remove('turning');};
  view.addEventListener('pointerup',endDrag);view.addEventListener('pointercancel',endDrag);
  view.addEventListener('pointerleave',ev=>{if(ev.pointerType!=='touch'&&!drag)setHot(null);});
  view.addEventListener('touchmove',ev=>{if(drag&&drag.held&&ev.cancelable)ev.preventDefault();},{passive:false});
  view.addEventListener('click',ev=>{
    if(ev.target.closest('.sys-tag,.sys-reset'))return;
    if(Date.now()-letGo<350)return;                                   // letting go after a turn is not a choice
    const b=pick(ev);
    if(b)choose(b);else if(sel!==fin){sel=fin;readout();kick();}                // the empty chart lets go of a chosen picture
  });
  resetBtn.addEventListener('click',()=>{
    let y=yawU%TAU;if(y>Math.PI)y-=TAU;if(y<-Math.PI)y+=TAU;
    resetting={y:y,e:elv,t0:performance.now()};resetBtn.hidden=true;kick();
  });
  shot.addEventListener('click',()=>open(hot||sel||fin));
  openBtn.addEventListener('click',()=>open(sel||fin));
  prev.addEventListener('click',()=>step(-1));next.addEventListener('click',()=>step(1));

  /* ── the clock ── */
  function frame(now){
    raf=0;
    if(!work||host.offsetParent===null)return;                         // put away: it rests until it is woken
    if(!W||!H){fit();if(!W||!H)return;place(0,true);}
    const dt=Math.min(.1,(now-last)/1000)||0;last=now;dtNow=dt;
    arr=reduce?9:(now-born)/1000;
    const live=!reduce&&!small;
    if(resetting){
      const u=reduce?1:seg((now-resetting.t0)/1000,0,.5),e=smooth(u);yawU=resetting.y*(1-e);elv=lerp(resetting.e,elv0,e);
      if(u>=1){resetting=null;yawU=0;elv=elv0;}
    }
    speed+=(((hot||drag||going||(sel!==fin))?0:1)*seg(arr,1.1,2)-speed)*Math.min(1,dt*5);
    if(live&&!still)clock+=dt*speed;
    if(!reduce)tw+=dt;
    const g=view.getBoundingClientRect();
    if(g.bottom>0&&g.top<innerHeight)draw();
    if(live||arr<2.2||going||resetting||drag)raf=requestAnimationFrame(frame);
  }
  function kick(){if(!raf){last=performance.now();raf=requestAnimationFrame(frame);}}
  let rz=0,lw=0,lh=0;
  const refit=()=>{if(!work||host.offsetParent===null)return;if(view.clientWidth===lw&&view.clientHeight===lh)return;lw=view.clientWidth;lh=view.clientHeight;fit();place(0,true);kick();};
  addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(refit,140);});
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{if(work&&host.offsetParent!==null){measure();place(0,true);kick();}});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)kick();});

  return {set:set,wake:function(){refit();kick();},count:function(){return bodies.length;}};
}
root.VaultSystem={mount:mount};
})(window);
