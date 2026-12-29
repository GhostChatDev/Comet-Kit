import { render } from "./audio/render.mjs";
import { renderGameMusic } from "./audio/game_music.mjs";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
const h=(b)=>createHash("sha256").update(b).digest("hex").slice(0,12);
// old synthwave length behaviour
for(const len of [4,8,12]){const r=render({kind:"music",style:"synthwave",mood:"dark",tempo:104,length:len,seed:3});console.log("old len",len,"duration",r.duration?.toFixed(3),"frames",r.wav.length);}
// loop peak + signed seam now
function dec(wav){const dv=new DataView(wav.buffer,wav.byteOffset,wav.byteLength);const n=(wav.length-44)/4;const L=new Float32Array(n),R=new Float32Array(n);let p=0;for(let i=0;i<n;i++){L[i]=dv.getInt16(44+i*4,true)/32768;R[i]=dv.getInt16(44+i*4+2,true)/32768;p=Math.max(p,Math.abs(L[i]),Math.abs(R[i]));}return{L,R,p,n};}
console.log("--- loop now");
for(const style of["jazz","calm","boss"])for(const inten of["quiet","fight","last_phase"])for(const seed of[11,42]){const r=renderGameMusic({style,intensity:inten,loop:true,length:8,seed});const d=dec(r.wav);const seam=Math.max(Math.abs(d.L[0]-d.L[d.n-1]),Math.abs(d.R[0]-d.R[d.n-1]));console.log(style,inten,seed,"peak",d.p.toFixed(3),"signedSeam",seam.toFixed(3));blockSeed:break;}
// saved param search
console.log("--- saved match search");
for(const [style,inten] of [["calm","fight"],["boss","quiet"],["calm","quiet"],["boss","last_phase"]]){const saved=h(await readFile(`audio/game-music/${style}_${inten}.wav`));let found="none";for(const len of[6,8,9,10,12,16])for(const seed of[7,1,3]){const r=renderGameMusic({style,intensity:inten,length:len,seed});if(h(r.wav)===saved)found=`len${len} seed${seed} dur${r.duration.toFixed(2)}`;}console.log(style,inten,found);}
