/* Helper: load constants.js (browser-style global) into a Node sandbox
   so tests can access the VSC object without modifying the extension source. */

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function loadVSC() {
  const src = fs.readFileSync(path.join(__dirname, "..", "constants.js"), "utf8");
  // `const VSC = ...` does not attach to the sandbox object, so we append a
  // trailing expression and rely on vm returning the last completion value.
  return vm.runInNewContext(src + "\n;VSC;", {});
}

module.exports = { loadVSC };
