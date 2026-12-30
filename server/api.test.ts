import { randomUUID } from "node:crypto"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Readable } from "node:stream"
import type { IncomingMessage, ServerResponse } from "node:http"
import { describe, expect, it, vi } from "vitest"
import { createApi } from "./local.ts"
import { newJournal } from "../shared/journey.ts"

const origin = "https://piano.example.com"
const credentials = { email: "aluno@example.com", password: "pauta-longa-123" }
const registration = { ...credentials, name: "Ana", target: 30 }
const data = {
  progress: {
    positions: { postura: { step: 3, at: 1 } },
    lessonsDone: { postura: 1 },
    scaleSteps: {},
    bestStreak: {},
  },
  songs: { best: {}, lastSong: null, scores: {}, practice: {} },
  teacher: { goal: null, profiles: {} },
  journal: newJournal(),
}

function client(api: ReturnType<typeof createApi>) {
  return function call(route: string, body?: unknown, cookie = "", source = origin) {
    const [method, path] = route.split(" ")
    const req = Object.assign(Readable.from([Buffer.from(JSON.stringify(body ?? {}))]), {
      method,
      url: "/api/" + path,
      headers: { "content-type": "application/json", origin: source, cookie },
      socket: { remoteAddress: "127.0.0.1" },
    })
    return new Promise<{
      status: number
      cookie: string
      header: string
      body: Record<string, unknown>
      id: string
    }>((resolve, reject) => {
      let header = ""
      const res = {
        statusCode: 200,
        setHeader(k: string, v: string) {
          if (k === "Set-Cookie") header = v
        },
        end(str: string) {
          const body = JSON.parse(str)
          resolve({ status: res.statusCode, header, cookie: header.split(";")[0], body, id: body.user?.id })
        },
      }
      api.handle(req as unknown as IncomingMessage, res as unknown as ServerResponse, () =>
        reject(new Error("route not found"))
      )
    })
  }
}

