// Shared helpers (no dependencies)
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const ROOT = path.resolve(__dirname, "..");
const p = (...a) => path.join(ROOT, ...a);
const gitBlobSha = (buf) => crypto.createHash("sha1").update(Buffer.concat([Buffer.from("blob " + buf.length + "\0"), buf])).digest("hex");
const sha256 = (buf) => crypto.createHash("sha256").update(buf).digest("hex");
module.exports = { ROOT, p, fs, path, gitBlobSha, sha256 };