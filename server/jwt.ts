import { createHash, createHmac, timingSafeEqual } from "node:crypto"

const lifetimeSeconds = 30 * 86400

export type JwtClaims = { sub: string; pv: string; exp: number }

function b64urlJson(value: unknown) {
  return Buffer.from(JSON.stringify(value)).toString("base64url")
}

/** Short password-version claim so reset/recovery invalidates older JWTs without a sessions table. */
export function passwordVersion(encodedPassword: string) {
  return createHash("sha256").update(encodedPassword).digest("hex").slice(0, 16)
}

export function jwtSigningSecret() {
  const configured = process.env.JWT_SECRET || process.env.AUTH_SECRET
  if (configured) return configured
  const turso = process.env.TURSO_AUTH_TOKEN
  if (turso) return createHash("sha256").update("diatonica-jwt:" + turso).digest("hex")
  return "diatonica-dev-jwt-secret"
}

export function signJwt(sub: string, encodedPassword: string, now = Date.now()) {
  const header = b64urlJson({ alg: "HS256", typ: "JWT" })
  const payload = b64urlJson({
    sub,
    pv: passwordVersion(encodedPassword),
    exp: Math.floor(now / 1000) + lifetimeSeconds,
  } satisfies JwtClaims)
  const data = header + "." + payload
  const sig = createHmac("sha256", jwtSigningSecret()).update(data).digest("base64url")
  return data + "." + sig
}

export function verifyJwt(token: string, now = Date.now()): JwtClaims | undefined {
  const parts = token.split(".")
  if (parts.length !== 3) return
  const [header, payload, signature] = parts
  if (!header || !payload || !signature) return
  const expected = createHmac("sha256", jwtSigningSecret())
    .update(header + "." + payload)
    .digest("base64url")
  const left = Buffer.from(signature)
  const right = Buffer.from(expected)
  if (left.length !== right.length || !timingSafeEqual(left, right)) return
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString()) as Partial<JwtClaims>
    if (typeof claims.sub !== "string" || !claims.sub) return
    if (typeof claims.pv !== "string" || !claims.pv) return
    if (typeof claims.exp !== "number" || claims.exp * 1000 <= now) return
    return { sub: claims.sub, pv: claims.pv, exp: claims.exp }
  } catch {
    return
  }
}

export { lifetimeSeconds }
