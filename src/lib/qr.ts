/**
 * Generate a deterministic 9x9 visual pickup matrix from a token code for counter verification.
 * Pairs with the large readable token code so students can scan or show their token cleanly.
 */
export function buildTokenMatrix(token: string): boolean[][] {
  const size = 9;
  let hash = 2166136261;
  for (let i = 0; i < token.length; i += 1) {
    hash ^= token.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const matrix: boolean[][] = [];
  for (let r = 0; r < size; r += 1) {
    const row: boolean[] = [];
    for (let c = 0; c < size; c += 1) {
      // Corner finder markers (top-left, top-right, bottom-left)
      const isCorner =
        (r < 3 && c < 3) || (r < 3 && c >= size - 3) || (r >= size - 3 && c < 3);
      if (isCorner) {
        const localR = r >= size - 3 ? r - (size - 3) : r;
        const localC = c >= size - 3 ? c - (size - 3) : c;
        const isBorder =
          localR === 0 || localR === 2 || localC === 0 || localC === 2;
        const isCenter = localR === 1 && localC === 1;
        row.push(isBorder || isCenter);
      } else {
        hash ^= (r * 31 + c * 17) & 0xff;
        hash = Math.imul(hash, 16777619);
        row.push((hash >>> 0) % 2 === 0);
      }
    }
    matrix.push(row);
  }
  return matrix;
}
