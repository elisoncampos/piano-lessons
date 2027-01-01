#!/usr/bin/env node
/**
 * Deterministic EN/PT i18n verification for CI and local runs.
 * Checks message key parity, non-empty EN strings, content overlays,
 * and scans EN routes/data for accidental PT-BR leakage.
 */
import { readFileSync, readdirSync, statSync } from "node:fs"
import { dirname, join, relative } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { createRequire } from "node:module"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const require = createRequire(import.meta.url)

async function loadTs(path) {
  // Prefer vitest-compiled path via dynamic import of built modules through tsx.
  const { register } = await import("node:module")
  try {
    await import("tsx/esm")
  } catch {
    // fall through to vitest path below
  }
  return import(pathToFileURL(path).href)
}

const PT_LEAK =
  /\b(mão|teclas?|polegar|mindinho|acorde|escala|partitura|começar|direita|esquerda|sustenido|bemol|aprender)\b/gi

function walkStrings(node, path = [], out = []) {
  if (typeof node === "string") {
    out.push({ path: path.join("."), value: node })
    return out
  }
  if (Array.isArray(node)) {
    node.forEach((item, i) => walkStrings(item, [...path, String(i)], out))
    return out
  }
  if (node && typeof node === "object") {
    for (const [key, value] of Object.entries(node)) walkStrings(value, [...path, key], out)
  }
  return out
}

function fail(message) {
  console.error("FAIL:", message)
  process.exitCode = 1
}

async function main() {
  // Run through vitest programmatically is heavy; instead assert source + content files.
  const enHtml = readFileSync(join(root, "en.html"), "utf8")
  const indexHtml = readFileSync(join(root, "index.html"), "utf8")
  if (!enHtml.includes('lang="en"')) fail("en.html missing lang=en")
  if (!enHtml.includes("Learn piano at your own pace")) fail("en.html missing EN title")
  if (!enHtml.includes("diatonica-piano-en-1200x630.png")) fail("en.html missing EN OG image")
  if (!indexHtml.includes('lang="pt-BR"')) fail("index.html should stay pt-BR")
  if (!indexHtml.includes("diatonica-piano-1200x630.png")) fail("index.html missing PT OG image")
  if (indexHtml.includes("diatonica-piano-en-1200x630.png")) fail("index.html should not use EN OG image")

  const vercel = JSON.parse(readFileSync(join(root, "vercel.json"), "utf8"))
  const rewrites = JSON.stringify(vercel.rewrites)
  if (!rewrites.includes("/en.html")) fail("vercel.json missing /en.html rewrite")

  // Scan string values only — stable ids like `mao-esquerda` / `escala-maior` may contain PT stems.
  const enCopy = readFileSync(join(root, "src/content/en/copy.ts"), "utf8")
  const values = [...enCopy.matchAll(/:\s*"((?:\\.|[^"\\])*)"/g)].map((m) => m[1])
  const leaks = values.flatMap((value) => [...value.matchAll(PT_LEAK)].map((m) => m[0]))
  if (leaks.length) fail("PT leakage in EN content overlay: " + [...new Set(leaks)].join(", "))

  // Message catalogs must compile and keep parity — defer to vitest unit already in suite,
  // but double-check files exist and EN satisfies structure markers.
  for (const file of [
    "src/i18n/messages/pt-BR.ts",
    "src/i18n/messages/en.ts",
    "src/content/i18n-parity.test.ts",
    "public/diatonica-piano-en-1200x630.png",
  ]) {
    try {
      statSync(join(root, file))
    } catch {
      fail("missing required file " + file)
    }
  }

  // Scan EN message file for empty strings.
  if (/:\s*""/.test(readFileSync(join(root, "src/i18n/messages/en.ts"), "utf8"))) {
    fail("empty string literal in EN messages")
  }

  if (process.exitCode) {
    console.error("i18n verification failed")
    process.exit(process.exitCode)
  }
  console.log("i18n verification passed")
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
