// Shared helpers for the load-test user scripts. Reads .env.loadtest (or the shell env).
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const envFile = fileURLToPath(new URL("../../.env.loadtest", import.meta.url));
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

export function need(name) {
  const v = process.env[name];
  if (!v) {
    console.error(`missing ${name}. put it in .env.loadtest (see scripts/loadtest/README.md)`);
    process.exit(1);
  }
  return v;
}

export const URL_ = () => need("SUPABASE_URL").replace(/\/$/, "");
export const DOMAIN = () => process.env.LOADTEST_EMAIL_DOMAIN || "loadtest.example.com";

export async function call(path, { key, token, method = "GET", body, headers = {} } = {}) {
  const res = await fetch(URL_() + path, {
    method,
    headers: {
      apikey: key,
      authorization: `Bearer ${token ?? key}`,
      "content-type": "application/json",
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${typeof data === "string" ? data : JSON.stringify(data)}`);
  return data;
}

/** Run fn over items with a fixed number of workers. */
export async function pool(items, workers, fn) {
  let i = 0;
  const out = [];
  await Promise.all(
    Array.from({ length: workers }, async () => {
      while (i < items.length) {
        const idx = i++;
        out[idx] = await fn(items[idx], idx);
      }
    }),
  );
  return out;
}
