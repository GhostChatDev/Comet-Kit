import { renderGameMusic } from "./audio/game_music.mjs";
import { readFile } from "node:fs/promises";
const SR=44100;
function decode(wav){const dv=new DataView(wav.buffer,wav.byteOffset,wav.byteLength);const n=(wav.length-44)/4;const m=new Float32Array(n);const s=new Float32Array(n);let peak=0;for(let i=0;i<n;i++){const l=dv.getInt16(44+i*4,true)/32768,r=dv.getInt16(44+i*4+2,true)/32768;m[i]=Math.max(Math.abs(l),Math.abs(r));s[i]=l;peak=Math.max(peak,m[i]);}return{mono:m,signed:s,peak};}
function onset(mono,sample,pre,post){let a=0,b=0;for(let i=Math.max(0,sample-pre);i<sample;i++)a+=mono[i];for(let i=sample;i<Math.min(mono.length,sample+post);i++)b+=mono[i];return b/post-a/Math.max(1,pre);}
function errs(mono,map){const pre=Math.round(.004*SR),post=pre,win=Math.round(.04*SR);const e=[];for(const bt of map.beats){const c=bt.sample;if(c+post>=mono.length)continue;if(c<pre+2){let rise=0;for(let i=0;i<post;i++)rise=Math.max(rise,mono[i]);e.push(rise>.02?0:99);continue;}let best=c,bv=-1e9;for(let s=c-win;s<=c+win;s+=44){const v=onset(mono,s,pre,post);if(v>bv){bv=v;best=s;}}e.push(Math.abs(best-c)/SR*1000);}return e;}
for(const style of["jazz","calm","boss"])for(const inten of["quiet","fight","last_phase"])for(const seed of[7,11,1,3,42]){
 const r=renderGameMusic({style,intensity:inten,length:12,seed});const {mono,peak}=decode(r.wav);const e=errs(mono,r.beatMap);const w=Math.max(...e);const wi=e.indexOf(w);
 console.log(style,inten,"seed"+seed,"worst",w.toFixed(2),"ms at beat",wi,"peak",peak.toFixed(3),"2nd",[...e].sort((a,b)=>b-a)[1]?.toFixed(2));
}
console.log("--- saved ---");
for(const style of["jazz","calm","boss"])for(const inten of["quiet","fight","last_phase"]){const base=`audio/game-music/${style}_${inten}`;const wav=new Uint8Array(await readFile(base+".wav"));const map=JSON.parse(await readFile(base+".beats.json","utf8"));const {mono,peak}=decode(wav);const e=errs(mono,map);console.log(style,inten,"worst",Math.max(...e).toFixed(2),"peak",peak.toFixed(3),"dur",map.durationSec.toFixed(2));}
console.log("--- length probe ---");
for(const len of[4,6,8,12]){const r=renderGameMusic({style:"boss",intensity:"fight",length:len,seed:7});console.log("req",len,"got",r.duration.toFixed(3),"bars",r.plan.bars);}
