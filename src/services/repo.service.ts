import type {
  AskRepoResult,
  CodeChunk,
  ParseRepoResult,
  SearchMatch,
} from "../types/repo.js";
import { chunkText } from "../utils/chunkText.js";
import { embedChunksInBatches, generateEmbedding } from "./embedding.service.js";
import { generateAnswer } from "./generation.service.js";
import { fetchRepositoryFiles, parseGitHubRepoUrl } from "./github.service.js";
import { searchChunks, storeChunks } from "./vector.service.js";

const DEFAULT_TOP_K = 10;

/**
 * Fetches a GitHub repository, chunks its files, generates embeddings, and stores them in ChromaDB.
 */
export async function parseAndIndexRepository(
  repoUrl: string
): Promise<ParseRepoResult> {
  const { owner, repo } = parseGitHubRepoUrl(repoUrl);
  const repoFiles = await fetchRepositoryFiles(owner, repo);

  const allChunks: CodeChunk[] = repoFiles.flatMap((file) =>
    chunkText(file.content).map((chunk) => ({
      path: file.path,
      content: chunk,
    }))
  );

  const embeddedChunks = await embedChunksInBatches(allChunks);
  await storeChunks(embeddedChunks);

  return {
    success: true,
    filesProcessed: repoFiles.length,
    chunksStored: embeddedChunks.length,
  };
}

/**
 * Performs semantic vector search over indexed repository chunks.
 */
export async function searchRepository(
  question: string,
  limit = DEFAULT_TOP_K
): Promise<SearchMatch[]> {
  const queryEmbedding = await generateEmbedding(question);
  const results = await searchChunks(queryEmbedding, limit);

  const documents = results.documents[0] ?? [];
  const metadatas = results.metadatas[0] ?? [];
  const distances = results.distances?.[0] ?? [];

  return documents.map((document, index) => ({
    content: document,
    metadata: (metadatas[index] as Record<string, unknown> | null) ?? null,
    distance: distances[index] ?? null,
  }));
}

/**
 * Answers a natural-language question about the indexed repository using RAG.
 */
export async function askRepository(
  question: string,
  limit = DEFAULT_TOP_K
): Promise<AskRepoResult> {
  const queryEmbedding = await generateEmbedding(question);
  const results = await searchChunks(queryEmbedding, limit);

  const documents = results.documents[0] ?? [];
  const metadatas = results.metadatas[0] ?? [];

  const context = documents
    .map((document, index) => {
      const filePath = metadatas[index]?.path;
      const pathLabel =
        typeof filePath === "string" ? filePath : "Unknown file";
      return `File: ${pathLabel}\n${document ?? ""}`;
    })
    .join("\n\n");

  const answer = await generateAnswer(question, context);

  return {
    question,
    answer,
    sources: metadatas.map((metadata) =>
      typeof metadata?.path === "string" ? metadata.path : undefined
    ),
  };
}
