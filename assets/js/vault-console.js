/* Chrysanthemum Vault: the console on the galaxy's first page.

   The flower carries no names. Every work has a star of its own on it, seated on a petal and
   kept there from visit to visit, so each theme is a fixed constellation: the same points
   answer every time the theme is called. The themes stand beside the flower in two banks,
   each written as a name with its count over a line and its number under it.

   Resting on a bank lights that sector's stars and eases the flower to a stop. Pressing the
   bank keeps it lit. With a sector lit, a reticle closes on the lit star nearest the pointer;
   choosing any lit star, pressing the bank again, or touching the flower goes in. Every star
   of a constellation leads to the same place: the sector's chart, where each work is a star
   of its own.

   Going in is a hexagon: the chosen star is locked, a hexagonal aperture opens from it, the
   view passes through and the sector's chart is on the other side. The hexagon is a cube
   seen from its corner, the same cube of space that closes on a system further in. For the
   sector behind the door (Classified) the aperture stops half open and asks a visitor's age
   before anything of that sector is fetched.

   While the bloom opens, a point of light leaves the heart of the flower for every star and
   settles on its petal as the petal comes out, and the banks come on one at a time in no
   set order, as a console does when it is switched on.

   Use:  const con = VaultConsole.mount({...});   see mount() below for what it is given.
         VaultConsole.gate({...}) is the hexagon on its own, for a page reached by its address.
   Needs assets/js/vault.js and assets/js/chrysanthemum-bloom.js. */
