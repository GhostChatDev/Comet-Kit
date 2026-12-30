// The small recipe with two eyes, shared by the eye and rim tests.
import { small } from "./smooth_helpers.mjs";

export const withEyes = (more = {}) => ({
  ...small(),
  colours: { skin: "#1f6fb0", light: "#f2d59b", iris: "#3f8f35", dark: "#20100c" },
  eyes: [{ id: "eye", mesh: "body", at: [0.16, 0.85, 0.35], r: 0.1, mirror: true, iris: "iris", colour: "skin", lash: "dark", open: 30, bone: "hips" }],
  gaze: [0, 0.85, 3],
  ...more,
});
