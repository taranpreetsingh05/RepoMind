export function chunkText(text: string): string[] {
  const chunkSize = 1000;
  const overlap = 200;
  const chunks: string[] = [];

  for (let i = 0; i < text.length; i += chunkSize - overlap) {
    const chunk = text.slice(i, i + chunkSize);
    chunks.push(chunk);
  }

  return chunks;
}