(function(root){
'use strict';
const V=root.Vault,el=V.el;
const TAU=Math.PI*2;
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse=matchMedia('(pointer:coarse)').matches;
const clamp=(x,a,b)=>x<a?a:x>b?b:x,smooth=x=>x*x*(3-2*x),easeOut=x=>1-Math.pow(1-x,3),easeIn=x=>x*x*x,lerp=(a,b,t)=>a+(b-a)*t;
const FONT="'Barlow Semi Condensed','Arial Narrow',Arial,sans-serif";
const GOLD='255,243,207',RED='255,150,125';
function hash(str,salt){let h=2166136261^(salt||0);for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
const gcd=(a,b)=>b?gcd(b,a%b):a;

/* ───────── FIXED CONSTELLATIONS ─────────
   The places a star may take are the same on every screen: four along each long outer floret
   (its tip, and three stations down its length) and two on each short floret of the centre.
   Works are seated in the order of their catalogue numbers, so a work added later takes a
   free place and moves nobody. Each work's number decides where it looks first; of the first
   few free places it finds, it takes the one furthest from the stars already in its own
   constellations, so a theme's stars spread over the whole flower instead of bunching. */
function seat(bloom,list){
  const P=[];
  for(let i=0;i<bloom.count;i++){
    const far=bloom.far(i);
    (bloom.floret(i).outer?[1,.76,.52,.3]:[.92,.5]).forEach(q=>{const s=q*far,p=bloom.flat(i,s);P.push({i:i,s:s,x:p[0],y:p[1]});});
  }
  const M=P.length,taken=new Uint8Array(M),stars=[],by={};
  list.forEach(o=>{
    const start=hash(o.key,11)%M;let step=1+hash(o.key,29)%(M-1);while(gcd(step,M)>1)step++;
    let best=-1;
    for(let d=.04,relax=0;relax<10&&best<0;relax++,d*=.86){      // a crowded flower lets its stars stand a little closer
      let found=0,bs=-1;
      for(let k=0;k<M&&found<7;k++){
        const j=(start+k*step)%M;if(taken[j])continue;
        const p=P[j];let ok=true;
        for(let q=0;q<stars.length;q++){if(Math.hypot(stars[q].fx-p.x,stars[q].fy-p.y)<d){ok=false;break;}}
        if(!ok)continue;
        found++;
        let near=9;
        o.themes.forEach(th=>(by[th]||[]).forEach(t=>{near=Math.min(near,Math.hypot(t.fx-p.x,t.fy-p.y));}));
        if(near>bs){bs=near;best=j;}
      }
    }
    if(best<0)return;
    taken[best]=1;
    const p=P[best],h=hash(o.key,3);
    const st={key:o.key,themes:o.themes,red:!!o.red,i:p.i,s:p.s,fx:p.x,fy:p.y,x:0,y:0,lit:0,landed:0,out:false,
      ph:(h%1000)/1000,tw:.7+((h>>>10)%1000)/1000*.9,wait:.02+((h>>>20)%1000)/1000*.1};
    stars.push(st);o.themes.forEach(th=>{(by[th]=by[th]||[]).push(st);});
  });
  return stars;
}

/* a soft round glow, drawn once and stamped for every lit star */
function sprite(rgb){
  const s=document.createElement('canvas');s.width=s.height=96;
  const c=s.getContext('2d'),g=c.createRadialGradient(48,48,0,48,48,48);
  g.addColorStop(0,'rgba('+rgb+',.95)');g.addColorStop(.16,'rgba('+rgb+',.5)');g.addColorStop(.45,'rgba('+rgb+',.14)');g.addColorStop(1,'rgba('+rgb+',0)');
  c.fillStyle=g;c.fillRect(0,0,96,96);return s;
}

/* ───────── THE HEXAGON ─────────
   o.from      where it opens from, in the window ([x,y]); without it, the middle of the window
   o.lines     what is written in it: [small line above, the name, small line below]
   o.red       the door's colours
   o.door      true if the aperture must stop and ask a visitor's age
   o.ready(fn) a step to finish before passing through (fetching what lies beyond); calls fn(ok)
   o.leave()   called as the view starts through the aperture, for the page to send its own picture away
   o.through() called when the view is through: the page changes here
   o.after()   called once the hexagon has gone
   o.back()    called if the visitor turns back at the door */
let gateOpen=false;
function gate(o){
  if(gateOpen)return;gateOpen=true;
  const host=el('div',{class:'hexgate'+(o.red?' red':'')}),cv=el('canvas',{'aria-hidden':'true'});
  host.appendChild(cv);document.body.appendChild(host);
  const c=cv.getContext('2d'),tone=o.red?RED:GOLD;
  let W=0,H=0,dpr=1;
  function fit(){W=innerWidth;H=innerHeight;dpr=Math.min(devicePixelRatio||1,2);cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);}
  fit();addEventListener('resize',fit);
  const from=o.from||[W/2,H/2];
  /* fine dust beyond the aperture: still while the door is asked at, streaming past on the way through */
  const dust=[];let sd=hash(o.lines[1]||'x',5)||7;const rnd=()=>{sd=(sd*16807)%2147483647;return (sd-1)/2147483646;};
  for(let i=0;i<150;i++)dust.push({a:rnd()*TAU,r:.06+.94*Math.sqrt(rnd()),z:.35+rnd()*.65,pale:rnd()<.3});
  const st={p1:reduce?1:0,p2:0,fade:1,door:0};
  function draw(){
    c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,W,H);
    const e1=easeOut(st.p1),e2=easeIn(st.p2),big=Math.hypot(W,H)*.75;
    const R1=Math.min(W*.42,H*.36),R=lerp(lerp(9,R1,e1),big*1.5,e2);
    const cx=lerp(from[0],W/2,e1),cy=lerp(from[1],H*.49,e1),rot=(1-e1)*-.5236;
    const pt=k=>{const a=rot+k*Math.PI/3;return [cx+R*Math.cos(a),cy+R*Math.sin(a)];};
    const hex=()=>{c.beginPath();for(let k=0;k<6;k++){const p=pt(k);k?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]);}c.closePath();};
    /* outside the aperture the page darkens a little; inside it is space */
    c.fillStyle='rgba(5,6,8,'+(.5*e1*(1-e2)).toFixed(3)+')';c.fillRect(0,0,W,H);
    hex();c.fillStyle='rgba(5,6,8,'+Math.min(1,.2+.78*e1+.3*e2).toFixed(3)+')';c.fill();
    c.save();hex();c.clip();
    const flow=1+e2*5.5;
    for(let i=0;i<dust.length;i++){
      const d=dust[i],rr=d.r*R1*flow*(.6+.4*d.z),x=cx+rr*Math.cos(d.a),y=cy+rr*Math.sin(d.a),al=(.16+.5*d.z)*e1;
      c.strokeStyle=c.fillStyle=(d.pale?'rgba(255,244,214,':'rgba(214,170,80,')+al.toFixed(3)+')';
      if(e2>.02){const r0=d.r*R1*(1+Math.max(0,e2-.16)*5.5)*(.6+.4*d.z);c.lineWidth=.6+d.z*.7;c.beginPath();c.moveTo(cx+r0*Math.cos(d.a),cy+r0*Math.sin(d.a));c.lineTo(x,y);c.stroke();}
      else{const z=.5+d.z*.7;c.fillRect(x-z,y-z,2*z,2*z);}
    }
    c.restore();
    /* the cube seen from its corner: its outline is the hexagon, and three of its edges meet in the middle */
    const lineA=Math.min(1,.5+e1)*(1-e2*.85);
    c.lineJoin='round';c.shadowColor='rgba('+tone+',.7)';c.shadowBlur=14;
    c.strokeStyle='rgba('+tone+','+lineA.toFixed(3)+')';c.lineWidth=1.8;hex();c.stroke();
    c.shadowBlur=0;
    const open=smooth(clamp((st.p1-.55)/.45,0,1)),keep=lerp(0,.58,open);   // the edges draw back from the middle as the name is written there
    c.strokeStyle='rgba('+tone+','+(.42*lineA).toFixed(3)+')';c.lineWidth=1;
    c.beginPath();
    for(let k=0;k<6;k+=2){const p=pt(k);c.moveTo(lerp(cx,p[0],keep),lerp(cy,p[1],keep));c.lineTo(p[0],p[1]);}
    c.stroke();
    /* what is written in the aperture; it gives way to the door's own words */
    const ta=open*(1-clamp(st.p2/.4,0,1))*(1-st.door);
    if(ta>.01){
      const sc=1+e2*.7,L=o.lines,big2=clamp(R1*.19,26,50);
      c.save();c.translate(cx,cy);c.scale(sc,sc);c.textAlign='center';c.textBaseline='middle';
      /* a long name is written smaller, so it never crosses the sides of the aperture */
      const put=(txt,y,size,col,ls)=>{
        if(!txt)return;txt=String(txt).toUpperCase();
        const set=()=>{c.font='400 '+size.toFixed(1)+'px '+FONT;try{c.letterSpacing=ls.toFixed(1)+'px';}catch(e){}};
        set();const w=c.measureText(txt).width,room=1.5*R1;
        if(w>room){const k=room/w;size*=k;ls*=k;set();}
        c.fillStyle=col;c.fillText(txt,ls/2,y);
      };
      put(L[0],-big2*1.02,clamp(R1*.062,13,17),'rgba('+(o.red?'239,143,120':'232,201,122')+','+ta.toFixed(3)+')',5);
      put(L[1],0,big2,'rgba('+(o.red?'255,217,207':'255,246,216')+','+ta.toFixed(3)+')',big2*.12);
      put(L[2],big2*1.0,clamp(R1*.062,13,17),'rgba(168,150,106,'+ta.toFixed(3)+')',4);
      c.restore();
    }
    cv.style.opacity=st.fade.toFixed(3);
  }
  function run(key,from0,to,ms,ease,then){
    if(reduce||ms<=0){st[key]=to;draw();then&&then();return;}
    const t0=performance.now();
    (function go(now){const u=clamp((now-t0)/ms,0,1);st[key]=lerp(from0,to,ease?ease(u):u);draw();if(u<1)requestAnimationFrame(go);else then&&then();})(t0);
  }
  function close(){removeEventListener('resize',fit);host.remove();gateOpen=false;}
  function pass(){
    const go=()=>{
      if(o.leave)o.leave();
      run('p2',0,1,reduce?0:520,null,()=>{
        o.through();
        run('fade',1,0,reduce?0:300,null,()=>{close();o.after&&o.after();});
      });
    };
    if(o.ready)o.ready(ok=>{if(ok)go();else turnBack();});else go();
  }
  function turnBack(){
    run('p1',st.p1,0,reduce?0:300,null,()=>{close();o.back&&o.back();});
  }
  function askAge(){
    const enter=el('button',{type:'button',class:'btn solid'},'I am 18 or older · Enter'),back=el('button',{type:'button',class:'btn'},'Back to the galaxy');
    const box=el('div',{class:'hexdoor',role:'dialog','aria-modal':'true','aria-labelledby':'hexdoor-h',tabindex:'-1'},[
      el('p',{class:'hd-k'},'Sector 12,000 · Classified'),
      el('h2',{id:'hexdoor-h'},'Adults only'),
      el('p',{},'This sector holds sexually explicit artwork: paintings and drawings of the male nude, many showing arousal. It is part of an artist’s catalogue and is meant for adults.'),
      el('p',{},'Enter only if you are 18 or older and wish to see it.'),
      el('div',{class:'hd-btns'},[enter,back])]);
    host.appendChild(box);
    const was=document.activeElement;
    run('door',0,1,reduce?0:200,null,null);
    requestAnimationFrame(()=>{box.classList.add('on');box.focus({preventScroll:true});});
    const keys=ev=>{
      if(ev.key==='Escape'){ev.preventDefault();ev.stopPropagation();leave(false);}
      else if(ev.key==='Tab'){
        const a=document.activeElement;
        if(ev.shiftKey&&(a===enter||a===box)){ev.preventDefault();back.focus();}
        else if(!ev.shiftKey&&a===back){ev.preventDefault();enter.focus();}
      }
    };
    document.addEventListener('keydown',keys,true);
    let left=false;
    function leave(yes){
      if(left)return;left=true;
      document.removeEventListener('keydown',keys,true);box.classList.remove('on');
      setTimeout(()=>box.remove(),220);
      if(yes){try{sessionStorage.setItem('cv18','1');}catch(e){}run('door',1,0,reduce?0:160,null,pass);}
      else{if(was&&was.focus)try{was.focus({preventScroll:true});}catch(e){}turnBack();}
    }
    enter.addEventListener('click',()=>leave(true));back.addEventListener('click',()=>leave(false));
  }
  draw();
  run('p1',st.p1,1,reduce?0:430,null,()=>{if(o.door)askAge();else if(reduce)pass();else setTimeout(pass,90);});
}

