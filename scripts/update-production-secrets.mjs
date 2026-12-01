import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseEnv } from "node:util";

const values = parseEnv(readFileSync(".env.wrangler-secrets", "utf8"));
const secrets = Object.fromEntries(
  Object.entries(values).map(([name, text]) => [name, { name, text, type: "secret_text" }]),
);
const directory = mkdtempSync(join(tmpdir(), "oftc-secrets-"));

try {
  const file = join(directory, "secrets.json");
  writeFileSync(file, JSON.stringify({ secrets }), { mode: 0o600 });
  const result = spawnSync(
    "cf",
    ["workers", "secrets", "bulk-edit", "--worker", "oneforthecity", "--file", file],
    { stdio: ["ignore", "ignore", "inherit"] },
  );
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  rmSync(directory, { recursive: true, force: true });
}
