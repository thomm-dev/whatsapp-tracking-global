/**
 * Sobe as variáveis do .env para o Vercel (production + preview) preservando
 * UTF-8 — o Node escreve stdin como UTF-8, ao contrário do pipe do PowerShell 5.1,
 * que converte para ASCII e corrige acentos ("Ligação" -> "Liga??o").
 *
 * Uso: node scripts/push-env-to-vercel.js [NOME_VAR ...]
 * Sem argumentos, sobe todas (exceto NEXT_PUBLIC_* e LP_* vazias).
 */
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const ENV_FILE = path.join(ROOT, ".env");

function parseEnv(filePath) {
  const text = fs
    .readFileSync(filePath, "utf8")
    .replace(/^\uFEFF/, ""); // remove BOM, se houver

  const map = new Map();

  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (match) map.set(match[1], match[2]);
  }

  return map;
}

function pushVar(name, value) {
  return new Promise((resolve) => {
    // shell:true no Windows resolve o npx.cmd; stdin do Node é UTF-8 sem BOM.
    const child = spawn(
      "npx",
      [
        "vercel",
        "env",
        "add",
        name,
        "--environment",
        "production,preview",
        "--sensitive",
        "--force",
        "--yes",
      ],
      { cwd: ROOT, shell: true },
    );

    let out = "";
    child.stdout.on("data", (d) => (out += d.toString()));
    child.stderr.on("data", (d) => (out += d.toString()));

    child.on("close", (code) => {
      const ok = code === 0 && /Overrode|Added|Success/i.test(out);
      console.log(`${ok ? "OK  " : "FAIL"} ${name} (exit ${code})`);
      if (!ok) console.log(out.trim());
      resolve(ok);
    });

    child.on("error", (err) => {
      console.log(`FAIL ${name}: ${err.message}`);
      resolve(false);
    });

    child.stdin.write(value);
    child.stdin.end();
  });
}

async function main() {
  if (!fs.existsSync(ENV_FILE)) {
    console.error(`.env não encontrado em ${ENV_FILE}`);
    process.exit(1);
  }

  const env = parseEnv(ENV_FILE);
  const requested = process.argv.slice(2);

  const names = (requested.length > 0 ? requested : [...env.keys()]).filter(
    (name) => {
      if (requested.includes(name)) return true;
      const value = env.get(name);
      if (!value) return false; // ignora vazias (ex.: LP_API_URL)
      if (name.startsWith("NEXT_PUBLIC_") || name.startsWith("LP_")) return false;
      return true;
    },
  );

  console.log(`Subindo ${names.length} variável(is) para o Vercel...`);

  let failures = 0;
  for (const name of names) {
    const value = env.get(name);
    if (value === undefined) {
      console.log(`SKIP ${name} (não existe no .env)`);
      continue;
    }
    const ok = await pushVar(name, value);
    if (!ok) failures += 1;
  }

  if (failures > 0) {
    console.error(`\n${failures} variável(is) falharam.`);
    process.exit(1);
  }

  console.log("\nConcluído. Reimplante (npx vercel deploy --prod --yes) para aplicar.");
}

main();