/* ───────── THE CONSOLE ─────────
   o.root      the element that holds the banks, the readout and the stage
   o.stage     the stage: the flower's canvas and, over it, the stars' canvas (o.stars)
   o.bloom     the flower (ChrysanthemumBloom.mount's answer)
   o.banks     [left, right]: the two elements the sectors are listed in
   o.sectors   [{key,num,name,count,red,say,href,door(),ready(fn)}] in the order they are listed
   o.works     [{key,themes,red}] every star to seat, in catalogue order
   o.read      [line one, line two]: the readout
   o.release   the button that lets a pressed sector go
   o.watched   true if the bloom's opening is being played in full
   o.enter(key)      the page's own move into a sector, made when the view is through the hexagon */
function mount(o){
  const rootEl=o.root,stage=o.stage,cv=o.stars,c=cv.getContext('2d'),bloom=o.bloom;
  const by={};o.sectors.forEach(t=>{by[t.key]=t;t.plain=t.name.replace(/\u00a0/g,' ');});
  const glow={g:sprite(GOLD),r:sprite(RED)};
  let stars=null,W=0,H=0,dpr=1;
  let soft=null,locked=null,cur=null;       // the sector the pointer rests on, the one pressed, and the one now lit
  let ptr=null,target=null,targetAt=0;      // the pointer over the flower, and the lit star nearest it
  let going=false,lockAt=0;                 // a sector being entered, and since when its star was locked
  let live=false,watch=!!o.watched&&!reduce,bootAt=0,lastT=-1,lastAct=0,inside=false;
  let last=0,hooked=0,raf=0,dim=0,nudged=-1e9;
  let away=false;                           // the page is showing the series instead: the sectors' console keeps quiet until it is back

  function fit(){W=cv.clientWidth;H=cv.clientHeight;dpr=Math.min(root.devicePixelRatio||1,2);cv.width=Math.max(1,Math.round(W*dpr));cv.height=Math.max(1,Math.round(H*dpr));}
  fit();if(root.ResizeObserver)new ResizeObserver(()=>{fit();kick();}).observe(cv);else addEventListener('resize',()=>{fit();kick();});

  /* ── the banks ── */
  const items=o.sectors.map((t,n)=>{
    const a=el('a',{class:'bk'+(t.red?' classified':''),href:t.href,'aria-label':t.say},[
      el('span',{class:'bn'},[t.name,'\u00a0',el('span',{class:'bc'},'['+t.count+']')]),
      el('span',{class:'bs'},[el('span',{class:'bnum'},t.num?V.code(t.num):'·'),el('span',{class:'bgo','aria-hidden':'true'},'Enter')])]);
    const it={t:t,a:a,lit:false,at:0};
    let wait=0;
    /* Resting on a bank lights it at once when nothing is lit. With a sector already lit, a
       pointer that is only crossing this bank on its way to the flower must not change it:
       crossing takes longer to count than moving down the bank from one name to the next. */
    a.addEventListener('pointerenter',ev=>{
      if(ev.pointerType==='touch'||!it.lit)return;
      clearTimeout(wait);
      wait=setTimeout(()=>rest(t.key),!cur||cur===t.key?20:heading(ev)?340:locked?130:50);
    });
    a.addEventListener('pointerleave',ev=>{clearTimeout(wait);if(ev.pointerType!=='touch'&&locked&&soft===t.key)drop(160);});
    a.addEventListener('focus',()=>{let seen=true;try{seen=a.matches(':focus-visible');}catch(e){}if(seen&&it.lit)rest(t.key);});
    a.addEventListener('blur',()=>{if(soft===t.key&&!inside)drop(120);});
    a.addEventListener('click',ev=>{
      if(ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.button)return;      // a new tab or window: the link's own address serves
      ev.preventDefault();
      if(going||!it.lit)return;
      touch();
      if(ev.detail===0||locked===t.key)enter(t.key,null);            // the keyboard, or a second press: straight in
      else press(t.key);
    });
    o.banks[(t.num&&t.num<=7000)?0:1].appendChild(a);
    return it;
  });
  function shuffle(){
    const ord=items.map((_,i)=>i);
    for(let i=ord.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1)),x=ord[i];ord[i]=ord[j];ord[j]=x;}
    /* watched, the banks come on across the seconds in which the petals are unfolding; found open, at once */
    ord.forEach((n,k)=>{items[n].at=watch?4.3+k*(3.1/Math.max(1,items.length-1)):k*42+60;items[n].lit=false;items[n].a.classList.remove('lit');});
    live=false;bootAt=performance.now();rootEl.classList.add('booting');rootEl.classList.toggle('dark',watch);
  }

  /* is the pointer on its way to the flower? Judged from how it has moved over the last few moments. */
  const trail=[];
  rootEl.addEventListener('pointermove',ev=>{if(ev.pointerType==='touch')return;const now=performance.now();trail.push([ev.clientX,ev.clientY,now]);while(trail.length>2&&now-trail[0][2]>110)trail.shift();});
  function heading(ev){
    if(trail.length<2)return false;
    const a=trail[0],b=trail[trail.length-1],dt=(b[2]-a[2])/1000;if(dt<=0)return false;
    const vx=(b[0]-a[0])/dt,vy=(b[1]-a[1])/dt,sp=Math.hypot(vx,vy);if(sp<90)return false;
    const r=stage.getBoundingClientRect(),dx=r.left+r.width/2-ev.clientX,dy=r.top+r.height/2-ev.clientY,d=Math.hypot(dx,dy)||1;
    return (vx*dx+vy*dy)/(sp*d)>.55;
  }

  /* ── which sector is lit ── */
  let dropT=0;
  function touch(){lastAct=performance.now();}
  function rest(key){clearTimeout(dropT);if(going||soft===key)return;soft=key;touch();apply();}
  function drop(ms){clearTimeout(dropT);dropT=setTimeout(()=>{if(soft){soft=null;apply();}},ms||0);}
  function press(key){clearTimeout(dropT);locked=key;soft=null;touch();apply();ping=performance.now();}
  function release(){clearTimeout(dropT);if(going)return;soft=null;locked=null;apply();}
  let ping=0;
  function apply(){
    const was=cur;cur=soft||locked;
    items.forEach(it=>{it.a.classList.toggle('on',it.t.key===cur);it.a.classList.toggle('locked',it.t.key===locked&&it.t.key===cur);
      if(it.t.key===cur)it.a.setAttribute('aria-current','true');else it.a.removeAttribute('aria-current');});
    rootEl.classList.toggle('acquired',!!cur);rootEl.classList.toggle('red',!!cur&&!!by[cur].red);
    bloom.hold(!!cur);
    if(cur!==was){target=null;}
    o.release.hidden=!locked||going;
    say();kick();
  }
  function say(){
    if(away)return;
    let a,b;
    if(!live){a='Vault console';b='Coming online';}
    else if(going&&by[locked]){const t=by[locked];a='Entering '+(t.num?'sector '+V.code(t.num):t.plain);b=t.num?t.plain:'';}
    else if(cur){
      const t=by[cur];
      a=(t.num?'Sector '+V.code(t.num)+' · ':'')+t.plain+' · '+V.plural(t.count,'work')+(t.red?' · Adults only':'');
      b=target?'Target lock · select to enter':(locked===cur?(coarse?'Touch the flower, or press again, to enter':'Select any lit star, or press again, to enter'):'Select any lit star to enter');
    }else{a='Galactic overview';b=performance.now()-nudged<2600?'Choose a sector first':'Choose a sector';}
    if(o.read[0].textContent!==a)o.read[0].textContent=a;
    if(o.read[1].textContent!==b)o.read[1].textContent=b;
  }

  /* ── going in ── */
  function nearest(x,y){
    let best=null,bd=1e9;
    for(let i=0;i<stars.length;i++){const s=stars[i];if(s.themes.indexOf(cur)<0)continue;const d=Math.hypot(s.x-x,s.y-y);if(d<bd){bd=d;best=s;}}
    return best;
  }
  function enter(key,st){
    if(going||!stars||!by[key])return;
    clearTimeout(dropT);locked=key;soft=null;
    apply();
    /* without a star chosen, in through the reticle's star, or the lit one nearest the heart of the flower */
    if(!st)st=target&&target.themes.indexOf(key)>=0?target:nearest(bloom.centre()[0],bloom.centre()[1]);
    going=true;lockAt=performance.now();
    if(target!==st){target=st;targetAt=lockAt;}                     // under a finger there was no reticle yet: it closes on the star now
    o.release.hidden=true;say();kick();
    const t=by[key],r=cv.getBoundingClientRect(),at=st?[st.x,st.y]:[W/2,H/2];
    const done=()=>{going=false;};
    const open=()=>gate({from:[r.left+at[0],r.top+at[1]],red:t.red,
      lines:[t.num?'Sector '+V.code(t.num):'Sector',t.plain,V.plural(t.count,'work')+(t.red?' · Adults only':'')],
      door:!!(t.door&&t.door()),ready:t.ready,
      leave:()=>{stage.style.transformOrigin=at[0].toFixed(1)+'px '+at[1].toFixed(1)+'px';stage.classList.add('zoom');},
      through:()=>o.enter(key),after:done,
      back:()=>{done();target=null;apply();}});
    if(reduce)open();else setTimeout(open,240);
  }

  /* ── the pointer over the flower ── */
  const spot=ev=>{const r=cv.getBoundingClientRect();return [ev.clientX-r.left,ev.clientY-r.top];};
  stage.addEventListener('pointermove',ev=>{if(ev.pointerType==='touch'||away)return;ptr=spot(ev);if(cur){lastAct=performance.now();kick();}});
  stage.addEventListener('pointerleave',()=>{ptr=null;if(target&&!going){target=null;say();}kick();});
  stage.addEventListener('click',ev=>{
    if(away||going||!stars||!live||(ev.target.closest&&ev.target.closest('button,a')))return;
    touch();
    if(!cur){nudged=performance.now();say();setTimeout(say,2700);return;}
    const p=spot(ev),st=nearest(p[0],p[1]);
    if(st)enter(cur,st);
  });
  rootEl.addEventListener('pointerenter',()=>{inside=true;clearTimeout(dropT);});
  rootEl.addEventListener('pointerleave',ev=>{inside=false;if(ev.pointerType!=='touch'&&soft)drop(260);});
  o.release.addEventListener('click',release);
  document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&cur&&!away&&!going&&!gateOpen&&!document.querySelector('#modal-bg.open,dialog[open]'))release();});

  /* ── one frame of the stars ── */
  function frame(now){
    if(!W||!H||!bloom.size())return;
    if(!stars){stars=seat(bloom,o.works);}
    const t=bloom.time(),ctr=bloom.centre(),dt=clamp((now-last)/1000||0,0,.1);last=now;
    const z=clamp(bloom.size()/600,.62,1);                             // on a small flower the stars are drawn smaller, so fifty of them still stand apart
    if(t<lastT-1){watch=!reduce;shuffle();stars.forEach(s=>{s.out=false;s.landed=0;});}      // the opening is being played again
    lastT=t;
    /* the console coming on */
    if(!live){
      const clock=watch?t:now-bootAt;let all=true;
      items.forEach(it=>{if(!it.lit){if(clock>=it.at){it.lit=true;it.a.classList.add('lit');}else all=false;}});
      if(watch&&t>2.5)rootEl.classList.remove('dark');
      if(all){live=true;rootEl.classList.remove('booting','dark');say();}
    }
    if(locked&&!going&&now-lastAct>75000)release();                      // a sector left lit and forgotten is let go, and the flower turns again
    c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,W,H);
    dim+=((cur?1:0)-dim)*Math.min(1,dt*6);
    const pinged=clamp(1-(now-ping)/520,0,1);
    let best=null,bd=1e9;
    c.globalCompositeOperation='lighter';
    for(let pass=0;pass<2;pass++)for(let i=0;i<stars.length;i++){
      const s=stars[i],mine=cur!=null&&s.themes.indexOf(cur)>=0;
      if(pass===0){
        /* where it is: on its way out from the heart while its floret opens, then on its petal */
        const u=bloom.unfurled(s.i),k=reduce?1:smooth(clamp((u-s.wait)/.4,0,1)),p=bloom.at(s.i,s.s);
        s.x=ctr[0]+(p[0]-ctr[0])*k;s.y=ctr[1]+(p[1]-ctr[1])*k;s.k=k;s.u=u;
        if(k>=1&&!s.out){s.out=true;s.landed=u<1?now:-1e9;}          // found already open, it has no landing to show
        s.lit+=((mine?1:0)-s.lit)*Math.min(1,dt*(mine?9:6));
        if(mine&&ptr&&!going){const d=Math.hypot(s.x-ptr[0],s.y-ptr[1]);if(d<bd){bd=d;best=s;}}
      }
      if((pass===1)!==(s.lit>.02))continue;                            // the lit ones are drawn over the rest
      if(s.u<=s.wait&&!reduce)continue;                                // not yet set out
      const rgb=s.red?'255,205,190':'255,246,216',sp=s.red?glow.r:glow.g;
      const moving=s.k<1?Math.sqrt(Math.sin(Math.PI*clamp(s.k,.02,.98))):0,land=clamp(1-(now-s.landed)/700,0,1);
      /* at rest a star is a small pale point that now and then catches the light */
      const tw=reduce?.35:Math.pow(.5+.5*Math.sin(now*.0011*s.tw+s.ph*TAU),4);
      const quiet=1-.8*dim*(1-s.lit),idle=(.5+.45*tw)*quiet;
      const pulse=reduce?.7:.5+.5*Math.sin(now*.0042*s.tw+s.ph*TAU);
      const hot=Math.max(moving,land*.85),isT=s===target;
      const a=clamp(idle+s.lit*(.66+.2*pulse)+hot*.7,0,1);
      const glint=tw*quiet*(1-s.lit);
      const rad=(1.15+.45*glint+s.lit*(1.05+.45*pulse+(isT?.6:0)+pinged*.8)+hot*1.1)*(.5+.5*z);
      const halo=(s.lit*(15+7*pulse+(isT?6:0)+pinged*10)+hot*10+glint*7)*z;
      if(halo>1){c.globalAlpha=clamp(s.lit*(.5+.35*pulse)+hot*.6+glint*.5,0,1);c.drawImage(sp,s.x-halo,s.y-halo,2*halo,2*halo);}
      c.globalAlpha=1;
      c.fillStyle='rgba('+rgb+','+a.toFixed(3)+')';c.beginPath();c.arc(s.x,s.y,rad,0,TAU);c.fill();
      if(s.lit>.05){                                                   // the four fine rays of a lit star
        const len=(6+4*pulse+(isT?3:0)+pinged*6)*s.lit*z;
        c.strokeStyle='rgba('+rgb+','+(.78*s.lit).toFixed(3)+')';c.lineWidth=1;
        c.beginPath();c.moveTo(s.x-len,s.y);c.lineTo(s.x+len,s.y);c.moveTo(s.x,s.y-len);c.lineTo(s.x,s.y+len);c.stroke();
      }
    }
    c.globalCompositeOperation='source-over';c.globalAlpha=1;
    if(!going){if(best!==target){target=best;targetAt=now;say();}}
    /* the reticle: a ring with four ticks that closes on the star and, once it is chosen, blinks */
    if(target&&(cur||going)){
      const q=reduce?1:easeOut(clamp((now-targetAt)/240,0,1)),r=13+20*(1-q);
      let al=.35+.6*q;
      if(going){const b=(now-lockAt)/60;al=(Math.floor(b)%2===0||b>3.2)?1:.15;}
      const col=target.red?'255,190,172':'255,243,207';
      c.strokeStyle='rgba('+col+','+al.toFixed(3)+')';c.lineWidth=1.5;c.shadowColor='rgba('+col+',.5)';c.shadowBlur=8;
      c.beginPath();c.arc(target.x,target.y,r,0,TAU);c.stroke();c.shadowBlur=0;
      c.beginPath();
      [[1,0],[-1,0],[0,1],[0,-1]].forEach(d=>{c.moveTo(target.x+d[0]*(r+4),target.y+d[1]*(r+4));c.lineTo(target.x+d[0]*(r+12),target.y+d[1]*(r+12));});
      c.stroke();
    }
    stage.classList.toggle('aim',!!target&&!going);
  }
  /* The flower calls for a frame of stars with every frame of its own. When it is not drawing
     (at rest on a phone, or still for a visitor who asked for less motion) the stars keep their
     own time for as long as something on them is moving. */
  bloom.onFrame(()=>{hooked=performance.now();frame(hooked);});
  function moving(){return !live||cur!=null||going||dim>.01||(stars&&stars.some(s=>s.lit>.02));}
  function tick(now){
    raf=0;
    if(stage.offsetParent===null)return;
    if(now-hooked>40)frame(now);
    if(moving())raf=requestAnimationFrame(tick);
  }
  function kick(){if(!raf)raf=requestAnimationFrame(tick);}
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)kick();});

  shuffle();say();kick();
  return {
    /* back on the galaxy's first page: nothing lit, and the flower turning */
    reset:function(){going=false;soft=null;locked=null;target=null;ptr=null;apply();kick();},
    /* the page turns to the series (the Constellation view, the Map) and back: while away nothing is lit, nothing on
       the flower answers the pointer, and the readout is left to whoever is using it */
    away:function(yes){
      yes=!!yes;if(yes===away)return;
      if(yes){going=false;soft=null;locked=null;target=null;ptr=null;apply();away=true;}
      else{away=false;apply();}
      kick();
    },
    stars:function(){return stars;},
    state:function(){return {cur:cur,locked:locked,soft:soft,live:live,going:going,target:target&&target.key};},
    enter:enter,press:press,rest:rest,release:release,kick:kick
  };
}
root.VaultConsole={mount:mount,gate:gate};
})(window);
