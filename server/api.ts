import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto"
import type { Client, InStatement, InValue, ResultSet } from "@libsql/client"
import type { IncomingMessage, ServerResponse } from "node:http"
import { privateLibrary } from "./private-library.ts"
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
  if (Number(req.headers["content-length"]) > maxBody)
    throw new Problem(413, "O progresso excedeu o limite de 4 MB.")
  // Vercel can provide an already parsed JSON body. Vite and node:http expose a stream.
  if ("body" in req && req.body !== undefined) return req.body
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
function isAdmin(id: string) {
  return !!id && id === process.env.ADMIN_USER_ID
}
function account(row: Row): User {
  const { id, name, email, target } = row
  return { id, name, email, target, ...(isAdmin(id) ? { admin: true } : {}) }
}
function session(row: Row): Session {
  return {
    user: account(row),
    revision: row.revision,
    mutation: row.mutation,
    data: row.data ? JSON.parse(row.data) : null,
  }
}

function firstUser(result: ResultSet) {
  return result.rows[0] as unknown as Row | undefined
}

const owner = "(SELECT owner FROM sessions WHERE hash=? AND expires>?)"
type Options = { origin?: string; ready?: Promise<void>; vercel?: boolean }

export function accountApi(db: Client, { origin, ready, vercel }: Options) {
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

    const auth = (): InValue[] => [hash, Date.now()]
    const lookup = async (email: string) =>
      firstUser(
        await db.execute({
          sql: "SELECT * FROM users WHERE email=?",
          args: [email],
        })
      )
    async function current() {
      if (!token) return
      return firstUser(await db.execute({ sql: "SELECT * FROM users WHERE id=" + owner, args: auth() }))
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
          (value ? lifetime : 0) +
          (secure ? "; Secure" : "")
      )
    }

    // Batch the account change and session rotation. The password condition also
    // guards against a reset while scrypt was running in a different request.
    async function start(id: string, password: string, code?: string, changes: InStatement[] = []) {
      const key = secret()
      const now = Date.now()
      const results = await db.batch([
        ...changes,
        { sql: "DELETE FROM sessions WHERE expires<=?", args: [now] },
        {
          sql: `INSERT INTO sessions(hash,owner,expires)
              SELECT ?,id,? FROM users WHERE id=? AND password=?`,
          args: [digest(key), now + lifetime * 1000, id, password],
        },
        {
          sql: "DELETE FROM sessions WHERE hash=? AND EXISTS (SELECT 1 FROM sessions WHERE hash=?)",
          args: [hash, digest(key)],
        },
        { sql: "SELECT * FROM users WHERE id=? AND password=?", args: [id, password] },
      ])
      const row = firstUser(results[results.length - 1])
      if (!row) {
        if (path === "POST /api/register")
          throw new Problem(409, "Este e-mail já tem uma conta. Tente entrar.")
        throw unauthorized()
      }
      setCookie(key)
      return { ...session(row), code }
    }
    await ready
    if (path === "GET /api/library") {
      const user = await current()
      if (!user) throw unauthorized()
      if (!isAdmin(user.id)) throw new Problem(403, "Acesso restrito.")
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
        if (!row || row.recovery !== digest(body.code))
          throw new Problem(400, "E-mail ou código de recuperação incorretos.")
      } else if (!row || !(await matches(body.current, row.password))) throw invalid()
      const encoded = await encode(body.password)
      const code = secret()
      return start(row.id, encoded, code, [
        {
          sql:
            "UPDATE users SET password=?, recovery=? WHERE id=? AND password=?" +
            (recovery ? "" : " AND id=" + owner),
          args: [encoded, digest(code), row.id, row.password, ...(recovery ? [] : auth())],
        },
        {
          sql: "DELETE FROM sessions WHERE owner=? AND EXISTS (SELECT 1 FROM users WHERE id=? AND password=?)",
          args: [row.id, row.id, encoded],
        },
        { sql: "DELETE FROM attempts WHERE bucket=?", args: [digest("login:" + row.email)] },
      ])
    }
    if (path === "POST /api/logout") {
      const row = await current()
      if (row && row.id !== schema.logout.parse(input).id) throw unauthorized()
      if (row) await db.execute({ sql: "DELETE FROM sessions WHERE hash=?", args: [hash] })
      setCookie("")
      return { ok: true }
    }
    if (path === "DELETE /api/account") {
      const { id, password } = schema.deletion.parse(input)
      await limit(ip, "delete:" + id)
      const row = await requireOwner(id)
      if (!(await matches(password, row.password))) throw invalid()
      const deleted = await db.execute({
        sql: "DELETE FROM users WHERE id=? AND password=? AND id=" + owner,
        args: [id, row.password, ...auth()],
      })
      if (!deleted.rowsAffected) throw unauthorized()
      setCookie("")
      return { ok: true }
    }
    if (path === "PUT /api/profile") {
      const { id, name, target } = schema.profileUpdate.parse(input)
      const updated = await db.execute({
        sql:
          "UPDATE users SET name=?,target=? WHERE id=? AND id=" + owner + " RETURNING id,name,email,target",
        args: [name, target, id, ...auth()],
      })
      if (!updated.rows.length) throw unauthorized()
      return account(firstUser(updated)!)
    }
    if (path === "PUT /api/progress") {
      if (!token) throw unauthorized()
      const { id, revision, mutation, data } = schema.progress.parse(input)
      const result = await db.execute({
        sql:
          "UPDATE users SET data=?,mutation=?,revision=revision+1 WHERE id=? AND revision=? AND mutation IS NOT ? AND id=" +
          owner,
        args: [JSON.stringify(data), mutation, id, revision, mutation, ...auth()],
      })
      if (result.rowsAffected) return { revision: revision + 1 }
      const row = await requireOwner(id)
      if (row.mutation === mutation) return { revision: row.revision }
      throw new Problem(409, "Há outro treino salvo. Escolha a versão em Conta.")
    }
    throw new Problem(404, "Rota inexistente.")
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
            ? new Problem(
                400,
                url === "/api/progress"
                  ? "Falha ao validar o progresso. Exporte uma cópia em Minha conta."
                  : "Confira os dados. Use e-mail válido e senha com 10 a 128 caracteres."
              )
            : new Problem(500, "Não foi possível salvar agora. Tente novamente.")
      res.statusCode = problem.status
      res.end(JSON.stringify({ error: problem.message }))
    }
  }
  return { handle, close: () => db.close() }
}
