/* eslint-disable no-console */
// Copies the lightweight single-threaded Stockfish WASM build into public/ so
// the browser can load it as a Web Worker. CRA serves files from public/ as-is.

const fs = require("fs");
const path = require("path");

const FILES = [
  "stockfish-19-lite-single.js",
  "stockfish-19-lite-single.wasm",
];
const LICENSE_FILE = "Copying.txt";

function findStockfishRoot() {
  const searchPaths = [
    path.join(__dirname, "../node_modules/stockfish"),
    path.join(__dirname, "../../node_modules/stockfish"),
  ];
  for (const candidate of searchPaths) {
    if (fs.existsSync(path.join(candidate, "package.json"))) {
      return candidate;
    }
  }
  return path.dirname(
    require.resolve("stockfish/package.json", {
      paths: [path.join(__dirname, "..")],
    })
  );
}

function copyStockfish() {
  const root = findStockfishRoot();
  const destDir = path.join(__dirname, "../public/stockfish");
  fs.mkdirSync(destDir, { recursive: true });

  for (const file of FILES) {
    const from = path.join(root, "bin", file);
    if (!fs.existsSync(from)) {
      throw new Error(`Missing Stockfish file: ${from}`);
    }
    fs.copyFileSync(from, path.join(destDir, file));
  }

  const licenseFrom = path.join(root, LICENSE_FILE);
  if (fs.existsSync(licenseFrom)) {
    fs.copyFileSync(licenseFrom, path.join(destDir, LICENSE_FILE));
  }
}

copyStockfish();
