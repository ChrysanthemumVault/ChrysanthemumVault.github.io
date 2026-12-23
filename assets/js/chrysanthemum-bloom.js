/* Chrysanthemum Bloom
   A point of light swells into a Fibonacci sphere, opens like an iris into a spider
   chrysanthemum, is stippled with gold dust, then leans into a slowly turning galaxy view.

   Use:  ChrysanthemumBloom.mount(canvasElement, { replay: buttonElement })
   The canvas is transparent and sizes itself to its own box, so the page behind shows through.
   Options: standalone (true = paint its own night sky), replay (a button shown when it settles),
            rest (false = keep turning on touch devices too),
            startAt (seconds into the timeline to begin from; the Replay button still starts at 0),
            scale (the flower's size as a share of its box, for a bloom that needs room round it).
   For pages that hang labels on the flower, the returned object also offers:
     onFrame(fn)   fn(api) after every frame drawn, stills included
     hold(true)    ease the turning to a stop; hold(false) lets it turn again
     tip(i)        where floret i's outermost point is on the canvas right now, in CSS pixels
     shape(i)      that floret's outline on the canvas, as a list of points
     floret(i)     {angle, outer, stray} for choosing which florets to use
     play(t,speed,spark) begin again from t seconds, running the opening `speed` times faster, easing
                   back to the ordinary pace as the bloom settles. `spark`, if given, is the pace
                   kept until the florets begin to open, so the flash can still be seen
     turn(a)       set the flower a radians further round, so two blooms need not sit alike
     opened()      true once the outer florets are fully out; names can hang on them from then
     at(i,s)       a place on floret i's midrib, s of the way from its foot (0) to its end (1), on the
                   canvas right now. It is the settled floret's place, so it is known before the floret has opened
     far(i)        how far along floret i its outermost point lies, 0 to 1 (the end curls back past it)
     flat(i,s)     the same place seen face-on and at rest, in units of the flower's size: for laying
                   things out on the flower once, whatever the screen
     fold(on,done,now) fold the open flower back into its seed head (the sphere and its lattice), or let it open
                   again: the bloom run backward, then forward, in a second or two. done() is called when it
                   has arrived; now=true makes the change at once. While folded, unfurled() says so too, and
                   anything riding the florets rides them in
     folded()      how far it is folded, 0 (open) to 1 (the seed head)
     pause(on)     stop drawing while the flower is out of sight, and start again
     centre(), size(), time(), settled(), count */
