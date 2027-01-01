# Libraries and their licences

All are free and allow selling. None is a trained model, none needs the network when the tool runs, none costs anything.
Who passes on the finished program must pass on the licence texts too (MIT, BSD, Apache-2.0 and IJG ask for that).

| Library | Licence | What for |
|---|---|---|
| meshopt 0.7.0 | MIT OR Apache-2.0 | fewer triangles, packing; holds meshoptimizer (C++), **MIT** |
| xatlas-rs-v2 0.1.4 | MIT | cuts and flattens the skin; holds xatlas (C++), **MIT** |
| webp 0.3.1 | MIT OR Apache-2.0 | writes WebP |
| libwebp-sys 0.9.6 | MIT | holds libwebp (C) of Google, **BSD-3-Clause** |
| jpeg-encoder 0.7.1 | (MIT OR Apache-2.0) AND IJG | writes JPEG; rests in part on the work of the Independent JPEG Group |
| image 0.25.10 | MIT OR Apache-2.0 | reads PNG, JPEG and WebP, writes PNG |
| glam 0.30.10 | MIT OR Apache-2.0 | sums with points and turns |
| rayon 1.12.0 | MIT OR Apache-2.0 | uses all cores |
| serde_json 1.0.158 | MIT OR Apache-2.0 | reads and writes JSON |

Only to build: a C++ compiler and libclang (`bindgen`, BSD-3-Clause, makes the door to xatlas). Only to test, never passed on:
three.js (MIT), Godot (MIT), the glTF validator (Apache-2.0), Playwright (Apache-2.0).

## What these bring along
Made by `cargo tree -e normal,build --format "{l} | {p}"`; where a licence says "or", we take MIT where it is offered.

- **(MIT OR Apache-2.0) AND Unicode-3.0**: unicode-ident 1.0.27
- **0BSD OR MIT OR Apache-2.0**: adler2 2.0.1
- **Apache-2.0**: clang-sys 1.9.1
- **Apache-2.0 OR MIT**: autocfg 1.5.2, cexpr 0.6.0, peeking_take_while 0.1.2, rustc-hash 1.1.0
- **Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT**: linux-raw-sys 0.4.15, rustix 0.38.44
- **BSD-3-Clause**: bindgen 0.68.1
- **BSD-3-Clause OR Apache-2.0**: moxcms 0.8.2, pxfm 0.2.5
- **ISC**: libloading 0.8.9
- **MIT**: float-cmp 0.10.0, nom 7.1.3, simd-adler32 0.3.10, which 4.4.2, zmij 1.0.23
- **MIT OR Apache-2.0**: bitflags 2.13.4, cc 1.16.0, cfg-if 1.0.5, crc32fast 1.5.6, crossbeam-deque 0.8.8, crossbeam-epoch 0.9.21, crossbeam-utils 0.8.23, either 1.19.0, fdeflate 0.3.7, find-msvc-tools 0.1.18, flate2 1.2.0, glob 0.3.4, home 0.5.12, image-webp 0.2.5, itoa 1.0.19, jobserver 0.1.36, lazy_static 1.5.1, lazycell 1.3.0, libc 0.2.192, log 0.4.35, minimal-lexical 0.2.1, num-traits 0.2.19, png 0.18.1, prettyplease 0.2.37, proc-macro2 1.0.113, quick-error 2.0.1, quote 1.0.47, rayon-core 1.13.0, regex 1.13.2, regex-automata 0.4.19, regex-syntax 0.8.12, serde_core 1.0.230, shlex 1.3.0, shlex 2.0.1, syn 2.0.119, syn 3.0.15, thiserror 2.0.30, thiserror-impl 2.0.30
- **MIT OR Apache-2.0 OR Zlib**: zune-core 0.5.6, zune-jpeg 0.5.19
- **MIT OR Zlib OR Apache-2.0**: miniz_oxide 0.8.9, miniz_oxide 0.9.1
- **Unlicense OR MIT**: byteorder-lite 0.1.0, memchr 2.8.4
- **Zlib OR Apache-2.0 OR MIT**: bytemuck 1.25.2
