import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto"
import { mkdirSync } from "node:fs"
import { dirname } from "node:path"
import type { IncomingMessage, ServerResponse } from "node:http"
import { DatabaseSync } from "node:sqlite"
import { ZodError } from "zod"
import * as schema from "./schema.ts"
import type { Session, User } from "./schema.ts"

const lifetime = 30 * 86400
const maxBody = 4 * 1024 * 1024
const secret = () => randomBytes(24).toString("base64url")
const digest = (text: string) => createHash("sha256").update(text).digest("hex")

class Problem extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}
const unauthorized = () => new Problem(401, "A sessão expirou. Entre novamente para sincronizar.")
const invalid = () => new Problem(400, "E-mail ou senha incorretos.")
const busy = () => new Problem(429, "Muitas tentativas. Espere alguns minutos e tente novamente.")

let hashing = 0
async function derive(password: string, salt: string) {
  if (hashing >= 4) throw busy()
  hashing++
  try {
    return await new Promise<Buffer>((resolve, reject) => {
      scrypt(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }, (err, key) =>
        err ? reject(err) : resolve(key)
      )
    })
  } finally {
    hashing--
  }
}
async function encode(password: string) {
  const salt = secret()
  return salt + "." + (await derive(password, salt)).toString("hex")
}
async function matches(password: string, encoded?: string) {
  const [salt, hash] = encoded?.split(".") ?? [secret(), ""]
  const given = await derive(password, salt)
  return !!hash && timingSafeEqual(given, Buffer.from(hash, "hex"))
}
async function readBody(req: IncomingMessage) {
  if (req.headers["content-type"]?.split(";")[0] !== "application/json") throw new Problem(415, "Envie JSON.")
  let size = 0
  const parts: Buffer[] = []
  for await (const chunk of req) {
    size += chunk.length
    if (size > maxBody)
      throw new Problem(413, "O progresso excedeu o limite de 4 MB. Exporte uma cópia em Conta.")
    parts.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString()) as unknown
  } catch {
    throw new Problem(400, "Dados inválidos.")
  }
}
type Row = User & {
  password: string
  recovery: string
  revision: number
  data: string | null
  mutation: string | null
}
function account(row: Row): User {
  const { id, name, email, target } = row
  return { id, name, email, target }
}
function session(row: Row): Session {
  return {
    user: account(row),
    revision: row.revision,
    mutation: row.mutation,
    data: row.data ? JSON.parse(row.data) : null,
  }
}

