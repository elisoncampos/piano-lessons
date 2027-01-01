import type { Locale } from "./locales"
import { en } from "./messages/en"
import { ptBR } from "./messages/pt-BR"

/** Widen nested string literals so EN can differ from PT while keeping the same tree shape. */
type DeepStringify<T> = T extends string
  ? string
  : T extends readonly (infer U)[]
    ? ReadonlyArray<DeepStringify<U>>
    : T extends object
      ? { [K in keyof T]: DeepStringify<T[K]> }
      : T

/** Portuguese defines the message tree shape; values are plain strings at the type level. */
export type Messages = DeepStringify<typeof ptBR>

/** English must implement every key present in Portuguese (compile-time check). */
export const messages: Record<Locale, Messages> = {
  "pt-BR": ptBR,
  en,
}

export type MessageKey = LeavePaths<Messages>

type LeavePaths<T, Prefix extends string = ""> = T extends string
  ? Prefix
  : {
      [K in keyof T & string]: LeavePaths<T[K], Prefix extends "" ? K : `${Prefix}.${K}`>
    }[keyof T & string]

export function getMessages(locale: Locale): Messages {
  return messages[locale]
}

/** Resolve a dotted path inside the typed message tree. */
export function translate(locale: Locale, key: MessageKey, vars?: Record<string, string | number>) {
  const value = key.split(".").reduce<unknown>((node, part) => {
    if (node && typeof node === "object" && part in node) return (node as Record<string, unknown>)[part]
    return undefined
  }, getMessages(locale))
  if (typeof value !== "string") throw new Error("Missing message: " + key)
  if (!vars) return value
  return value.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? "{" + name + "}"))
}
