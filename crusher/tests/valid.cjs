// The official glTF validator: no errors and no warnings. Packed data it cannot read yet, and says so.
const fs = require("node:fs"), validator = require("gltf-validator");
(async () => {
  let bad = 0;
  for (const file of process.argv.slice(2)) {
    const { issues } = await validator.validateBytes(new Uint8Array(fs.readFileSync(file)));
    console.log(`${file.split("/").pop()}: ${issues.numErrors} errors, ${issues.numWarnings} warnings (glTF validator)`);
    if (issues.numErrors + issues.numWarnings) { bad = 1; console.log(issues.messages.slice(0, 5)); }
  }
  process.exit(bad);
})();
