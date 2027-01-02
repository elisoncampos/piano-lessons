import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto"
import type { Client, InStatement, ResultSet } from "@libsql/client"
import type { IncomingMessage, ServerResponse } from "node:http"
import { privateLibrary } from "./private-library.ts"
import { ZodError } from "zod"
import * as schema from "./schema.ts"
import type { Session, User } from "./schema.ts"
import { jwtSigningSecret, lifetimeSeconds, passwordVersion, signJwt, verifyJwt } from "./jwt.ts"

const maxBody = 4 * 1024 * 1024
const secret = () => randomBytes(24).toString("base64url")
const digest = (text: string) => createHash("sha256").update(text).digest("hex")

type ErrorCode =
  | "SESSION_EXPIRED"
  | "INVALID_CREDENTIALS"
  | "INVALID_RECOVERY"
  | "EMAIL_EXISTS"
  | "RATE_LIMITED"
  | "PROGRESS_CONFLICT"
  | "PROGRESS_TOO_LARGE"
  | "INVALID_JSON"
  | "INVALID_ORIGIN"
  | "ORIGIN_REQUIRED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "INVALID_INPUT"
  | "VALIDATION_FAILED"
  | "PROGRESS_VALIDATION_FAILED"
  | "SERVER_ERROR"

const ERROR_COPY: Record<ErrorCode, { "pt-BR": string; en: string }> = {
  SESSION_EXPIRED: {
    "pt-BR": "A sessão expirou. Entre novamente para sincronizar.",
    en: "Your session expired. Log in again to sync.",
  },
  INVALID_CREDENTIALS: {
    "pt-BR": "E-mail ou senha incorretos.",
    en: "Incorrect email or password.",
  },
  INVALID_RECOVERY: {
    "pt-BR": "E-mail ou código de recuperação incorretos.",
    en: "Incorrect email or recovery code.",
  },
  EMAIL_EXISTS: {
    "pt-BR": "Este e-mail já tem uma conta. Tente entrar.",
    en: "This email already has an account. Try logging in.",
  },
  RATE_LIMITED: {
    "pt-BR": "Muitas tentativas. Espere alguns minutos e tente novamente.",
    en: "Too many attempts. Wait a few minutes and try again.",
  },
  PROGRESS_CONFLICT: {
    "pt-BR": "Há outro treino salvo. Escolha a versão em Conta.",
    en: "There’s another saved practice session. Choose a version in Account.",
  },
  PROGRESS_TOO_LARGE: {
    "pt-BR": "O progresso excedeu o limite de 4 MB. Exporte uma cópia em Conta.",
    en: "Progress exceeded the 4 MB limit. Export a copy from Account.",
  },
  INVALID_JSON: {
    "pt-BR": "Envie JSON.",
    en: "Send JSON.",
  },
  INVALID_ORIGIN: {
    "pt-BR": "Origem inválida.",
    en: "Invalid origin.",
  },
  ORIGIN_REQUIRED: {
    "pt-BR": "Configure TONICA_ORIGIN para este endereço.",
    en: "Configure TONICA_ORIGIN for this address.",
  },
  FORBIDDEN: {
    "pt-BR": "Acesso restrito.",
    en: "Access restricted.",
  },
  NOT_FOUND: {
    "pt-BR": "Rota inexistente.",
    en: "Route not found.",
  },
  INVALID_INPUT: {
    "pt-BR": "Dados inválidos.",
    en: "Invalid data.",
  },
  VALIDATION_FAILED: {
    "pt-BR": "Confira os dados. Use e-mail válido e senha com 10 a 128 caracteres.",
    en: "Check your details. Use a valid email and a password of 10–128 characters.",
  },
  PROGRESS_VALIDATION_FAILED: {
    "pt-BR": "Falha ao validar o progresso. Exporte uma cópia em Minha conta.",
    en: "Could not validate progress. Export a copy from My account.",
  },
  SERVER_ERROR: {
    "pt-BR": "Não foi possível salvar agora. Tente novamente.",
    en: "Couldn’t save right now. Try again.",
  },
}

