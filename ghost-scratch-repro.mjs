import { renderGameMusic } from "./audio/game_music.mjs";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
const h=(b)=>createHash("sha256").update(b).digest("hex").slice(0,16);
for(const [style,inten,len] of [["boss","fight",8],["jazz","fight",8],["calm","fight",8],["boss","quiet",8],["jazz","quiet",8]]){
  const r=renderGameMusic({style,intensity:inten,length:len,seed:7});
  const saved=await readFile(`audio/game-music/${style}_${inten}.wav`);
  console.log(style,inten,"mine",h(r.wav),"saved",h(saved),"MATCH",h(r.wav)===h(saved),"dur",r.duration.toFixed(2));
}