(function(root){
'use strict';
function mount(cv,opt){
opt=opt||{};
/* ---------- timeline, in seconds ---------- */
var T = {
  starsIn:[0,1.6],      // stars fade up out of black (only when it paints its own sky)
  ember:[.3,.9],        // a faint point appears
  collapse:[.5,2.3],    // starlight falls inward and the point tightens, faster and faster
  flash:2.3,            // the collapse flares: one bright spark
  sphere:[2.45,4.7],    // the sphere is thrown out of the flash
  lattice:[2.9,5],      // Fibonacci lines draw across the sphere while it is still settling
  unfold:3.6,           // the outermost ring begins to open while the lines are still drawing across the sphere, as an iris does
  stagger:1.8,          // how far the innermost ring lags behind the outermost
  dur:6,                // time one outer floret takes to grow out, hinge down and uncurl
  core:.72,             // the very centre florets, short and only half opening, take this share of that time
  gate:.12,             // share of florets that must be fully open before any stippling starts
  fillDur:2,          // time the dust takes to travel up one floret; it sets out when the floret is four fifths unfurled, behind the part already settled
  tilt:[10,14],     // the lean into a three-quarter view begins as the core is finishing, while its dust is still travelling
  end:15
};
/* Each stage runs at its own pace; what the numbers above control is the wait between stages.
   The outer ring is fully open at unfold + dur, the core follows within about three seconds (OPEN,
   below), the dusting ends fillDur and a breath after that, and the tilt eases in just before the
   core has finished so nothing sits still in between. */
var TILT = 1.03;        // final inclination in radians (about 59 degrees from face-on)
var LEAN = -.42;        // the tilted disc sits on a diagonal, as Andromeda does
var SPIN = .045;        // gentle turn about the flower's own axis, radians per second
var GOLDEN = Math.PI*(3-Math.sqrt(5));   // golden angle, 137.5 degrees
var N = 144;                             // florets: 55 inner + 89 outer, all Fibonacci numbers
var INNER = 55;
var FAM = [13,21];                       // the two parastichy families drawn on the sphere
var K = 30;                              // segments along each floret

var ctx = cv.getContext('2d');
var btn = opt.replay||null, standalone = !!opt.standalone;
var W=0,H=0,S=0,cx=0,cy=0,dpr=1,maxDpr=2,cache=[];
var kDust=1,lw=1;                          // this screen's share of the dust, and its line weight
var cs=1,sn=0,cT=1,sT=0,persp=1;          // this frame's view: spin, tilt, eye distance
var hooks=[],spinOff=0,holdVel=1,holdTo=1,leanNow=0,tDrawn=0,fast=1,burst=1;   // for pages that hang labels on the flower
var fold=0,foldFrom=0,foldTo=0,foldT0=0,foldMs=1,foldDone=null,paused=false,tEff=0;   // folding back into the seed head, and the moment of the bloom now being drawn

/* ---------- helpers ---------- */
function clamp(x){return x<0?0:x>1?1:x}
function seg(t,a,b){return clamp((t-a)/(b-a))}
function ease(x){return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2}
function easeOut(x){return 1-Math.pow(1-x,3)}
function smooth(x){return x*x*(3-2*x)}
function lerp(a,b,p){return a+(b-a)*p}
function hz(i,n){var x=Math.sin(i*127.1+n*311.7)*43758.5453;return x-Math.floor(x)}   // steady per-floret chance
var seed=20251;
function rnd(){seed=(seed*16807)%2147483647;return (seed-1)/2147483646}

/* ---------- stars, drifting particles, stipple, galaxy dust ---------- */
var stars=[],sparks=[],motes=[],dots=[],dust=[],fall=[];
(function(){
  var i;
  for(i=0;i<340;i++)stars.push({x:rnd(),y:rnd(),r:.3+rnd()*1.1,a:.25+rnd()*.75,ph:rnd()*6.28,sp:.4+rnd()*1.6,gold:rnd()<.35});
  for(i=0;i<14;i++)sparks.push({x:rnd(),y:rnd(),r:3+rnd()*5,ph:rnd()*6.28,sp:.3+rnd()*.8});
  for(i=0;i<2400;i++)motes.push({i:Math.floor(rnd()*N),d:rnd()*2.6,dur:1.5+rnd()*1.7,reach:.3+.85*rnd(),off:(rnd()-.5)*.24,sz:.18+rnd()*.34,tw:rnd()*6.28});
  /* micro-stipple: each floret is modelled by density alone. Dots crowd toward the shaded edge
     and the base, thin out across the lit side, and pale toward the tip. */
  for(i=0;i<N;i++){
    var inner=i<INNER, uo=inner?0:(i-INNER)/(N-INNER-1);
    var n=inner?200:Math.round(430+310*uo), list=[];
    while(list.length<n){
      var s=.02+.98*rnd(), v=rnd()*2-1;
      var dens=(.18+.82*Math.max(v*v,v<0?.75:.12))*(1-.45*s);
      if(rnd()>dens)continue;
      var r=rnd(), tone, sz=.00026+.0002*rnd();
      if(r<.01){tone=3;sz=.0004+.00015*rnd();}
      else{
        var pPale=.07+.42*s*s+(v>0?.2:0), pDark=(v<0?.5:.14)*(1-.5*s);
        r=rnd();tone=r<pPale?2:r<pPale+pDark?0:1;
      }
      list.push({s:s,v:v*.94,tone:tone,r:sz});
    }
    list.sort(function(a,b){return a.s-b.s});
    dots.push(list);
  }
  /* loose spiral arms of fine dust lying in the plane of the flower */
  for(i=0;i<3200;i++){
    var rr=.22+1.2*Math.pow(rnd(),.75), arm=Math.floor(rnd()*5);
    var spread=(rnd()+rnd()+rnd()-1.5)*.55;
    dust.push({r:rr,a:arm*1.2566+1.7*rr+spread,sz:.00024+.00022*rnd(),al:(.2+.6*rnd())*(1-.55*rr/1.42),pale:rnd()<.25});
  }
  /* starlight that falls into the point before it flares */
  for(i=0;i<280;i++)fall.push({a:rnd()*6.283,r:.2+.28*rnd(),tw:.5+1.3*rnd(),d:rnd()*.5,sz:.5+rnd()*.7});
})();
var TONE=['rgb(150,88,18)','rgb(226,172,58)','rgb(255,236,176)','rgb(255,252,240)'];

/* Everything is sized from the canvas's own box. The dust is counted in screen pixels, so
   the number of dots follows the size of the flower: a phone gets a fraction of a desktop's,
   and the petals carry the same fine grain everywhere instead of filling in solid. */
var REF=1050;                                // flower size, in device pixels, at which the dust count is 1
function resize(){
  W=cv.clientWidth;H=cv.clientHeight;
  S=Math.min(W,H)*(opt.scale>0?opt.scale:1);cx=W/2;cy=H/2;cache=[];
  if(!W||!H)return;
  dpr=Math.min(root.devicePixelRatio||1,maxDpr,S<600?2:1.5);
  /* A small flower on an ordinary (non-retina) screen is drawn oversized and scaled down by the
     browser, so its hairlines and dust stay fine instead of breaking into coarse pixels. */
  if(maxDpr>1)dpr=Math.max(dpr,Math.min(2,900/S));
  dpr=Math.max(1,Math.min(dpr,1500/S));
  cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);
  kDust=Math.max(.1,Math.min(2,Math.pow(S*dpr/REF,2)));
  lw=Math.max(.6,Math.min(1,S/820));
  dotsReady=false;side=Math.max(2,Math.ceil(S*1.34*dpr));oc.width=oc.height=side;
  img=octx.createImageData(side,side);buf=new Uint32Array(img.data.buffer);nW=0;pb=[1,1,0,0];
}

function drawStars(t){
  var k=ease(seg(t,T.starsIn[0],T.starsIn[1])),i,s,a;
  for(i=0;i<stars.length;i++){
    s=stars[i];a=k*s.a*(.55+.45*Math.sin(t*s.sp+s.ph));
    ctx.fillStyle=s.gold?'rgba(232,201,122,'+a+')':'rgba(240,238,230,'+a*.8+')';
    ctx.beginPath();ctx.arc(s.x*W,s.y*H,s.r,0,6.283);ctx.fill();
  }
  for(i=0;i<sparks.length;i++){
    s=sparks[i];a=k*(.35+.65*Math.pow(.5+.5*Math.sin(t*s.sp+s.ph),2));
    var x=s.x*W,y=s.y*H,d=s.r;
    ctx.fillStyle='rgba(232,201,122,'+a*.8+')';
    ctx.beginPath();ctx.moveTo(x,y-d);ctx.lineTo(x+.6,y);ctx.lineTo(x,y+d);ctx.lineTo(x-.6,y);ctx.closePath();ctx.fill();
    ctx.beginPath();ctx.moveTo(x-d,y);ctx.lineTo(x,y+.6);ctx.lineTo(x+d,y);ctx.lineTo(x,y-.6);ctx.closePath();ctx.fill();
  }
}

/* ---------- light ---------- */
function glow(r,a,inner){
  if(a<=0||r<=0)return;
  var g=ctx.createRadialGradient(0,0,0,0,0,r);
  g.addColorStop(0,'rgba(255,250,232,'+a+')');
  g.addColorStop(inner||.12,'rgba(246,222,150,'+a*.75+')');
  g.addColorStop(.45,'rgba(201,161,51,'+a*.18+')');
  g.addColorStop(1,'rgba(201,161,51,0)');
  ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,r,0,6.283);ctx.fill();
}

/* ---------- floret geometry, in three dimensions ----------
   Each floret is a ribbon in space, seated at i * golden angle. Closed, it stands at the
   surface of the bud and bends over the top along the sphere. To open, it hinges down at
   the base toward horizontal while it lengthens, and the straightening travels from base
   to tip so the tip uncurls last. Its channel-shaped cross-section relaxes into a flat
   ribbon as it comes down. `p` is how far it has opened.
   The head stays regular: every floret varies only slightly, and about one outer floret in
   eight is a stray that juts out longer, shorter or off-line. Each settles into that shape
   as it finishes uncurling, so nothing shifts after the bloom. */
function petal3(i,p,Rs,Rmax){
  var u=i/(N-1), th=i*GOLDEN, inner=i<INNER;
  var j1=hz(i,1),j2=hz(i,2),j3=hz(i,3),j5=hz(i,5),j7=hz(i,7);
  var A=smooth(clamp((p-.5)/.5)), stray=!inner&&j7<.125;
  var q0=(i+.5)/N, latR=Rs*Math.sqrt(1-(1-q0)*(1-q0));    // its seat on the sphere
  var Lf,w,rbO,zO,pMax,reflex;
  if(inner){                                               // centre florets stay short and incurved
    var ui=i/(INNER-1);
    Lf=Rs*(.85+1.25*ui)*(1+A*(j1-.5)*.12); w=S*(.0058+.0022*ui);
    rbO=Rs*(.05+.36*Math.sqrt(ui)); zO=Rs*.3*(1-ui); pMax=.22+.62*ui; reflex=0;
  }else{
    var uo=(i-INNER)/(N-INNER-1);
    var lenV=stray?(j1<.3?-.24:.1+.16*j1):(j1-.5)*.09;
    Lf=Rmax*(.52+.5*Math.pow(uo,.7))*(1+A*lenV);
    w=S*(.0072+.0058*uo);
    rbO=Rs*(.38+.4*Math.sqrt(uo)); zO=0; pMax=1; reflex=.16*uo;
  }
  var hs=.72+A*(j3-.5)*(stray?.2:.06);                     // where the tip hook begins
  var hookU=1.0+A*(j5-.5)*(stray?1.6:.3);                  // hook curling upward
  var hookL=2.1+A*(stray?(j5<.4?-3.8:(j2-.5)*1.8):(j2-.5)*.4);   // hook curling sideways, with the spiral
  var dev=A*(stray?(j2<.5?-1:1)*(.22+.25*j3):(j2-.5)*.07), bendV=A*(j3-.5)*(stray?.5:.08), wobA=stray?A*.05:0;
  var phi0=Math.PI/2+Math.acos(Math.min(1,latR/Rs));
  var polar=inner?smooth(i/(INNER-1)):1;                   // how much the opening unwinds round the centre
  var x=rbO,y=0,z=zO,ds=Lf/K,c=[],Le=[],Re=[],qs=[],j,s,k,q,zsum=0,aPrev=0;
  var ct=Math.cos(th),sn_=Math.sin(th);
  for(j=0;j<=K;j++){
    s=j/K;
    k=clamp((s-hs)/(1-hs));
    /* settled shape, in the floret's own frame (x along its seat direction). Every floret is
       rooted on the hub: the outer ones at its rim, lying level with a hooked tip; the centre
       ones on its crown, standing up and arching in over the middle, because they only ever
       open part of the way (qo). */
    var qo=smooth(clamp(pMax*1.45-s*.45));
    if(j>0){
      var phiC=Math.min(3.9,phi0+(s*Lf)/Rs);               // unopened: curled in over the top
      var phi=lerp(phiC,-reflex*s+hookU*k*k,qo);           // opened: level, slightly reflexed, hooked tip
      var psi=.5*s+hookL*k*k*qo+dev+bendV*s+wobA*Math.sin(s*(4+5*j3)+j1*6.28);
      var st=ds*(1-.6*k), cp=Math.cos(phi);
      x+=st*cp*Math.cos(psi);y+=st*cp*Math.sin(psi);z+=st*Math.sin(phi);
    }
    /* closed shape: the blade lies on the sphere along its own Fibonacci line, from the centre
       of the circle out to its lattice point. Opening slides and unwinds it outward from there,
       the way the blades of an iris travel, lifting toward the eye on the way, and every floret
       finishes exactly on its settled shape. */
    var nu=(i+.5)*(.04+.96*s);
    var rc=Rs*Math.sqrt(1-(1-nu/N)*(1-nu/N)), ac=((i+.5)-nu)/13*.2164, zc=Math.sqrt(Math.max(0,Rs*Rs-rc*rc));
    q=smooth(clamp(p*1.25-s*.25));
    var ro=Math.hypot(x,y), ao=Math.atan2(y,x), da=ao-aPrev;
    while(da>Math.PI)da-=2*Math.PI;
    while(da<-Math.PI)da+=2*Math.PI;
    ao=aPrev+da;aPrev=ao;                                  // keep the angle continuous along the floret
    var r=lerp(rc,ro,q), az=lerp(ac,ao,q);
    var lx=lerp(lerp(rc*Math.cos(ac),x,q),r*Math.cos(az),polar);
    var ly=lerp(lerp(rc*Math.sin(ac),y,q),r*Math.sin(az),polar);
    var zz=lerp(zc,z,q)+Math.sin(Math.PI*q)*Rs*.4*s;
    c.push([lx*ct-ly*sn_,lx*sn_+ly*ct,zz]);qs.push(lerp(.22,.34+.66*qo,q));zsum+=zz;
  }
  var rb=Math.hypot(c[0][0],c[0][1]);
  for(j=0;j<=K;j++){
    s=j/K;
    var a0=c[Math.max(0,j-1)],a1=c[Math.min(K,j+1)];
    var tx=a1[0]-a0[0],ty=a1[1]-a0[1],tl=Math.hypot(tx,ty);
    if(tl<1e-4){tx=ct;ty=sn_;tl=1;}
    var spoon=smooth(clamp((s-.66)/.22));
    var h=w*qs[j]*(.42+.36*Math.sin(Math.PI*Math.pow(s,.8))+.34*spoon)*Math.sqrt(1-Math.pow(s,8));
    var nx=-ty/tl*h,ny=tx/tl*h;
    Le.push([c[j][0]+nx,c[j][1]+ny,c[j][2]]);Re.push([c[j][0]-nx,c[j][1]-ny,c[j][2]]);
  }
  return {c:c,L:Le,R:Re,rb:rb,span:Lf*.8,lift:clamp(zsum/(K+1)/Rs)};
}

/* ---------- view: spin about the flower's axis, then tilt away from the eye ---------- */
function px(p){var X=p[0]*cs-p[1]*sn,Y=p[0]*sn+p[1]*cs,f=1+(Y*sT+p[2]*cT)/persp;return [X*f,(Y*cT-p[2]*sT)*f]}
function view(P){
  var c=[],L=[],R=[],j;
  for(j=0;j<=K;j++){c.push(px(P.c[j]));L.push(px(P.L[j]));R.push(px(P.R[j]));}
  return {c:c,L:L,R:R};
}
function outline(V){
  var j;ctx.beginPath();ctx.moveTo(V.L[0][0],V.L[0][1]);
  for(j=1;j<=K;j++)ctx.lineTo(V.L[j][0],V.L[j][1]);
  for(j=K;j>=0;j--)ctx.lineTo(V.R[j][0],V.R[j][1]);
  ctx.closePath();
}
/* The stipple is plotted one device pixel per dot into its own layer, so every dot is placed
   in space each frame and still costs almost nothing. Dots hidden under a floret that lies
   above theirs are discarded once, when the bloom has settled. */
var oc=document.createElement('canvas'),octx=oc.getContext('2d'),img=null,buf=null,side=0;
var written=new Int32Array(1),nW=0,sfArr=new Float32Array(N),pb=[1,1,0,0];
var DN=0,DX,DY,DZ,DS,DP,DC,dotsReady=false;
function rgba(c,a){return ((a<<24)|(c[2]<<16)|(c[1]<<8)|c[0])>>>0}
function moreDots(i,n){             // extra dots for a flower larger than the reference, same recipe as the rest
  var sd=9001+i*7919,out=[];
  function r2(){sd=(sd*16807)%2147483647;return (sd-1)/2147483646}
  while(out.length<n){
    var s=.02+.98*r2(),v=r2()*2-1,dens=(.18+.82*Math.max(v*v,v<0?.75:.12))*(1-.45*s);
    if(r2()>dens)continue;
    var pPale=.07+.42*s*s+(v>0?.2:0),pDark=(v<0?.5:.14)*(1-.5*s),r=r2();
    out.push({s:s,v:v*.94,tone:r<pPale?2:r<pPale+pDark?0:1,r:0});
  }
  return out;
}
function buildAllDots(Rs,Rmax){
  var i,j,d,P,total=0,M=1400,sc=M/(S*1.34);
  for(i=0;i<N;i++){if(!cache[i])cache[i]={P:petal3(i,1,Rs,Rmax)};total+=Math.ceil(dots[i].length*Math.max(1,kDust))+1;}
  var idc=document.createElement('canvas');idc.width=idc.height=M;
  var ic=idc.getContext('2d',{willReadFrequently:true});
  ic.translate(M/2,M/2);ic.scale(sc,sc);
  for(i=N-1;i>=0;i--){                               // which floret is on top at each point, seen face-on
    P=cache[i].P;ic.beginPath();ic.moveTo(P.L[0][0],P.L[0][1]);
    for(j=1;j<=K;j++)ic.lineTo(P.L[j][0],P.L[j][1]);
    for(j=K;j>=0;j--)ic.lineTo(P.R[j][0],P.R[j][1]);
    ic.closePath();ic.fillStyle='rgb('+(N-i)+',0,0)';ic.fill();
  }
  var id=ic.getImageData(0,0,M,M).data;
  DX=new Float32Array(total);DY=new Float32Array(total);DZ=new Float32Array(total);DS=new Float32Array(total);
  DP=new Uint8Array(total);DC=new Uint32Array(total);DN=0;
  var RGB=[[150,88,18],[226,172,58],[255,236,176],[255,252,240]], AL=[190,225,255,255];
  for(i=0;i<N;i++){
    P=cache[i].P;var list=dots[i];
    if(kDust>1)list=list.concat(moreDots(i,Math.round(list.length*(kDust-1))));
    for(d=0;d<list.length;d++){
      if(kDust<1&&hz(d,i+700)>=kDust)continue;        // a smaller flower keeps a steady share of its dots
      var o=list[d],f=o.s*K,m=Math.min(K-1,Math.floor(f)),g=f-m,E=o.v>0?P.L:P.R,a=Math.abs(o.v),q=[0,0,0];
      for(var ax=0;ax<3;ax++)q[ax]=lerp(lerp(P.c[m][ax],P.c[m+1][ax],g),lerp(E[m][ax],E[m+1][ax],g),a);
      var ix=Math.round(q[0]*sc+M/2),iy=Math.round(q[1]*sc+M/2);
      if(ix>=0&&iy>=0&&ix<M&&iy<M&&id[(iy*M+ix)*4]>N-i)continue;
      DX[DN]=q[0];DY[DN]=q[1];DZ[DN]=q[2];DS[DN]=o.s;DP[DN]=i;
      DC[DN]=rgba(RGB[o.tone],Math.round(AL[o.tone]*(.7+.3*hz(d,i))));DN++;
    }
  }
  written=new Int32Array(DN);nW=0;dotsReady=true;
}
function plotDots(lean){
  var k,d,cl=Math.cos(lean),sl=Math.sin(lean),half=side/2;
  var x0=pb[0],y0=pb[1],x1=pb[2],y1=pb[3],nx0=side,ny0=side,nx1=0,ny1=0;   // repaint only what changed
  for(k=0;k<nW;k++)buf[written[k]]=0;
  nW=0;
  for(d=0;d<DN;d++){
    if(DS[d]>sfArr[DP[d]])continue;
    var X=DX[d]*cs-DY[d]*sn,Y=DX[d]*sn+DY[d]*cs,f=1+(Y*sT+DZ[d]*cT)/persp;
    var u=X*f,v=(Y*cT-DZ[d]*sT)*f;
    var ix=((u*cl-v*sl)*dpr+half)|0,iy=((u*sl+v*cl)*dpr+half)|0;
    if(ix<0||iy<0||ix>=side||iy>=side)continue;
    k=iy*side+ix;buf[k]=DC[d];written[nW++]=k;
    if(ix<nx0)nx0=ix;if(ix>nx1)nx1=ix;if(iy<ny0)ny0=iy;if(iy>ny1)ny1=iy;
  }
  pb=[nx0,ny0,nx1,ny1];
  x0=Math.min(x0,nx0);y0=Math.min(y0,ny0);x1=Math.max(x1,nx1);y1=Math.max(y1,ny1);
  if(x1<x0||y1<y0)return;
  var w=x1-x0+1,h=y1-y0+1;
  octx.putImageData(img,0,0,x0,y0,w,h);
  ctx.save();ctx.setTransform(1,0,0,1,0,0);
  ctx.drawImage(oc,x0,y0,w,h,Math.round(cx*dpr-half)+x0,Math.round(cy*dpr-half)+y0,w,h);
  ctx.restore();
}
function petalStart(i){return T.unfold+(1-i/(N-1))*T.stagger}   // outer rings first, each inner ring lagging
function durOf(i){return i<INNER?T.dur*lerp(T.core,1,i/(INNER-1)):T.dur}   // the short centre florets finish sooner
var OPEN=0,OUTER_OPEN=0;(function(){for(var i=0;i<N;i++){var e=petalStart(i)+durOf(i);OPEN=Math.max(OPEN,e);if(i>=INNER)OUTER_OPEN=Math.max(OUTER_OPEN,e);}})();   // the moment the last floret is open
/* Stippling follows the bloom: a floret is dusted once it has finished opening, but nothing
   starts until the first share of florets is open, and those first ones begin together. */
var GATE=T.unfold+.8*T.dur+T.gate*T.stagger, FILL_END=OPEN+1.3;   // a floret's foot has settled when it is four fifths out; the dust follows the settling up to the tip
function fillStart(i){return Math.max(petalStart(i)+.8*durOf(i),GATE)}
var FOLD_FROM=Math.max(T.tilt[1],FILL_END+2);      // from here on the bloom has settled: folding starts from this moment

/* ---------- one frame ---------- */
function draw(t){
  if(!W||!H)return;
  ctx.setTransform(dpr,0,0,dpr,0,0);
  if(standalone){ctx.fillStyle='#07080b';ctx.fillRect(0,0,W,H);drawStars(t);}
  else ctx.clearRect(0,0,W,H);                        // the page's own sky shows through

  /* Folding: the bloom is drawn as it was at an earlier moment, back to the instant before the
     first floret opened, with the sphere and its lattice whole. The turning keeps the clock's own time. */
  var tr=t, fe=fold>0?ease(fold):0;
  if(fold>0)t=lerp(Math.min(t,FOLD_FROM),T.unfold,fe);
  tEff=t;

  var Rs=S*.1, Rmax=S*.4;
  var pSphere=Math.max(fe,easeOut(seg(t,T.sphere[0],T.sphere[1])));   // quick out of the flash, then settling
  var pLat=Math.max(fe,seg(t,T.lattice[0],T.lattice[1]));
  var unfoldAll=seg(t,T.unfold,OPEN);
  var pFill=seg(t,GATE,FILL_END);
  var front=pFill*Rmax*1.55;                          // the dust arms behind spread at the same pace
  var done=seg(t,FILL_END-1,FILL_END+2);
  var pTilt=ease(seg(t,T.tilt[0],T.tilt[1]));
  var spin=spinAt(tr)+spinOff, tilt=TILT*pTilt;
  leanNow=LEAN*pTilt;tDrawn=tr;
  cs=Math.cos(spin);sn=Math.sin(spin);cT=Math.cos(tilt);sT=Math.sin(tilt);persp=S*1.5;

  ctx.save();ctx.translate(cx,cy);

  /* The opening. Starlight falls inward and a faint haze draws down to a hard point, faster
     and faster, as if under its own weight. The collapse ends in one bright spark, with the
     long rays of a glint on glass and a thin ring thrown outward, and the sphere comes out of
     that flash. Everything after the sphere is the slow time-lapse. */
  ctx.globalCompositeOperation='lighter';
  var pEmber=seg(t,T.ember[0],T.ember[1]), pCol=seg(t,T.collapse[0],T.collapse[1]), colE=Math.pow(pCol,2.4);
  var tf=t-T.flash, F=tf<0?0:Math.exp(-tf/.32), F2=tf<0?0:Math.exp(-tf/1.5), lit=clamp(tf/.12);
  var i,j,k,P,V,raw,vis,C,o;
  if(tf<0){
    glow(S*lerp(.15,.01,colE), pEmber*(.1+.75*colE), .12);
    var fn=Math.round(fall.length*clamp(.45+.55*kDust));
    ctx.lineCap='round';
    for(i=0;i<fn;i++){
      o=fall[i];var fq=(pCol-o.d)/(1-o.d);if(fq<=0||fq>=1)continue;
      var fq0=Math.max(0,fq-.07);                     // where it was a moment ago: the streak behind it
      var r1=o.r*S*(1-Math.pow(fq,2.2)), a1=o.a+o.tw*fq*fq, r0=o.r*S*(1-Math.pow(fq0,2.2)), a0=o.a+o.tw*fq0*fq0;
      ctx.strokeStyle='rgba(255,228,160,'+(Math.sqrt(Math.sin(Math.PI*fq))*(.25+.75*fq))+')';ctx.lineWidth=o.sz*lw;
      ctx.beginPath();ctx.moveTo(r0*Math.cos(a0),r0*Math.sin(a0));ctx.lineTo(r1*Math.cos(a1),r1*Math.sin(a1));ctx.stroke();
    }
    ctx.lineCap='butt';
  }else{
    if(F>.004){
      glow(S*.5*(1-.45*F), .5*F, .3);                 // the wash of light
      glow(S*(.035+.11*F), Math.min(1,1.3*F), .2);    // its core
      for(k=0;k<8;k++){                               // four long rays and four short, like a glint on an ornament
        var main=k%2===0, rl=S*(.34*F+.06*F2)*(main?1:.42), rw=S*.0036*(.5+F)*(main?1:.7);
        ctx.save();ctx.rotate(k*Math.PI/4);
        ctx.fillStyle='rgba(255,247,226,'+(main?F:.7*F)+')';
        ctx.beginPath();ctx.moveTo(0,-rw);ctx.lineTo(rl,0);ctx.lineTo(0,rw);ctx.closePath();ctx.fill();
        ctx.restore();
      }
    }
    var rp=seg(tf,0,1.5);
    if(rp<1){                                         // a thin ring thrown outward, gone before it reaches the edge
      ctx.strokeStyle='rgba(255,236,190,'+(.55*Math.pow(1-rp,1.6))+')';ctx.lineWidth=lerp(2,.5,rp)*lw;
      ctx.beginPath();ctx.arc(0,0,S*.46*easeOut(rp),0,6.283);ctx.stroke();
    }
  }
  glow(S*.089*(1+2.4*pSphere), lit*(1-.55*pSphere)*(1-.8*unfoldAll), .1);   // the sphere's inner light
  ctx.rotate(LEAN*pTilt);                             // everything below shares the disc's lean
  if(pFill>0){
    ctx.save();ctx.scale(1,lerp(1,.62,pTilt));
    glow(Rmax*(.3+.9*pFill), .26*Math.sin(Math.PI*pFill)+.1*done+.06*pTilt, .06);
    ctx.restore();
  }
  ctx.globalCompositeOperation='source-over';

  /* galaxy dust lying in the plane of the flower, revealed as the front passes */
  if(pFill>0){
    var cl0=Math.cos(LEAN*pTilt),sl0=Math.sin(LEAN*pTilt),ef=S*.07;
    var dn=Math.round(dust.length*clamp(.2+.8*kDust));
    for(i=0;i<dn;i++){
      o=dust[i];var dr=o.r*Rmax;if(dr>front)continue;
      var dx=dr*Math.cos(o.a),dy=dr*Math.sin(o.a),X=dx*cs-dy*sn,Y=(dx*sn+dy*cs)*cT;
      var xs=X*cl0-Y*sl0,ys=X*sl0+Y*cl0;              // where it lands on screen, measured from the centre
      var soft=clamp((W/2-Math.abs(xs))/ef)*clamp((H/2-Math.abs(ys))/ef);   // fades out before the canvas edge
      if(soft<=0)continue;
      var da=o.al*clamp((front-dr)/(Rmax*.12))*soft, dz=Math.max(.18,o.sz*S);
      ctx.fillStyle=o.pale?'rgba(255,240,200,'+da+')':'rgba(214,166,70,'+da+')';
      ctx.fillRect(X-dz,Y-dz,2*dz,2*dz);
    }
  }

  /* the sphere itself sits behind everything that opens out of it */
  var sphA=pSphere*(1-clamp(unfoldAll*1.25)), R=Rs*pSphere;
  if(pSphere>0&&unfoldAll<1){
    ctx.save();ctx.scale(1,cT);ctx.rotate(spin);
    if(sphA>0){
      var sg=ctx.createRadialGradient(-R*.25,-R*.3,R*.05,0,0,R);
      sg.addColorStop(0,'rgba(60,46,16,'+.5*sphA+')');sg.addColorStop(.7,'rgba(16,14,10,'+.6*sphA+')');
      sg.addColorStop(1,'rgba(7,8,11,'+.7*sphA+')');
      ctx.fillStyle=sg;ctx.beginPath();ctx.arc(0,0,R,0,6.283);ctx.fill();
      ctx.strokeStyle='rgba(232,201,122,'+.9*sphA+')';ctx.lineWidth=lw;
      ctx.beginPath();ctx.arc(0,0,R,0,6.283);ctx.stroke();
    }
    ctx.restore();
  }

  /* florets: outermost drawn first so inner ones overlap them */
  ctx.lineJoin='round';sfArr.fill(0);
  for(i=N-1;i>=0;i--){
    var st=petalStart(i);
    raw=seg(t,st,st+durOf(i));
    if(raw<=0)continue;
    vis=clamp(raw*12);
    C=cache[i];
    if(raw>=1){if(!C)C=cache[i]={P:petal3(i,1,Rs,Rmax)};P=C.P;}
    else P=petal3(i,1-Math.pow(1-raw,1.6),Rs,Rmax);   // it moves from its first moment and relaxes as it comes to rest
    V=view(P);
    var fs=fillStart(i), sf=raw>=.8?smooth(seg(t,fs,fs+T.fillDur)):0;   // how far the stipple has travelled up this floret
    var wireA=vis*(.5+.4*P.lift+.12*(1-raw));        // florets standing nearer the eye read brighter

    outline(V);
    ctx.fillStyle='rgba('+Math.round(7+10*sf)+','+Math.round(8+3*sf)+','+Math.round(11-6*sf)+','+(.78*vis+.16*sf)+')';
    ctx.fill();                                       // dark body so florets overlap cleanly

    sfArr[i]=sf;

    /* line work: edge, midrib, cross ribs. The edge sharpens into the finished gold line. */
    outline(V);
    ctx.strokeStyle='rgba('+Math.round(232+20*sf)+','+Math.round(201+26*sf)+','+Math.round(122+40*sf)+','+lerp(wireA,.9,sf)+')';
    ctx.lineWidth=.75*lw;ctx.stroke();
    if(sf<1){                                         // midrib and ribs belong to the wireframe only
      ctx.beginPath();ctx.moveTo(V.c[0][0],V.c[0][1]);
      for(j=1;j<=K;j++)ctx.lineTo(V.c[j][0],V.c[j][1]);
      ctx.strokeStyle='rgba(232,201,122,'+(wireA*.65*(1-sf))+')';ctx.lineWidth=.6*lw;ctx.stroke();
      ctx.beginPath();
      for(j=3;j<K-2;j+=3){ctx.moveTo(V.L[j][0],V.L[j][1]);ctx.lineTo(V.R[j][0],V.R[j][1]);}
      ctx.strokeStyle='rgba(232,201,122,'+(wireA*.5*(1-sf))+')';ctx.lineWidth=.5*lw;ctx.stroke();
    }
  }

  if(pFill>0){
    if(!dotsReady)buildAllDots(Rs,Rmax);
    plotDots(LEAN*pTilt);
  }

  ctx.save();ctx.scale(1,cT);ctx.rotate(spin);       // flat things in the flower's plane

  /* the sphere and its Fibonacci lattice; each line lifts away as its floret starts to peel */
  if(pSphere>0&&unfoldAll<1){
    var lat=function(n){var q=(n+.5)/N,r=R*Math.sqrt(1-(1-q)*(1-q)),a=n*GOLDEN;return [r*Math.cos(a),r*Math.sin(a)]};
    ctx.lineWidth=.7*lw;
    for(k=0;k<N;k++){
      var ps=petalStart(k), gone=seg(t,ps+.6,ps+1.8);
      var shown=clamp(pLat*N*1.15-k)*(1-gone);
      if(shown<=0)continue;
      var a=lat(k);
      for(var fm=0;fm<2;fm++){
        if(k+FAM[fm]>=N)continue;
        var b=lat(k+FAM[fm]);
        ctx.strokeStyle='rgba(232,201,122,'+(fm?.5:.8)*shown+')';
        ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(lerp(a[0],b[0],shown),lerp(a[1],b[1],shown));ctx.stroke();
      }
      ctx.fillStyle='rgba(255,244,210,'+shown+')';
      ctx.beginPath();ctx.arc(a[0],a[1],1.1*lw,0,6.283);ctx.fill();
    }
  }

  /* fine particles streaming out from the centre along each floret, from the moment it begins to open and again as it is dusted */
  if(t>T.unfold-.3&&t<FILL_END+4){
    ctx.globalCompositeOperation='lighter';
    var mn=Math.round(motes.length*clamp(.3+.7*kDust)), msc=.55+.45*lw;
    for(i=0;i<mn;i++){
      var m=motes[i], pr=(t-(i%2?fillStart(m.i)-.6:petalStart(m.i)-.3)-m.d*(i%2?1:.7))/m.dur;   // half set out as the floret begins to open, half with its dust
      if(pr<=0||pr>=1)continue;
      var mu=m.i<INNER?0:(m.i-INNER)/(N-INNER-1);
      var mlen=m.i<INNER?Rs*2:Rs*.6+Rmax*(.52+.5*Math.pow(mu,.7));
      var mr=easeOut(pr)*m.reach*mlen, ma=m.i*GOLDEN+m.off+.5*mr/mlen;
      var al=Math.sin(Math.PI*pr)*(.55+.45*Math.sin(t*9+m.tw));
      ctx.fillStyle='rgba(255,240,196,'+al+')';
      var mz=m.sz*msc;ctx.fillRect(mr*Math.cos(ma)-mz,mr*Math.sin(ma)-mz,2*mz,2*mz);
    }
    ctx.globalCompositeOperation='source-over';
  }
  ctx.restore();
  ctx.restore();
  for(i=0;i<hooks.length;i++)hooks[i](api);
}

/* ---------- run ----------
   The clock only advances while the canvas is on screen in a visible tab, so nobody comes
   back to find the bloom already over, and nothing is drawn for a page nobody is looking at.
   On touch devices the turning eases to rest some seconds after the bloom has settled. */
var tNow=0,last=0,raf=0,running=false,still=false,rested=false,slow=0;
var tabVisible=!document.hidden,onScreen=true;
var coarse=!!(root.matchMedia&&root.matchMedia('(pointer:coarse)').matches)&&opt.rest!==false;
var REST_AT=T.end+20,REST_OVER=8;
function spinAt(t){
  if(!coarse||t<=REST_AT)return -.9+SPIN*t;
  var u=Math.min(t-REST_AT,REST_OVER);
  return -.9+SPIN*(REST_AT+u-u*u/(2*REST_OVER));
}
function spinRate(t){return (!coarse||t<=REST_AT)?SPIN:SPIN*(1-Math.min(t-REST_AT,REST_OVER)/REST_OVER)}
function frame(now){
  raf=0;
  if(!running)return;
  var gap=last?now-last:0;
  if(gap>45&&gap<500){if(++slow>40&&maxDpr>1){maxDpr=1;slow=0;resize();}}   // ease off on slower machines
  else if(slow>0)slow--;
  last=now;var dt=Math.min(gap/1000,.1);
  if(fast>1&&tNow<T.end){                              // a hurried opening: quick at first, easing to the ordinary pace
    var left=clamp((T.end-tNow)/5),rate=1+(fast-1)*smooth(left);
    if(tNow<T.unfold&&rate>burst)rate=burst;           // the spark and the sphere thrown from it are given long enough to be seen
    tNow+=dt*rate;spinOff-=SPIN*dt*(rate-1)*.82;       // the flower itself turns only a little faster while it hurries
  }else tNow+=dt;
  if(holdVel!==holdTo){holdVel+=(holdTo-holdVel)*Math.min(1,dt*3.2);if(Math.abs(holdTo-holdVel)<.004)holdVel=holdTo;}
  if(holdVel<1)spinOff-=spinRate(tNow)*dt*(1-holdVel);     // a held flower loses exactly the turn it would have made
  var arrived=null;
  if(fold!==foldTo){                                   // folding or opening again, over foldMs
    if(!foldT0)foldT0=now;
    var fu=Math.min(1,(now-foldT0)/foldMs);
    fold=foldFrom+(foldTo-foldFrom)*fu;
    if(fu>=1){fold=foldTo;arrived=foldDone;foldDone=null;}
  }
  draw(tNow);
  if(arrived)arrived();
  if(btn&&tNow>T.end+1)btn.classList.add('show');
  if(coarse&&tNow>REST_AT+REST_OVER&&fold===foldTo){running=false;rested=true;return;}
  raf=root.requestAnimationFrame(frame);
}
function wake(){
  if(still!==false||rested||paused)return;
  var should=tabVisible&&onScreen&&W>0&&H>0;
  if(should&&!running){running=true;last=0;if(!raf)raf=root.requestAnimationFrame(frame);}
  else if(!should)running=false;
}
function start(from){still=false;rested=false;running=false;tNow=from>0?from:0;last=0;slow=0;if(btn)btn.classList.remove('show');wake();}
function showStill(t){running=false;still=t;draw(t);if(btn)btn.classList.add('show');}
function refit(){
  if(cv.clientWidth===W&&cv.clientHeight===H)return;
  resize();
  if(still!==false)draw(still);else if(!running){draw(tNow);wake();}
}

if(root.ResizeObserver)new root.ResizeObserver(refit).observe(cv);
else root.addEventListener('resize',refit);
document.addEventListener('visibilitychange',function(){tabVisible=!document.hidden;wake();});
if(root.IntersectionObserver)new root.IntersectionObserver(function(es){onScreen=es[es.length-1].isIntersecting;wake();},{threshold:.02}).observe(cv);
if(btn)btn.addEventListener('click',function(){fast=1;start(0)});

/* ---------- for pages that hang labels on the flower ---------- */
function settledP(i){var C=cache[i];if(!C)C=cache[i]={P:petal3(i,1,S*.1,S*.4)};return C;}
function farOf(c){var best=-1,far=K,j,d;for(j=0;j<=K;j++){d=Math.hypot(c[j][0],c[j][1]);if(d>best){best=d;far=j;}}return far;}
function along(c,s){var f=Math.max(0,Math.min(K,s*K)),m=Math.min(K-1,Math.floor(f)),g=f-m;return [lerp(c[m][0],c[m+1][0],g),lerp(c[m][1],c[m+1][1],g),lerp(c[m][2],c[m+1][2],g)];}
var unit=[];                                   // every floret at rest in a flower of size 1: its midrib does not depend on the screen
function unitC(i){if(!unit[i])unit[i]=petal3(i,1,.1,.4).c;return unit[i];}
function onCanvas(p){var q=px(p),cl=Math.cos(leanNow),sl=Math.sin(leanNow);return [cx+q[0]*cl-q[1]*sl,cy+q[0]*sl+q[1]*cl];}
var api={
  replay:function(){fast=1;start(0)},
  play:function(t,speed,spark){fast=speed>1?speed:1;burst=spark>=1?spark:fast;start(t)},
  turn:function(a){spinOff=a},
  seek:function(t,keep){if(!keep)resize();showStill(t);},
  length:T.end, count:N,
  onFrame:function(fn){hooks.push(fn)},
  hold:function(on){holdTo=on?0:1},
  fold:function(on,done,now){
    foldTo=on?1:0;foldDone=done||null;
    if(now||still!==false||!W||!H||fold===foldTo){        // at once: asked for, or a still flower, or nothing to do
      fold=foldTo;foldDone=null;
      if(still!==false)draw(still);else if(!running)draw(tNow);
      if(done)done();
      return;
    }
    foldFrom=fold;foldT0=0;foldMs=Math.max(1,(on?1250:1900)*Math.abs(foldTo-foldFrom));
    paused=false;rested=false;wake();
  },
  folded:function(){return fold},
  pause:function(on){paused=!!on;if(paused)running=false;else{rested=false;wake();}},
  time:function(){return tDrawn},
  settled:function(){return tEff>=T.tilt[1]},
  unfurled:function(i){return Math.max(0,Math.min(1,(tEff-petalStart(i))/durOf(i)))},   // how far floret i has grown out, 0 to 1
  opened:function(){return tEff>=OUTER_OPEN},              // the outer florets are fully out, though the flower may still be leaning over

  centre:function(){return [cx,cy]},
  size:function(){return S},
  floret:function(i){var a=(i*GOLDEN)%(2*Math.PI);return {angle:a,outer:i>=INNER,stray:i>=INNER&&hz(i,7)<.125}},
  tip:function(i){
    var C=settledP(i),c=C.P.c;
    if(C.far==null)C.far=farOf(c);
    return onCanvas(c[C.far]);
  },
  at:function(i,s){return onCanvas(along(settledP(i).P.c,s));},
  far:function(i){return farOf(unitC(i))/K;},
  flat:function(i,s){var q=along(unitC(i),s);return [q[0],q[1]];},
  shape:function(i){
    var P=settledP(i).P,out=[],j;
    for(j=0;j<=K;j++)out.push(onCanvas(P.L[j]));
    for(j=K;j>=0;j--)out.push(onCanvas(P.R[j]));
    return out;
  }
};

resize();
if(root.matchMedia&&root.matchMedia('(prefers-reduced-motion:reduce)').matches)showStill(T.end+2);   // a still for those who ask for less motion
else start(opt.startAt);
return api;
}
root.ChrysanthemumBloom={mount:mount};
})(window);
