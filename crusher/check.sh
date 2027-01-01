#!/usr/bin/env bash
# Everything that must be true before a change to the crusher goes in. One red line and it ends with an error.
#   crusher/check.sh            needs Rust, Node with Playwright, and for Godot the network once or GODOT=path
set -euo pipefail
cd "$(dirname "$0")"
out="$PWD/out"
mkdir -p "$out/js"

# Our own person with bones and moves, and the outside programs; each is fetched or made only once.
if [[ ! -s "$out/person.glb" ]]; then
  node ../tools/make_person.mjs "a young woman with red hair, a yellow jacket and blue jeans" "$out/new.glb" --size 1024 &
  person=$!
fi
[[ -d "$out/js/node_modules/three" ]] || npm install --silent --no-audit --no-fund --prefix "$out/js" three@0.187.0 gltf-validator@2.0.0-dev.3.10
if [[ -z "${GODOT:-}" ]]; then
  GODOT=/tmp/godot/Godot_v4.7.2-stable_linux.x86_64
  [[ -x "$GODOT" ]] || bash ../tools/get_godot.sh 4.7.2
fi
cargo build --release --locked --tests --bins
if [[ -n "${person:-}" ]]; then wait "$person"; mv "$out/new.glb" "$out/person.glb"; fi

echo "== the steps and the checks, on two figures side by side"
cargo test --release --locked >"$out/keeper.log" 2>&1 & keeper=$!
CRUSHER_MODEL="$out/person.glb" cargo test --release --locked --test steps >"$out/person.log" 2>&1 & person=$!
bad=0
wait "$keeper" || { bad=1; cat "$out/keeper.log"; }
wait "$person" || { bad=1; cat "$out/person.log"; }
[[ $bad == 0 ]] || exit 1
grep -h "^test " "$out/keeper.log" "$out/person.log"

echo "== the finished files in programs that are not ours"
export NODE_PATH="$out/js/node_modules:$(npm root -g)${NODE_PATH:+:$NODE_PATH}"
tmp=$(dirname "$(find target -path '*tmp/person/out/heavy-light.glb' | head -1)")
game="$out/godot"
rm -rf "$game"
mkdir -p "$game"
printf 'config_version=5\n[application]\nconfig/name="open"\n[rendering]\nrenderer/rendering_method="gl_compatibility"\n' >"$game/project.godot"
cp "$tmp/heavy-light.glb" "$game/person.glb"
cp "$tmp/../../keeper_helm/out/heavy-light.glb" "$game/keeper.glb"
"$GODOT" --headless --path "$game" --import --quit >"$out/import.log" 2>&1
# Godot 4.4 writes this one line for every 3D file it imports without a screen (its thumbnail).
if grep -E "^(SCRIPT )?ERROR" "$out/import.log" | grep -vx 'ERROR: Parameter "t" is null.'; then echo "Godot complains"; exit 1; fi
"$GODOT" --headless --path "$game" --script "$PWD/tests/godot_open.gd" -- none person.glb keeper.glb | grep '^{' | tee "$out/godot.txt"
node tests/three_view.mjs "$out/three.png" "$tmp/heavy-light.glb" "$tmp/heavy-web.glb" | tee "$out/three.txt"
node tests/valid.cjs "$tmp/heavy-light.glb" "$tmp/heavy-web.glb"
node -e '
  const read = (f) => require("fs").readFileSync(f, "utf8").trim().split("\n").map(JSON.parse);
  const [godot] = read(process.argv[1]), all = read(process.argv[2]), key = (o) => JSON.stringify([o.triangles, o.bones, [...o.moves].sort()]);
  if (all.length !== 2 || all.some((o) => key(o) !== key(godot))) { console.error("Godot and three.js do not see the same figure"); process.exit(1); }' "$out/godot.txt" "$out/three.txt"
echo "All passed: the plain file in Godot and three.js, the web file in three.js."
