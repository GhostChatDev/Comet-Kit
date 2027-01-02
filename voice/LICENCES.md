# Whose work this is

- `math/`, `voices.mjs`, `talk.mjs`, `natural/reader.mjs`, `natural/model.mjs`: our own.
- The natural voices are not ours. They are free to use, also in things you sell:
  - Kokoro-82M, the voice model and its voices, by hexgrad, Apache 2.0 (ONNX build by onnx-community). Its training used sound from Koniwa (CC BY 3.0) and SIWIS (CC BY 4.0).
  - The word lists come from Misaki by hexgrad, Apache 2.0, made shorter by us.
  - ONNX Runtime Web by Microsoft, MIT, runs the model.

The files and full licences are on the branch `voice-1`. Never delete that branch: pages and tools fetch from it by the exact commit.
