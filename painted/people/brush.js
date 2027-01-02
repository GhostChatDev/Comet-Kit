import { warp } from "./warp.js";
// Ink-and-paint brush kit on a 2D canvas. Everything seeded, so the same picture comes out each time.
let _s=7; const R=()=>{_s|=0;_s=_s+0x6D2B79F5|0;let t=Math.imul(_s^_s>>>15,1|_s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const seed=n=>{_s=n}; const G=()=>(R()+R()+R()-1.5)/1.5; const lerp=(a,b,t)=>a+(b-a)*t, cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)); const css=(c,a=1)=>`rgba(${c.map(v=>Math.round(cl(v,0,255))).join(',')},${a})`;
const mix=(a,b,t)=>{a=Array.isArray(a)?a:hex(a);b=Array.isArray(b)?b:hex(b);return a.map((v,i)=>lerp(v,b[i],t))};
// painted in memory, not by the graphics chip: thousands of small strokes are five times as fast that way in Safari
const cv=(w,h)=>{const c=typeof document==='undefined'?new OffscreenCanvas(w,h):document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d',{willReadFrequently:true});return c};
// smooth curve through points; a point with 'c' as third entry is a sharp corner
function open(p,n=14){const o=[];const q=[p[0],...p,p[p.length-1]];for(let i=1;i<q.length-2;i++){const[a,b,c,d]=[q[i-1],q[i],q[i+1],q[i+2]];for(let k=0;k<n;k++){const t=k/n,t2=t*t,t3=t2*t;
 o.push([0,1].map(j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t2+(3*b[j]-a[j]-3*c[j]+d[j])*t3)))}}o.push(p[p.length-1].slice(0,2));return o}
function shape(p,n=14){const N=p.length;const c=p.map((q,i)=>q[2]==='c'?i:-1).filter(i=>i>=0);
 if(!c.length){const q=[p[N-2],p[N-1],...p,p[0],p[1]];const o=open(q,n);return o.slice(2*n,(N+2)*n)}
 let o=[];for(let k=0;k<c.length;k++){let a=c[k],b=c[(k+1)%c.length];if(b<=a)b+=N;const seg=[];for(let i=a;i<=b;i++)seg.push(p[i%N]);o=o.concat(open(seg,n).slice(0,-1))}return o}
const trace=(c,p,close=true)=>{c.beginPath();p.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));if(close)c.closePath()};
const box=p=>{let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const[x,y]of p){a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);d=Math.max(d,y)}return[a,b,c,d]};
// a ribbon round a spine: w(t) is its half width
function ribbon(sp,w,n=14){const s=open(sp,n);const L=[],Rr=[];s.forEach((q,i)=>{const a=s[Math.max(0,i-1)],b=s[Math.min(s.length-1,i+1)];const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;const h=w(i/(s.length-1));L.push([q[0]-dy/l*h,q[1]+dx/l*h]);Rr.push([q[0]+dy/l*h,q[1]-dx/l*h])});return L.concat(Rr.reverse())}
const lockW=(w,tip=.0,bulge=.35)=>t=>w*(t<bulge?lerp(.55,1,Math.sin(t/bulge*Math.PI/2)):Math.pow(Math.cos((t-bulge)/(1-bulge)*Math.PI/2),.85))+tip;
// a hand-drawn line: thin at both ends, a little uneven
function ink(c,sp,w,col='#0d0a1c',{a=1,taper=.5,raw=false,n=12}={}){col=LAYER.swap?.[col]||col;const s=raw?sp:open(sp,n);const ph=R()*9;const p=ribbonRaw(s,t=>w/2*(Math.pow(Math.sin(Math.PI*cl(t*.98+.01)),taper))*(1+.22*Math.sin(t*9+ph)));c.fillStyle=typeof col==='string'&&col[0]==='#'?css(hex(col),a):col;trace(c,p);c.fill()}
function ribbonRaw(s,w){const L=[],Q=[];s.forEach((q,i)=>{const a=s[Math.max(0,i-1)],b=s[Math.min(s.length-1,i+1)];const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,h=w(i/(s.length-1));L.push([q[0]-dy/l*h,q[1]+dx/l*h]);Q.push([q[0]+dy/l*h,q[1]-dx/l*h])});return L.concat(Q.reverse())}
// outline of a closed form: thicker away from the light, never even
function outline(c,p,w,col='#0d0a1c',light=[.6,-.8],rest=p){let A=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];A+=a[0]*b[1]-b[0]*a[1]}const sg=A>0?1:-1;const ph=R()*9;const N=p.length;c.fillStyle=css(hex(col));
 const O=[],I=[];let d=0;for(let i=0;i<=N;i++){const q=p[i%N],a=p[(i-1+N)%N],b=p[(i+1)%N];const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;const nx=sg*dy/l,ny=-sg*dx/l;const e=rest[i%N],f=rest[(i-1+N)%N];d+=Math.hypot(e[0]-f[0],e[1]-f[1]);const k=-(nx*light[0]+ny*light[1]);const h=w*(.62+.42*k)*(1+.25*Math.sin(d/23+ph)+.12*Math.sin(d/7+ph*2));O.push([q[0]+nx*h*.75,q[1]+ny*h*.75]);I.push([q[0]-nx*h*.35,q[1]-ny*h*.35])}
 c.beginPath();O.forEach((q,i)=>i?c.lineTo(...q):c.moveTo(...q));I.reverse().forEach(q=>c.lineTo(...q));c.closePath();c.fill('nonzero')}
