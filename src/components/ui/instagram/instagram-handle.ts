export function normalizeInstagramHandle(value: string | null | undefined) {
  return value?.trim().replace(/^@+/, "") ?? "";
}
