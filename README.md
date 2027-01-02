# Voice files for Comet Kit

The natural voices of the Text to speech page. Comet Kit fetches these files by the exact commit, and checks each one. Do not delete this branch.
Made by others, free to use and to sell with:

- `kokoro.onnx` and the voices (`af_`, `am_`, `bf_`, `bm_`): Kokoro-82M by hexgrad, Apache 2.0; ONNX build (`model_quantized.onnx`) by onnx-community, commit 1939ad2a8e416c0acfeecc08a694d14ef25f2231. Unchanged, only renamed. Its training used sound from Koniwa (CC BY 3.0) and SIWIS (CC BY 4.0).
- `words-us.txt`, `words-gb.txt`: from the word lists of Misaki by hexgrad, Apache 2.0. Changed: lower case, one word a line, only words of plain letters.
- `ort-api.mjs`, `ort.mjs`, `ort.wasm`: ONNX Runtime Web 1.31.1 by Microsoft, MIT. Unchanged, only renamed.