function dab(c,x,y,L,W,ang,col,a){c.save();c.translate(x,y);c.rotate(ang);const n=4;for(let i=0;i<n;i++){const o=(i/(n-1)-.5)*W*1.5;const l=L*(.7+R()*.5),w=W*(.3+R()*.3);c.fillStyle=css(col,a*(.6+R()*.5));c.beginPath();const b=G()*W*.5;c.moveTo(-l,o);c.quadraticCurveTo(0,o-w+b,l,o+b*.3);c.quadraticCurveTo(0,o+w+b,-l,o);c.fill()}c.restore()}
// What is drawn next has a soft edge. A browser without canvas filters (Safari) gets the blurred shadow of a form that lies `aside`, off the canvas.
function soft(d,px,aside,S){if('filter' in d&&!LAYER.noFilter){d.filter=`blur(${px}px)`;return}d.shadowColor='#000';d.shadowBlur=2*px;d.shadowOffsetX=aside;d.translate(-aside/S,0)}
// A line somebody painted by hand on a form: solid in the middle, rough at its sides. It has a seed of its own, so all other strokes stay as they are.
function byBrush(c,{line,size,colour,seed:n},go){const keep=_s;_s=n*7919;const pts=line.length>1?open(line,4):[line[0],[line[0][0]+.5,line[0][1]]],s=go?pts.map(q=>go(...q)):pts,col=hex(colour);
 c.save();c.lineCap=c.lineJoin='round';c.strokeStyle=css(col);c.lineWidth=size*.86;trace(c,s,false);c.stroke();let d=size;
 s.forEach((q,i)=>{const a=s[Math.max(0,i-1)],b=s[Math.min(s.length-1,i+1)];d+=Math.hypot(q[0]-a[0],q[1]-a[1]);if(d<size*.3)return;d=0;const an=Math.atan2(b[1]-a[1],b[0]-a[0]);for(const o of[-.32,0,.32]){const k=G();dab(c,q[0]-Math.sin(an)*o*size,q[1]+Math.cos(an)*o*size,size*.5,size*.22,an+G()*.15,mix(col,k>0?'#fff0c8':'#2a1450',Math.abs(k)*.22),.5)}});c.restore();_s=keep}
