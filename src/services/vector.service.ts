import { ChromaClient } from "chromadb";
import { env } from "../config/env.js";
import type { EmbeddedChunk } from "../types/repo.js";

export const chromaClient = new ChromaClient({
  host: env.chromaHost,
  port: env.chromaPort,
});

/**
 * Returns the ChromaDB collection used for storing repository chunks, creating it if absent.
 */
export async function getRepoCollection() {
  return chromaClient.getOrCreateCollection({
    name: env.chromaCollection,
    embeddingFunction: null,
  });
}

/**
 * Upserts embedded code chunks into ChromaDB.
 */
export async function storeChunks(chunks: EmbeddedChunk[]): Promise<void> {
  if (chunks.length === 0) {
    return;
  }

  const collection = await getRepoCollection();

  await collection.upsert({
    ids: chunks.map((chunk, index) => `${chunk.path}-${index}`),
    embeddings: chunks.map((chunk) => chunk.embedding),
    documents: chunks.map((chunk) => chunk.content),
    metadatas: chunks.map((chunk) => ({
      path: chunk.path,
    })),
  });

  console.log(`Stored ${chunks.length} chunks in ChromaDB`);
}

/**
 * Queries ChromaDB for the closest matching code chunks to a query vector.
 */
export async function searchChunks(queryEmbedding: number[], limit = 10) {
  const collection = await getRepoCollection();

  return collection.query({
    queryEmbeddings: [queryEmbedding],
    nResults: limit,
    include: ["documents", "metadatas", "distances"],
  });
}

/**
 * Logs basic collection counts and sample records for debugging.
 */
export async function testStoredChunks(): Promise<void> {
  const collection = await getRepoCollection();

  console.log("Stored chunk count:", await collection.count());

  const result = await collection.get({
    limit: 3,
    include: ["documents", "metadatas"],
  });

  console.log("Sample stored chunks:", result.documents);
  console.log("Sample metadata:", result.metadatas);
}