class Problem extends Error {
  status: number
  code: ErrorCode
  constructor(status: number, code: ErrorCode) {
    super(code)
    this.status = status
    this.code = code
  }
}
const unauthorized = () => new Problem(401, "SESSION_EXPIRED")
const invalid = () => new Problem(400, "INVALID_CREDENTIALS")
const busy = () => new Problem(429, "RATE_LIMITED")

function requestLocale(req: IncomingMessage): "pt-BR" | "en" {
  const cookie = String(req.headers.cookie ?? "")
  if (/(?:^|;\s*)diatonica-locale=en(?:;|$)/.test(cookie)) return "en"
  const accept = String(req.headers["accept-language"] ?? "").toLowerCase()
  if (accept.startsWith("en") || accept.includes(",en")) return "en"
  return "pt-BR"
}

function problemBody(problem: Problem, locale: "pt-BR" | "en") {
  return {
    error: ERROR_COPY[problem.code][locale],
    code: problem.code,
  }
}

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
  if (req.headers["content-type"]?.split(";")[0] !== "application/json")
    throw new Problem(415, "INVALID_JSON")
  if (Number(req.headers["content-length"]) > maxBody) throw new Problem(413, "PROGRESS_TOO_LARGE")
  // Vercel can provide an already parsed JSON body. Vite and node:http expose a stream.
  if ("body" in req && req.body !== undefined) return req.body
  let size = 0
  const parts: Buffer[] = []
  for await (const chunk of req) {
    size += chunk.length
    if (size > maxBody) throw new Problem(413, "PROGRESS_TOO_LARGE")
    parts.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString()) as unknown
  } catch {
    throw new Problem(400, "INVALID_INPUT")
  }
}
type Row = User & {
  password: string
  recovery: string
  revision: number
  data: string | null
  mutation: string | null
}
function isAdmin(id: string) {
  return !!id && id === process.env.ADMIN_USER_ID
}
function account(row: Row): User {
  const { id, name, email, target } = row
  return { id, name, email, target, ...(isAdmin(id) ? { admin: true } : {}) }
}
function session(row: Row, token?: string): Session {
  return {
    user: account(row),
    revision: row.revision,
    mutation: row.mutation,
    data: row.data ? JSON.parse(row.data) : null,
    ...(token ? { token } : {}),
  }
}

function firstUser(result: ResultSet) {
  return result.rows[0] as unknown as Row | undefined
}

/** Accept the configured public origin and its www/apex twin. */
export function allowedOrigins(origin?: string, host?: string) {
  const allowed = new Set<string>()
  if (origin) {
    allowed.add(origin)
    try {
      const url = new URL(origin)
      const twin = url.hostname.startsWith("www.")
        ? url.hostname.slice(4)
        : url.hostname.includes(".")
          ? "www." + url.hostname
          : ""
      if (twin) allowed.add(url.protocol + "//" + twin)
    } catch {
      // Ignore malformed configured origins; callers still fail closed.
    }
  }
  if (host && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host)) {
    allowed.add("http://" + host)
    allowed.add("https://" + host)
  }
  return allowed
}

function readBearer(req: IncomingMessage) {
  const header = req.headers.authorization
  if (!header?.startsWith("Bearer ")) return
  const token = header.slice("Bearer ".length).trim()
  return token || undefined
}

function readCookieToken(req: IncomingMessage, cookie: string) {
  return req.headers.cookie
    ?.split(/;\s*/)
    .find((v) => v.startsWith(cookie + "="))
    ?.slice(cookie.length + 1)
}

type Options = { origin?: string; ready?: Promise<void>; vercel?: boolean }

