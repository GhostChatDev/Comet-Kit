import { renderGameMusic } from "./audio/game_music.mjs";
const SR=44100;
function dec(wav){const dv=new DataView(wav.buffer,wav.byteOffset,wav.byteLength);const n=(wav.length-44)/4;const mono=new Float32Array(n);const L=new Float32Array(n),R=new Float32Array(n);let peak=0;for(let i=0;i<n;i++){const l=dv.getInt16(44+i*4,true)/32768,r=dv.getInt16(44+i*4+2,true)/32768;mono[i]=Math.max(Math.abs(l),Math.abs(r));L[i]=l;R[i]=r;peak=Math.max(peak,mono[i]);}return{mono,L,R,peak,n};}
function onset(mono,sample,pre,post){let a=0,b=0;for(let i=Math.max(0,sample-pre);i<sample;i++)a+=mono[i];for(let i=sample;i<Math.min(mono.length,sample+post);i++)b+=mono[i];return b/post-a/Math.max(1,pre);}
function errs(mono,map){const pre=Math.round(.004*SR),post=pre,win=Math.round(.04*SR);const e=[];for(const bt of map.beats){const c=bt.sample;if(c+post>=mono.length)continue;if(c<pre+2){let rise=0;for(let i=0;i<post;i++)rise=Math.max(rise,mono[i]);e.push(rise>.02?0:99);continue;}let best=c,bv=-1e9;for(let s=c-win;s<=c+win;s+=44){const v=onset(mono,s,pre,post);if(v>bv){bv=v;best=s;}}e.push(Math.abs(best-c)/SR*1000);}return e;}
let bad=0;
for(const style of["jazz","calm","boss"])for(const inten of["quiet","fight","last_phase"]){
  const r=renderGameMusic({style,intensity:inten,length:12,seed:7});const d=dec(r.wav);const e=errs(d.mono,r.beatMap);const w=Math.max(...e);console.log(style,inten,"worst",w.toFixed(2),"peak",d.peak.toFixed(3));
  const rl=renderGameMusic({style,intensity:inten,loop:true,length:8,seed:11});const dl=dec(rl.wav);const el=errs(dl.mono,rl.beatMap);const wl=Math.max(...el);const seam=Math.max(Math.abs(dl.L[0]-dl.L[dl.n-1]),Math.abs(dl.R[0]-dl.R[dl.n-1]));console.log(" loop",style,inten,"worst",wl.toFixed(2),"peak",dl.peak.toFixed(3),"signedSeam",seam.toFixed(4),"lenErr",Math.abs(rl.duration-rl.beatMap.durationSec).toExponential(1));
  if(w>5||wl>5||dl.peak>0.86)bad++;
}
console.log("bad count",bad);
