import {render} from "./audio/render.mjs";
const SR=44100;
function decode(wav){const dv=new DataView(wav.buffer,wav.byteOffset,wav.byteLength);const n=(wav.length-44)/4;const mono=new Float32Array(n);let peak=0;for(let i=0;i<n;i++){const l=dv.getInt16(44+i*4,true)/32768,r=dv.getInt16(44+i*4+2,true)/32768;mono[i]=Math.max(Math.abs(l),Math.abs(r));peak=Math.max(peak,mono[i]);}return{mono,peak};}
function onsetAt(mono,sample,pre,post){let a=0,b=0;for(let i=Math.max(0,sample-pre);i<sample;i++)a+=mono[i];for(let i=sample;i<Math.min(mono.length,sample+post);i++)b+=mono[i];return b/post-a/Math.max(1,pre);}
function errs(mono,bm){const pre=Math.round(.004*SR),post=pre,win=Math.round(.04*SR);const out=[];for(const beat of bm.beats){const c=beat.sample;if(c+post>=mono.length)continue;if(c<pre+2){let rise=0;for(let i=0;i<post;i++)rise=Math.max(rise,mono[i]);out.push(rise>0.02?0:99);continue;}let best=c,bv=-1e9;for(let s=c-win;s<=c+win;s+=44){const v=onsetAt(mono,s,pre,post);if(v>bv){bv=v;best=s;}}out.push(Math.abs(best-c)/SR*1000);}return out;}
for(const style of["jazz","calm","boss"]){
 for(const seed of[0,1,2,3,7,11,42,100,999]){
  for(const length of[4,6,8,12]){
   const r=render({kind:"music",style,intensity:"quiet",length,seed});
   if(!r.ok){console.log(style,seed,length,"RENDERFAIL",r.error);continue;}
   const {mono,peak}=decode(r.wav);const e=errs(mono,r.beatMap);const w=Math.max(...e);
   if(w>3) console.log(style,"seed",seed,"len",length,"worst",w.toFixed(2));
  }
 }
}
console.log("stress done");
