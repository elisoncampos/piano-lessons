/** Match old activity labels without embedding unpublished titles in the browser bundle. */
export function catalogKey(value: string) {
  const name = value
    .normalize("NFD")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
  let key = 0
  for (const c of name) key = (Math.imul(key, 31) + c.charCodeAt(0)) | 0
  return key
}
