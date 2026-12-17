import dotenv from "dotenv";

dotenv.config();

/**
 * Centralized application configuration loaded from environment variables.
 */
export const env = {
  port: Number(process.env.PORT) || 8000,
  geminiApiKey: process.env.GEMINI_API_KEY ?? "",
  githubToken: process.env.GITHUB_TOKEN ?? "",
  chromaHost: process.env.CHROMA_HOST || "localhost",
  chromaPort: Number(process.env.CHROMA_PORT) || 8002,
  chromaCollection: process.env.CHROMA_COLLECTION || "repomind_chunks",
  geminiEmbeddingModel:
    process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001",
  geminiGenerationModel:
    process.env.GEMINI_GENERATION_MODEL || "gemini-3.8-flash",
} as const;
