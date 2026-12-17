import { env } from "../config/env.js";
import { getGeminiClient } from "../config/gemini.js";
import type { CodeChunk, EmbeddedChunk } from "../types/repo.js";

/**
 * Generates an embedding vector for a single text input.
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  const ai = getGeminiClient();
  const response = await ai.models.embedContent({
    model: env.geminiEmbeddingModel,
    contents: text,
  });

  return response.embeddings?.[0]?.values ?? [];
}

/**
 * Generates embedding vectors for a batch of text inputs.
 */
export async function generateEmbeddings(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) {
    return [];
  }

  const ai = getGeminiClient();
  const response = await ai.models.embedContent({
    model: env.geminiEmbeddingModel,
    contents: texts,
  });

  const embeddings = response.embeddings;

  if (!embeddings || embeddings.length !== texts.length) {
    throw new Error("Failed to generate embeddings for all texts");
  }

  return embeddings.map((item) => {
    if (!item.values) {
      throw new Error("An embedding vector is missing");
    }

    return item.values;
  });
}

/**
 * Embeds code chunks in fixed-size batches to respect API rate limits.
 */
export async function embedChunksInBatches(
  chunks: CodeChunk[],
  batchSize = 10
): Promise<EmbeddedChunk[]> {
  const embeddedChunks: EmbeddedChunk[] = [];

  for (let i = 0; i < chunks.length; i += batchSize) {
    const batch = chunks.slice(i, i + batchSize);
    const vectors = await generateEmbeddings(
      batch.map((chunk) => chunk.content)
    );

    for (let j = 0; j < batch.length; j++) {
      const chunk = batch[j];
      const vector = vectors[j];

      if (!chunk || !vector) {
        throw new Error(`Missing chunk or embedding at index ${i + j}`);
      }

      embeddedChunks.push({
        path: chunk.path,
        content: chunk.content,
        embedding: vector,
      });
    }
  }

  return embeddedChunks;
}
