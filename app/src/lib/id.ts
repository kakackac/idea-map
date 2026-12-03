/**
 * An id for a new idea or block that will not clash with one made on another device at the same time:
 * the time in milliseconds followed by three random digits. Stays a safe integer and grows with time,
 * so sorting by id is sorting by when things were made.
 */
export function newId(taken: (id: number) => boolean): number {
  let id = Date.now() * 1000 + Math.floor(Math.random() * 1000)
  while (taken(id)) id++
  return id
}