export function accountApi(db: Client, { origin, ready, vercel }: Options) {
  // Touch the signing secret once so production misconfig surfaces early in process logs, not per-request.
  jwtSigningSecret()
  const secure = origin?.startsWith("https://")
  const cookie = secure ? "__Host-tonica" : "tonica-session"

  // All function instances share the same five-minute counters. Never store raw IPs or emails here.
  async function limit(ip: string, subject: string) {
    const now = Date.now()
    const hit = (key: string, max: number) => ({
      sql: `INSERT INTO attempts(bucket, expires, hits) VALUES (?, ?, 1)
            ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 WHERE hits<?`,
      args: [digest(key), now + 300000, max],
    })
    const counts = await db.batch([
      { sql: "DELETE FROM attempts WHERE expires<=?", args: [now] },
      hit("ip:" + ip, 60),
      hit(subject, 10),
    ])
    if (counts.slice(1).some((result) => !result.rowsAffected)) throw busy()
  }

  async function route(req: IncomingMessage, res: ServerResponse, path: string) {
    const host = req.headers.host
    const allowed = allowedOrigins(origin, host)
    const bearer = readBearer(req)
    // Local mode without TONICA_ORIGIN accepts only loopback hosts.
    if (!origin && !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host ?? ""))
      throw new Problem(403, "ORIGIN_REQUIRED")

    // Cookie CSRF: allow configured origin, www/apex twin, loopback, and same-site fetches.
    // Bearer tokens are for intentional API clients and skip Origin matching.
    if (!bearer) {
      const site = req.headers["sec-fetch-site"]
      const reqOrigin = req.headers.origin
      const crossSite = site === "cross-site"
      const originBlocked = !!reqOrigin && !allowed.has(reqOrigin)
      const mutationMissingOrigin = req.method !== "GET" && !reqOrigin && site !== "same-origin" && site !== "same-site" && site !== "none"
      if (crossSite || originBlocked || mutationMissingOrigin) throw new Problem(403, "INVALID_ORIGIN")
    }

    const token = bearer || readCookieToken(req, cookie)

    const lookup = async (email: string) =>
      firstUser(
        await db.execute({
          sql: "SELECT * FROM users WHERE email=?",
          args: [email],
        })
      )
    async function current() {
      if (!token) return
      const claims = verifyJwt(token)
      if (!claims) return
      const user = firstUser(
        await db.execute({
          sql: "SELECT * FROM users WHERE id=?",
          args: [claims.sub],
        })
      )
      if (!user || passwordVersion(user.password) !== claims.pv) return
      return user
    }
    async function requireOwner(id: string) {
      const user = await current()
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
          (value ? lifetimeSeconds : 0) +
          (secure ? "; Secure" : "")
      )
    }

    async function start(id: string, password: string, code?: string, changes: InStatement[] = []) {
      const results = await db.batch([
        ...changes,
        { sql: "SELECT * FROM users WHERE id=? AND password=?", args: [id, password] },
      ])
      const row = firstUser(results[results.length - 1])
      if (!row) {
        if (path === "POST /api/register") throw new Problem(409, "EMAIL_EXISTS")
        throw unauthorized()
      }
      const jwt = signJwt(row.id, row.password)
      setCookie(jwt)
      return { ...session(row, jwt), code }
    }
    await ready
    if (path === "GET /api/library") {
      const user = await current()
      if (!user) throw unauthorized()
      if (!isAdmin(user.id)) throw new Problem(403, "FORBIDDEN")
      return privateLibrary()
    }
    if (path === "GET /api/session") {
      const user = await current()
      if (!user) return { user: null }
      if (req.headers["if-none-match"] === '"' + user.id + "-" + user.revision + '"')
        return { user: account(user), unchanged: true }
      return session(user)
    }
    const ip = vercel
      ? String(req.headers["x-vercel-forwarded-for"] ?? "unknown")
      : (req.socket.remoteAddress ?? "local")
    const input = await readBody(req)
    if (path === "POST /api/register") {
      const { email, password, name, target, data } = schema.register.parse(input)
      await limit(ip, "register:" + email)
      const encoded = await encode(password)
      const id = randomUUID()
      const code = secret()
      return start(id, encoded, code, [
        {
          sql: "INSERT INTO users(id,email,name,target,password,recovery,data) VALUES(?,?,?,?,?,?,?) ON CONFLICT(email) DO NOTHING",
          args: [id, email, name, target, encoded, digest(code), data ? JSON.stringify(data) : null],
        },
      ])
    }
    if (path === "POST /api/login") {
      const { email, password } = schema.login.parse(input)
      await limit(ip, "login:" + email)
      const row = await lookup(email)
      if (!(await matches(password, row?.password)) || !row) throw invalid()
      return start(row.id, row.password, undefined, [
        { sql: "DELETE FROM attempts WHERE bucket=?", args: [digest("login:" + email)] },
      ])
    }
    if (path === "POST /api/recover" || path === "PUT /api/password") {
      const recovery = path === "POST /api/recover"
      const body = recovery ? schema.recover.parse(input) : schema.changePassword.parse(input)
      await limit(ip, "reset:" + ("email" in body ? body.email : body.id))
      const row = "email" in body ? await lookup(body.email) : await requireOwner(body.id)
      if ("code" in body) {
        if (!row || row.recovery !== digest(body.code)) throw new Problem(400, "INVALID_RECOVERY")
      } else if (!row || !(await matches(body.current, row.password))) throw invalid()
      const encoded = await encode(body.password)
      const code = secret()
      return start(row.id, encoded, code, [
        {
          sql: "UPDATE users SET password=?, recovery=? WHERE id=? AND password=?",
          args: [encoded, digest(code), row.id, row.password],
        },
        { sql: "DELETE FROM attempts WHERE bucket=?", args: [digest("login:" + row.email)] },
      ])
    }
    if (path === "POST /api/logout") {
      const row = await current()
      if (row && row.id !== schema.logout.parse(input).id) throw unauthorized()
      setCookie("")
      return { ok: true }
    }
    if (path === "DELETE /api/account") {
      const { id, password } = schema.deletion.parse(input)
      await limit(ip, "delete:" + id)
      const row = await requireOwner(id)
      if (!(await matches(password, row.password))) throw invalid()
      const deleted = await db.execute({
        sql: "DELETE FROM users WHERE id=? AND password=?",
        args: [id, row.password],
      })
      if (!deleted.rowsAffected) throw unauthorized()
      setCookie("")
      return { ok: true }
    }
    if (path === "PUT /api/profile") {
      const { id, name, target } = schema.profileUpdate.parse(input)
      await requireOwner(id)
      const updated = await db.execute({
        sql: "UPDATE users SET name=?,target=? WHERE id=? RETURNING id,name,email,target",
        args: [name, target, id],
      })
      if (!updated.rows.length) throw unauthorized()
      return account(firstUser(updated)!)
    }
    if (path === "PUT /api/progress") {
      if (!token) throw unauthorized()
      const { id, revision, mutation, data } = schema.progress.parse(input)
      await requireOwner(id)
      const result = await db.execute({
        sql: "UPDATE users SET data=?,mutation=?,revision=revision+1 WHERE id=? AND revision=? AND mutation IS NOT ?",
        args: [JSON.stringify(data), mutation, id, revision, mutation],
      })
      if (result.rowsAffected) return { revision: revision + 1 }
      const row = await requireOwner(id)
      if (row.mutation === mutation) return { revision: row.revision }
      throw new Problem(409, "PROGRESS_CONFLICT")
    }
    throw new Problem(404, "NOT_FOUND")
  }

  async function handle(req: IncomingMessage, res: ServerResponse, next: () => void) {
    const url = (req.url ?? "").split("?")[0]
    if (!url.startsWith("/api/")) return next()
    res.setHeader("Cache-Control", "no-store")
    res.setHeader("Content-Type", "application/json; charset=utf-8")
    res.setHeader("X-Content-Type-Options", "nosniff")
    try {
      const result = await route(req, res, req.method + " " + url)
      res.end(JSON.stringify(result))
    } catch (err) {
      if (!(err instanceof Problem) && !(err instanceof ZodError)) {
        console.error("Falha na API de contas", err instanceof Error ? err.name : "Unknown")
      }
      const problem =
        err instanceof Problem
          ? err
          : err instanceof ZodError
            ? new Problem(400, url === "/api/progress" ? "PROGRESS_VALIDATION_FAILED" : "VALIDATION_FAILED")
            : new Problem(500, "SERVER_ERROR")
      res.statusCode = problem.status
      res.end(JSON.stringify(problemBody(problem, requestLocale(req))))
    }
  }
  return { handle, close: () => db.close() }
}