// One painted form. o: base,dark,light,rim, sh (shadow shift), lt, dir (angle or fn), len,wid, ink, more(c)
// S: how much larger a form is painted; soft: the same for its soft shadows and lights, which take most of the time (S when it is not said); note: a test may listen to every stroke here; touch(p,o,ctx): what was painted by hand on this form (touch.js), false = leave it out
const LAYER={S:2,soft:0};
function paint(ctx,p,o){const by=LAYER.touch?.(p,o,ctx);if(by===false)return;const[B,D,T]=by?.tones||[o.base,o.dark,o.light],swap=LAYER.swap;LAYER.swap=by?.tones&&{[o.base]:B,[o.dark]:D,[o.light]:T};const S=LAYER.S,m=26,[x0,y0,x1,y1]=box(p),w=Math.ceil((x1-x0+2*m)*S),h=Math.ceil((y1-y0+2*m)*S);const t=cv(w,h),c=t.getContext('2d');c.scale(S,S);c.translate(m-x0,m-y0);
 // `rest`: the same form where the figure stands. Strokes are laid out there and carried along, so they do not flicker when it moves.
 const q0=o.rest||p,go=o.rest&&warp(o.rest,p),[a0,b0,a1,b1]=go?box(q0):[x0,y0,x1,y1];
 const base=hex(B),dark=hex(D),light=hex(T);const area=(a1-a0)*(b1-b0);
 c.save();c.fillStyle=B;c.fillRect(x0-m,y0-m,x1-x0+2*m,y1-y0+2*m);
 const g=c.createLinearGradient(lerp(x0,x1,.8),y0,lerp(x0,x1,.25),y1);g.addColorStop(0,css(light,.40));g.addColorStop(.45,css(base,0));g.addColorStop(1,css(dark,.50));c.fillStyle=g;c.fillRect(x0-m,y0-m,x1-x0+2*m,y1-y0+2*m);
 const L=o.len||26,W=o.wid||5,cnt=Math.min(2600,area/(L*W)*(o.den??1.3));const dir=typeof o.dir==='function'?o.dir:()=>o.dir??1.4;
 for(let i=0;i<cnt;i++){let x=lerp(a0,a1,R()),y=lerp(b0,b1,R());const k=G();const col=k>0?mix(base,light,k*.75):mix(base,dark,-k*.8);col[0]+=G()*9;col[2]+=G()*12;const l=L*(.6+R()*.7),wd=W*(.6+R()*.7);let an=dir(x,y)+G()*.25;if(go){const e=go(x,y),f=go(x+5*Math.cos(an),y+5*Math.sin(an));[x,y]=e;an=Math.atan2(f[1]-e[1],f[0]-e[0])}LAYER.note?.(x,y,an,col,p);dab(c,x,y,l,wd,an,col,.20)}
 by?.lines.forEach(l=>byBrush(c,l,go));
 if(o.more0)o.more0(c);
 const Z=LAYER.soft||S,cut=(col,a,sx,sy,blur,rag)=>{const u=cv(Math.ceil(w*Z/S),Math.ceil(h*Z/S)),d=u.getContext('2d');d.scale(Z,Z);d.translate(m-x0,m-y0);d.fillStyle=col;trace(d,p);d.fill();d.globalCompositeOperation='destination-out';soft(d,blur*Z,w*2,Z);const ph=R()*9;const q=p.map(([x,y],i)=>{const[u,v]=go?q0[i]:[x,y];return[x+sx+rag*Math.sin(v/17+ph)+rag*.6*Math.sin(u/9+ph),y+sy+rag*Math.sin(u/19+ph*2)]});trace(d,q);d.fill();c.save();c.setTransform(1,0,0,1,0,0);c.globalAlpha=a;c.drawImage(u,0,0,u.width*S/Z,u.height*S/Z);c.restore();u.width=0};
 const sh=o.sh||[14,-12];if(o.sh!==0){cut(css(dark),.62,sh[0],sh[1],1.2,3);cut(css(mix(dark,'#120c30',.45)),.55,sh[0]*.42,sh[1]*.42,.8,2)}
 if(o.lt!==0){const lt=o.lt||[-7,7];cut(css(light),.70,lt[0],lt[1],1,1.6)}
 if(o.more)o.more(c);
 if(o.rim!==0){cut(o.rim||'#a8e6ff',.85,...(o.rimAt||[-3.2,2.2]),.4,.7)}
 // everything is cut to the form once, here: the same picture as cutting every stroke, three times as fast
 c.restore();c.save();c.globalCompositeOperation='destination-in';c.fillStyle='#000';trace(c,p);c.fill();c.restore();if(o.ink!==0)outline(c,p,o.ink||3.4,o.inkc||'#0d0a1c',[.6,-.8],q0);
 ctx.drawImage(t,x0-m,y0-m,w/S,h/S);t.width=0;LAYER.swap=swap}
const fold=(c,sp,w,col,a=.7)=>ink(c,sp,w,col,{a,taper:.9});
export {R,seed,G,lerp,cl,hex,css,mix,cv,open,shape,trace,box,ribbon,lockW,ink,outline,dab,paint,fold,LAYER};
