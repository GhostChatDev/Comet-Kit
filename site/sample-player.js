// Plays the sample's sounds. Silent until the first tap or key: unlock() is called from one.
import { kitUrl } from "./kit-paths.js";
import { SOUNDS, mixSound } from "./sample-sounds.js";

export function soundPlayer() {
  let context = null, buffers = null, on = true;
  async function load() {
    const { render } = await import(await kitUrl("./audio/render.mjs"));
    buffers = Object.fromEntries(Object.entries(SOUNDS).map(([name, sound]) => {
      const { L, R, sampleRate } = mixSound(sound, render);
      const buffer = context.createBuffer(2, L.length, sampleRate);
      buffer.copyToChannel(L, 0);
      buffer.copyToChannel(R, 1);
      return [name, buffer];
    }));
  }
  return {
    set on(value) { on = value; },
    unlock() {
      if (!context) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        context = new Audio();
        load().catch((err) => console.warn("No sound:", err));
      }
      if (context.state === "suspended") context.resume();
    },
    play(name) {
      if (!on || !buffers?.[name]) return false;
      const source = context.createBufferSource();
      source.buffer = buffers[name];
      source.connect(context.destination);
      source.start();
      return true;
    },
  };
}