export function createApi(
  file = process.env.TONICA_DB ?? ".data/tonica.sqlite",
  origin = process.env.TONICA_ORIGIN
) {
  if (file !== ":memory:") mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(file)
  db.exec(`
    PRAGMA foreign_keys=ON;
    PRAGMA busy_timeout=5000;
    PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, target INTEGER NOT NULL,
      password TEXT NOT NULL, recovery TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0, data TEXT, mutation TEXT
    ) STRICT;
    CREATE TABLE IF NOT EXISTS sessions (
      hash TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS owner_idx ON sessions(owner);
    CREATE INDEX IF NOT EXISTS expiry_idx ON sessions(expires);
  `)
  const secure = origin?.startsWith("https://")
  const cookie = secure ? "__Host-tonica" : "tonica-session"
  const limits = new Map<string, { until: number; count: number }>()
  function limit(key: string, max: number) {
    const now = Date.now()
    if (limits.size > 2000) for (const [k, v] of limits) if (v.until < now) limits.delete(k)
    const item = limits.get(key)
    if (!item || item.until < now) {
      if (limits.size >= 10000) throw busy()
      limits.set(key, { count: 1, until: now + 5 * 60000 })
    } else if (++item.count > max) throw busy()
  }
  const lookup = (email: string) =>
    db.prepare("SELECT * FROM users WHERE email=?").get(email) as Row | undefined

  async function route(req: IncomingMessage, res: ServerResponse, path: string) {
    const host = req.headers.host
    const expected = origin ?? "http://" + host
    // In local mode accept only loopback hosts. For a public proxy pin its HTTPS origin explicitly.
    if (!origin && !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host ?? ""))
      throw new Problem(403, "Configure TONICA_ORIGIN para este endereço.")
    if (
      req.headers["sec-fetch-site"] === "cross-site" ||
      (req.headers.origin && req.headers.origin !== expected) ||
      (req.method !== "GET" && req.headers.origin !== expected)
    )
      throw new Problem(403, "Origem inválida.")
    const token = req.headers.cookie
      ?.split(/;\s*/)
      .find((v) => v.startsWith(cookie + "="))
      ?.slice(cookie.length + 1)
    const hash = digest(token ?? "")
    const current = () =>
      db
        .prepare("SELECT u.* FROM sessions s JOIN users u ON s.owner=u.id WHERE s.hash=? AND s.expires>?")
        .get(hash, Date.now()) as Row | undefined
    function requireOwner(id: string) {
      const user = current()
      if (!user || user.id !== id) throw unauthorized()
      return user
    }
    function setCookie(value: string) {
      res.setHeader(
        "Set-Cookie",
        cookie +
          "=" +
          value +
          "; HttpOnly; SameSite=Lax; Path=/; Max-Age=" +
          (value ? lifetime : 0) +
          (secure ? "; Secure" : "")
      )
    }
    function start(row: Row, code?: string) {
      const key = secret()
      db.prepare("DELETE FROM sessions WHERE expires<=? OR hash=?").run(Date.now(), hash)
      db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(digest(key), row.id, Date.now() + lifetime * 1000)
      setCookie(key)
      return { ...session(row), code }
    }
    if (path === "GET /api/session") {
      const user = current()
      if (!user) return { user: null }
      if (req.headers["if-none-match"] === '"' + user.id + "-" + user.revision + '"')
        return { user: account(user), unchanged: true }
      return session(user)
    }
    const ip = req.socket.remoteAddress ?? "local"
    const auth = [
      "POST /api/login",
      "POST /api/register",
      "POST /api/recover",
      "PUT /api/password",
      "DELETE /api/account",
    ].includes(path)
    if (auth) limit("ip:" + ip, 60)
    const input = await readBody(req)
    if (path === "POST /api/register") {
      const { email, password, name, target, data } = schema.register.parse(input)
      limit(email, 10)
      const encoded = await encode(password)
      const code = secret()
      const result = db
        .prepare(
          "INSERT OR IGNORE INTO users(id,email,name,target,password,recovery,data) VALUES(?,?,?,?,?,?,?)"
        )
        .run(randomUUID(), email, name, target, encoded, digest(code), data ? JSON.stringify(data) : null)
      if (!result.changes) throw new Problem(409, "Este e-mail já tem uma conta. Tente entrar.")
      return start(lookup(email)!, code)
    }
    if (path === "POST /api/login") {
      const { email, password } = schema.login.parse(input)
      limit(email, 10)
      const row = lookup(email)
      if (!(await matches(password, row?.password)) || !row) throw invalid()
      const fresh = lookup(email)
      if (!fresh || fresh.password !== row.password) throw invalid()
      limits.delete(email)
      return start(fresh)
    }
    if (path === "POST /api/recover" || path === "PUT /api/password") {
      const recovery = path === "POST /api/recover"
      const body = recovery ? schema.recover.parse(input) : schema.changePassword.parse(input)
      const row = "email" in body ? lookup(body.email) : requireOwner(body.id)
      limit("reset:" + ("email" in body ? body.email : body.id), 10)
      if ("code" in body) {
        if (!row || row.recovery !== digest(body.code))
          throw new Problem(400, "E-mail ou código de recuperação incorretos.")
      } else if (!row || !(await matches(body.current, row.password))) throw invalid()
      const encoded = await encode(body.password)
      if ("id" in body) requireOwner(body.id)
      const code = secret()
      const updated = db
        .prepare("UPDATE users SET password=?, recovery=? WHERE id=? AND password=?")
        .run(encoded, digest(code), row.id, row.password)
      if (!updated.changes) throw unauthorized()
      db.prepare("DELETE FROM sessions WHERE owner=?").run(row.id)
      limits.delete(row.email)
      return start(lookup(row.email)!, code)
    }
    if (path === "POST /api/logout") {
      const row = current()
      if (row && row.id !== schema.logout.parse(input).id) throw unauthorized()
      db.prepare("DELETE FROM sessions WHERE hash=?").run(hash)
      setCookie("")
      return { ok: true }
    }
    if (path === "DELETE /api/account") {
      const { id, password } = schema.deletion.parse(input)
      const row = requireOwner(id)
      limit("delete:" + id, 10)
      if (!(await matches(password, row.password))) throw invalid()
      if (requireOwner(id).password !== row.password) throw unauthorized()
      db.prepare("DELETE FROM users WHERE id=?").run(id)
      setCookie("")
      return { ok: true }
    }
    if (path === "PUT /api/profile") {
      const { id, name, target } = schema.profileUpdate.parse(input)
      const row = requireOwner(id)
      db.prepare("UPDATE users SET name=?,target=? WHERE id=?").run(name, target, id)
      return { ...account(row), name, target }
    }
    if (path === "PUT /api/progress") {
      if (!current()) throw unauthorized()
      const { id, revision, mutation, data } = schema.progress.parse(input)
      const row = requireOwner(id)
      if (row.mutation === mutation) return { revision: row.revision }
      const result = db
        .prepare("UPDATE users SET data=?,mutation=?,revision=revision+1 WHERE id=? AND revision=?")
        .run(JSON.stringify(data), mutation, id, revision)
      if (!result.changes) throw new Problem(409, "Há outro treino salvo. Escolha a versão em Conta.")
      return { revision: revision + 1 }
    }
    throw new Problem(404, "Rota inexistente.")
  }

  function handle(req: IncomingMessage, res: ServerResponse, next: () => void) {
    const url = (req.url ?? "").split("?")[0]
    if (!url.startsWith("/api/")) return next()
    res.setHeader("Cache-Control", "no-store")
    res.setHeader("Content-Type", "application/json; charset=utf-8")
    res.setHeader("X-Content-Type-Options", "nosniff")
    void route(req, res, req.method + " " + url)
      .then((result) => res.end(JSON.stringify(result)))
      .catch((err) => {
        const problem =
          err instanceof Problem
            ? err
            : err instanceof ZodError
              ? new Problem(
                  400,
                  url === "/api/progress"
                    ? "Falha ao validar o progresso. Exporte uma cópia em Minha conta."
                    : "Confira os dados. Use e-mail válido e senha com 10 a 128 caracteres."
                )
              : new Problem(500, "Não foi possível salvar agora. Tente novamente.")
        res.statusCode = problem.status
        res.end(JSON.stringify({ error: problem.message }))
      })
  }
  return { handle, close: () => db.close() }
}
