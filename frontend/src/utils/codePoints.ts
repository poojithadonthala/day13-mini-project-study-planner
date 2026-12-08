/**
 * Count Unicode code points, not UTF-16 code units.
 *
 * A single emoji such as "🎓" is one code point but two UTF-16 code units, so
 * String.length would reject valid boundary-length titles on the client while
 * the backend accepts them.
 */
export function codePointLength(value: string): number {
  return Array.from(value).length
}
