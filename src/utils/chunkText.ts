/**
 * Splits text into overlapping fixed-size character chunks for embedding.
 */
export function chunkText(
  text: string,
  chunkSize = 1000,
  overlap = 200
): string[] {
  if (!text) {
    return [];
  }

  if (chunkSize <= 0 || overlap < 0 || overlap >= chunkSize) {
    throw new Error(
      "Invalid chunking configuration: chunkSize must be > overlap >= 0"
    );
  }

  const chunks: string[] = [];
  const step = chunkSize - overlap;

  for (let i = 0; i < text.length; i += step) {
    chunks.push(text.slice(i, i + chunkSize));
  }

  return chunks;
}