describe("contas da Diatônica", () => {
  it("restringe o repertório oculto ao ID autorizado no servidor", async () => {
    const api = createApi(":memory:", origin)
    const call = client(api)
    try {
      const a = await call("POST register", { ...registration, name: "admin", admin: true })
      expect(a.status).toBe(200)
      expect((await call("GET library")).status).toBe(401)
      expect((await call("GET library", {}, a.cookie)).status).toBe(403)
      vi.stubEnv("ADMIN_USER_ID", a.id)
      expect((await call("GET session", {}, a.cookie)).body.user).toMatchObject({ admin: true })
      const list = await call("GET library", {}, a.cookie)
      expect(list.status).toBe(200)
      expect(Array.isArray(list.body) && list.body.length > 0).toBe(true)
      const profile = await call("PUT profile", { id: a.id, name: "Ana", target: 60 }, a.cookie)
      expect(profile.body.admin).toBe(true)
      vi.stubEnv("ADMIN_USER_ID", "outro")
      expect((await call("GET library", {}, a.cookie)).status).toBe(403)
    } finally {
      vi.unstubAllEnvs()
      api.close()
    }
  })

  it("isola contas, valida a origem, recusa escritas desatualizadas e aceita reenvio idempotente", async () => {
    const api = createApi(":memory:", origin)
    const call = client(api)
    try {
      expect((await call("POST register", registration, "", "https://other.example.com")).status).toBe(403)
      expect((await call("POST register", { ...registration, password: "curta" })).status).toBe(400)
      const a = await call("POST register", registration)
      expect(a.header).toMatch(/HttpOnly; SameSite=Lax; Path=.*Secure/)
      expect(a.body).not.toHaveProperty("password")
      expect((await call("POST register", { ...registration, email: "ALUNO@example.com" })).status).toBe(409)
      const b = await call("POST register", { ...registration, email: "outra@example.com" })
      const save = { id: a.id, revision: 0, mutation: randomUUID(), data }
      expect((await call("PUT progress", save, b.cookie)).status).toBe(401)
      expect((await call("PUT progress", save)).status).toBe(401)
      expect((await call("PUT progress", { ...save, data: { teacher: null } }, a.cookie)).status).toBe(400)
      expect((await call("PUT progress", save, a.cookie)).body.revision).toBe(1)
      expect((await call("PUT progress", save, a.cookie)).body.revision).toBe(1)
      expect((await call("PUT progress", { ...save, mutation: randomUUID() }, a.cookie)).status).toBe(409)
      expect((await call("GET session", {}, b.cookie)).body.data).toBeNull()
      expect((await call("GET session", {}, a.cookie)).body.data).toEqual(data)
      expect((await call("PUT profile", { id: a.id, name: "Outra", target: 60 }, b.cookie)).status).toBe(401)
      expect((await call("POST logout", { id: a.id }, a.cookie)).status).toBe(200)
      expect((await call("GET session", {}, a.cookie)).body.user).toBeNull()
    } finally {
      api.close()
    }
  })

  it("persiste o perfil e mantém apenas uma versão quando duas instâncias salvam juntas", async () => {
    const dir = mkdtempSync(join(tmpdir(), "diatonica-concurrency-"))
    const file = join(dir, "accounts.sqlite")
    const first = createApi(file, origin)
    const second = createApi(file, origin)
    try {
      const a = client(first)
      const b = client(second)
      const { id, cookie } = await a("POST register", registration)
      const profile = await b("PUT profile", { id, name: "Beatriz", target: 60 }, cookie)
      expect(profile.body).toEqual({ id, name: "Beatriz", target: 60, email: credentials.email })
      const writes = [a, b].map((call) =>
        call("PUT progress", { id, revision: 0, mutation: randomUUID(), data }, cookie)
      )
      expect((await Promise.all(writes)).map((r) => r.status).sort()).toEqual([200, 409])
      expect((await a("GET session", {}, cookie)).body).toMatchObject({
        revision: 1,
        user: { name: "Beatriz" },
      })
      expect((await b("DELETE account", { id, password: credentials.password }, cookie)).status).toBe(200)
      expect((await a("GET session", {}, cookie)).body.user).toBeNull()
    } finally {
      first.close()
      second.close()
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it("compartilha o limite de recuperação entre instâncias", async () => {
    const dir = mkdtempSync(join(tmpdir(), "diatonica-limits-"))
    const file = join(dir, "accounts.sqlite")
    const first = createApi(file, origin)
    const second = createApi(file, origin)
    try {
      const calls = [client(first), client(second)]
      const input = { ...credentials, code: "A".repeat(32) }
      for (let i = 0; i < 10; i++) expect((await calls[i % 2]("POST recover", input)).status).toBe(400)
      expect((await calls[0]("POST recover", input)).status).toBe(429)
      expect((await calls[1]("POST recover", { ...input, email: "outra@example.com" })).status).toBe(400)
    } finally {
      first.close()
      second.close()
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it("restaura o progresso após reiniciar, troca senha, invalida sessões e usa o código uma única vez", async () => {
    const dir = mkdtempSync(join(tmpdir(), "tonica-test-"))
    const file = join(dir, "account.sqlite")
    let api = createApi(file, origin)
    try {
      const first = await client(api)("POST register", { ...registration, data })
      api.close()
      api = createApi(file, origin)
      const call = client(api)
      const second = await call("POST login", credentials)
      expect(second.body.data).toEqual(data)
      expect(second.body).not.toHaveProperty("code")
      const next = { ...credentials, password: "outra-senha-123" }
      const reset = await call("POST recover", { ...next, code: first.body.code })
      expect(reset.status).toBe(200)
      expect(reset.body.code).not.toBe(first.body.code)
      expect((await call("GET session", {}, first.cookie)).body.user).toBeNull()
      expect((await call("GET session", {}, second.cookie)).body.user).toBeNull()
      expect((await call("POST recover", { ...next, code: first.body.code })).status).toBe(400)
      expect((await call("POST login", credentials)).status).toBe(400)
      const changed = await call(
        "PUT password",
        { id: first.id, password: credentials.password, current: next.password },
        reset.cookie
      )
      expect(changed.status).toBe(200)
      expect(
        (await call("DELETE account", { id: first.id, password: next.password }, changed.cookie)).status
      ).toBe(400)
      expect(
        (await call("DELETE account", { id: first.id, password: credentials.password }, changed.cookie))
          .status
      ).toBe(200)
      expect((await call("POST login", credentials)).status).toBe(400)
    } finally {
      api.close()
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
