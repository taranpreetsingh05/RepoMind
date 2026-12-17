/**
 * Parsed owner and repository name from a GitHub URL.
 */
export interface RepoCoordinates {
  owner: string;
  repo: string;
}

/**
 * Decoded source file fetched from a GitHub repository.
 */
export interface RepoFile {
  path: string;
  content: string;
}

/**
 * Text chunk linked to its source file path.
 */
export interface CodeChunk {
  path: string;
  content: string;
}

/**
 * Text chunk enriched with its vector embedding.
 */
export interface EmbeddedChunk extends CodeChunk {
  embedding: number[];
}

/**
 * Single semantic search match returned by ChromaDB.
 */
export interface SearchMatch {
  content: string | null;
  metadata: Record<string, unknown> | null;
  distance: number | null;
}

/**
 * Result returned after indexing a repository.
 */
export interface ParseRepoResult {
  success: boolean;
  filesProcessed: number;
  chunksStored: number;
}

/**
 * Result returned from answering a repository question.
 */
export interface AskRepoResult {
  question: string;
  answer: string;
  sources: (string | undefined)[];
}
