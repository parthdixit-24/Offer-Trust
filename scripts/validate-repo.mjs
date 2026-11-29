import { execSync } from "child_process";
import fs from "fs";
import path from "path";

const REQUIRED_DOCS = [
  "README.md",
  "EVALUATION.md",
  "SUBMISSION_CHECKLIST.md",
  "docs/REQUIREMENTS.md",
  "docs/TESTING.md",
  "docs/ACCESSIBILITY.md",
  "GOOGLE_AUTH_SETUP.md",
  "VAULT_ARCHITECTURE.md",
  "STORAGE_SETUP.md",
];

const SECRET_PATTERNS = [
  /GOCSPX-[A-Za-z0-9_-]{10,}/,
  /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/,
  /AKIA[0-9A-Z]{16}/,
];

function run(cmd) {
  return execSync(cmd, { encoding: "utf8" }).trim();
}

const isGit = fs.existsSync(path.join(process.cwd(), ".git"));
let totalBytes = 0;
let fileCount = 0;
const largest = [];
const secretHits = [];

if (isGit) {
  const files = run("git ls-files").split(/\r?\n/).filter(Boolean);
  fileCount = files.length;
  for (const f of files) {
    if (!fs.existsSync(f)) continue;
    const stat = fs.statSync(f);
    totalBytes += stat.size;
    largest.push({ file: f, size: stat.size });
    if (stat.size < 512_000 && !f.endsWith(".png") && !f.endsWith(".ico")) {
      const content = fs.readFileSync(f, "utf8");
      for (const pat of SECRET_PATTERNS) {
        if (pat.test(content)) {
          secretHits.push({ file: f, pattern: pat.source });
        }
      }
    }
  }
  largest.sort((a, b) => b.size - a.size);
}

const missingDocs = REQUIRED_DOCS.filter((d) => !fs.existsSync(d));
const branches = isGit ? run("git branch --list").split(/\r?\n/).filter(Boolean) : [];

console.log("=== OfferTrust Repository Validation ===");
console.log(`Git initialized: ${isGit}`);
console.log(`Local branches (${branches.length}): ${branches.join(", ") || "none"}`);
console.log(`Tracked files: ${fileCount}`);
console.log(`Total tracked size: ${(totalBytes / 1024).toFixed(2)} KB (${totalBytes} bytes)`);
console.log("Top 5 largest tracked files:");
for (const item of largest.slice(0, 5)) {
  console.log(`  - ${item.file}: ${(item.size / 1024).toFixed(2)} KB`);
}
console.log(`Missing required docs: ${missingDocs.length ? missingDocs.join(", ") : "None"}`);
console.log(`Potential secret hits: ${secretHits.length}`);

if (totalBytes > 7_000_000) {
  console.error("FAIL: Tracked repository size exceeds 7 MB safety threshold.");
  process.exit(1);
}
if (secretHits.length > 0) {
  console.error("FAIL: Potential secrets detected:", secretHits);
  process.exit(1);
}
if (missingDocs.length > 0) {
  console.error("FAIL: Missing required documentation:", missingDocs);
  process.exit(1);
}
if (isGit && branches.length !== 1) {
  console.error("FAIL: Repository must have exactly 1 branch (main).");
  process.exit(1);
}
console.log("PASS: Repository meets size, branch, documentation, and secret hygiene rules.");
