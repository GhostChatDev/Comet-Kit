import { render } from "./audio/render.mjs";
const SR=44100;
function decodeWav(wav){const dv=new DataView(wav.buffer,wav.byteOffset,wav.byteLength);const n=(wav.length-44)/4;const mono=new Float32Array(n);let peak=0;for(let i=0;i<n;i++){const l=dv.getInt16(44+i*4,true)/32768;const r=dv.getInt16(44+i*4+2,true)/32768;mono[i]=Math.max(Math.abs(l),Math.abs(r));peak=Math.max(peak,mono[i]);}return{mono,peak};}
function onsetAt(m,s,pre,post){let a=0,b=0;for(let i=Math.max(0,s-pre);i<s;i++)a+=m[i];for(let i=s;i<Math.min(m.length,s+post);i++)b+=m[i];return b/post-a/Math.max(1,pre);}
function errs(m,map){const pre=Math.round(.004*SR),post=pre,win=Math.round(.04*SR),out=[];for(const bt of map.beats){const c=bt.sample;if(c+post>=m.length)continue;if(c<pre+2){let rise=0;for(let i=0;i<post;i++)rise=Math.max(rise,m[i]);out.push({i:bt.index,e:rise>.02?0:99,rise});continue;}let best=c,bv=-Infinity;for(let s=c-win;s<=c+win;s+=44){const v=onsetAt(m,s,pre,post);if(v>bv){bv=v;best=s;}}out.push({i:bt.index,e:Math.abs(best-c)/SR*1000,best});}return out;}
function spread(arr){const j=[];for(let i=1;i<arr.length;i++)j.push(Math.abs(arr[i]-arr[i-1]));j.sort((a,b)=>a-b);return{p999:j[Math.floor(j.length*.999)],max:j[j.length-1]};}
const old=render({kind:"music",style:"synthwave",mood:"dark",tempo:104,length:8,seed:3});
const ref=spread(decodeWav(old.wav).mono); console.log("ref",ref);
for(const style of ["jazz","calm","boss"]){
 const r=render({kind:"music",style,intensity:"quiet",length:12,seed:7});
 const {mono,peak}=decodeWav(r.wav); const s=spread(mono); const e=errs(mono,r.beatMap);
 const sorted=[...e].sort((a,b)=>b.e-a.e);
 console.log(style,"ok",r.ok,"peak",peak.toFixed(4),"p999",s.p999.toFixed(4),"limit",(ref.p999*1.6+.02).toFixed(4),"max",s.max.toFixed(4),"limitMax",Math.max(ref.max*1.25,ref.max+.08).toFixed(4),"lenErr",Math.abs(r.duration-r.beatMap.durationSec),"last",mono[mono.length-1],"worstBeats",sorted.slice(0,4));
}
