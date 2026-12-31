# Moves from words: what we found (nothing built)

Looked at on 31 December 2026: [kimodo](https://github.com/nv-tlabs/kimodo), a trained model by NVIDIA. You type "a person waves", it
makes a 3D move. We read its files. **We did not run it.**

| Question | Answer |
|---|---|
| May we use the code? | Yes, Apache-2.0 (we read the LICENSE file) |
| May we use the trained model? | Its README names the NVIDIA Open Model license for most versions. The SMPL-X version has a research licence: not for us |
| Did we read that licence? | No, the page could not be opened from here. Short quotes in a web search say NVIDIA does not own what the model makes, and that there are newer versions of the text. Read it in full before any use |
| What else does it need? | A second model that reads the words, Meta-Llama-3-8B-Instruct. It needs an account at Hugging Face, a yes from Meta, and has its own licence |
| Which machine? | A computer with an NVIDIA graphics card. About 17 GB of its memory, or under 3 GB when the words are read by the normal processor, which is a little slower. Tried by its makers on RTX 3090, RTX 4090 and A100. A phone or a web page cannot run it |
| What does it cost? | The download costs nothing. The cost is the computer: your own, or a rented one. We did not ask for prices |

**What we think:** do not put it into Comet Kit. It is a trained model with a big download and an account, and Comet Kit has neither.
It could be an outside helper later: someone with such a computer makes a move there, and we fit it to our heroes the way
`tools/borrow_moves.mjs` fits the free moves (feet planted, arms out of the body). That part is ours and works already, but kimodo
names its bones in its own way, so it would need a new table.

**Better now:** the free mesh2motion library has over 200 ready moves for people, and we took 17. Taking more is a line each.

**The owner decides:** nothing of this is built without a yes.
