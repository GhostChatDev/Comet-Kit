import { renderGameMusic } from "./audio/game_music.mjs";
import { writeFile, readFile } from "node:fs/promises";
const combos=[["boss","fight"],["boss","last_phase"],["boss","quiet"],["calm","fight"],["calm","last_phase"],["calm","quiet"],["jazz","fight"],["jazz","last_phase"],["jazz","quiet"]];
for(const [style,inten] of combos){
  const base=`audio/game-music/${style}_${inten}`;
  const oldMap=JSON.parse(await readFile(`${base}.beats.json`,"utf8"));
  const r=renderGameMusic({style,intensity:inten,length:oldMap.durationSec,seed:7});
  if(Math.abs(r.duration-oldMap.durationSec)>1/44100){console.log(base,"LENGTH MISMATCH",r.duration,oldMap.durationSec);process.exit(1);}
  await writeFile(`${base}.wav`, r.wav);
  await writeFile(`${base}.beats.json`, JSON.stringify(r.beatMap,null,2)+"\n");
  console.log(base,"ok dur",r.duration.toFixed(3),"beats",r.beatMap.beats.length);
}
