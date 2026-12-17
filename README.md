# RepoMind (`rag_github`)

A Retrieval-Augmented Generation (RAG) REST API built with **Node.js**, **TypeScript**, **Express**, **Google Gemini**, and **ChromaDB**. RepoMind indexes GitHub repositories into a vector database so you can run semantic code searches and ask natural-language questions grounded in the repository's actual source files.

---

## Features

- **GitHub Repository Ingestion**: Recursively fetches repository file trees and decodes source files from a repository's default branch via the GitHub REST API, automatically skipping `node_modules/`, `dist/`, `build/`, lockfiles, and `.env` files.
- **Overlapping Text Chunking**: Splits source files into overlapping character chunks (`1000` characters with `200`-character overlap) to preserve context across boundaries.
- **Batched Vector Embeddings**: Generates vector embeddings in batches (`10` chunks per request) using Google Gemini (`gemini-embedding-001`).
- **Vector Storage & Semantic Search**: Upserts chunks and metadata into ChromaDB (`repomind_chunks`) and retrieves the top-10 closest matches via vector similarity.
- **Context-Grounded Q&A**: Uses Gemini (`gemini-3.8-flash`) to answer questions based on retrieved code chunks and returns referenced file paths.

---

## Tech Stack

- **Runtime & Language**: Node.js, TypeScript (`ESNext` / `nodenext`)
- **Web Framework**: Express 5
- **AI / LLM & Embeddings**: Google Gemini (`@google/genai`)
- **Vector Database**: ChromaDB (`chromadb` + Docker Compose)
- **HTTP & Config**: Axios, `dotenv`

---

## Project Structure

```text
Rag_github/
├── .env.example                 # Environment variable template
├── .gitignore                   # Git ignore rules
├── docker-compose.yml           # ChromaDB container configuration
├── package.json                 # Project scripts and dependencies
├── tsconfig.json                # TypeScript compiler configuration
├── README.md                    # Project documentation
└── src/
    ├── app.ts                   # Express app setup and route mounting
    ├── index.ts                 # Application entry point
    ├── config/
    │   ├── env.ts               # Centralized environment configuration
    │   └── gemini.ts            # Shared GoogleGenAI client initialization
    ├── controllers/
    │   └── repo.controller.ts   # Request validation and HTTP response handlers
    ├── routes/
    │   └── repo.routes.ts       # /repo route definitions
    ├── services/
    │   ├── embedding.service.ts # Single and batched Gemini embedding calls
    │   ├── generation.service.ts# Gemini RAG answer generation
    │   ├── github.service.ts    # GitHub URL parsing and file fetching
    │   ├── repo.service.ts      # Parse, search, and ask pipeline orchestration
    │   └── vector.service.ts    # ChromaDB collection, upsert, and query helpers
    ├── types/
    │   └── repo.ts              # Shared TypeScript interfaces
    └── utils/
        ├── chunkText.ts         # Overlapping text chunker
        └── errors.ts            # AppError class with HTTP status codes
```

---

## Prerequisites

- **Node.js** (v18 or later recommended)
- **Docker** and **Docker Compose** (to run ChromaDB locally)
- **Google Gemini API Key**
- **GitHub Personal Access Token** (recommended for higher API rate limits and required for private repositories)

---

## Getting Started

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your credentials:

```bash
# macOS / Linux
cp .env.example .env

# Windows (PowerShell)
Copy-Item .env.example .env
```

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `PORT` | No | `8000` | Port for the Express API server |
| `GEMINI_API_KEY` | Yes | — | Google Gemini API key for embeddings and generation |
| `GITHUB_TOKEN` | Recommended | — | GitHub PAT (`Bearer` auth) for higher rate limits / private repos |
| `CHROMA_HOST` | No | `localhost` | Hostname for the ChromaDB server |
| `CHROMA_PORT` | No | `8002` | Port for the ChromaDB server |
| `CHROMA_COLLECTION` | No | `repomind_chunks` | ChromaDB collection name |
| `GEMINI_EMBEDDING_MODEL` | No | `gemini-embedding-001` | Gemini model used for text embeddings |
| `GEMINI_GENERATION_MODEL` | No | `gemini-3.8-flash` | Gemini model used for answer generation |

### 3. Start ChromaDB

Start the ChromaDB service defined in `docker-compose.yml` (mapped to `localhost:8002` with persistent volume `chroma_data`):

```bash
docker compose up -d
```

### 4. Run the Server

Development mode (hot reload via `tsx`):

```bash
npm run dev
```

Production build & start:

```bash
npm run build
npm start
```

The server will start on `http://localhost:8000` (or your configured `PORT`).

---

## API Reference

### Health Check

```http
GET /
```

**Response (`200 OK`)**

```text
api is running
```

---

### Parse & Index a Repository

Fetches supported source files from a GitHub repository's default branch, chunks them, generates embeddings, and upserts them into ChromaDB.

```http
POST /repo/parse
Content-Type: application/json
```

**Request Body**

```json
{
  "repoUrl": "https://github.com/owner/repository"
}
```

**Response (`200 OK`)**

```json
{
  "success": true,
  "filesProcessed": 24,
  "chunksStored": 118
}
```

**Supported File Extensions**: `.ts`, `.js`, `.tsx`, `.jsx`, `.json`, `.md`, `.py`, `.java`, `.cpp`, `.c`, `.h`, `.css`, `.html`, `.yml`, `.yaml`, `.txt`, `.sql`, `.xml`, `.sh`

---

### Semantic Code Search

Searches indexed chunks in ChromaDB and returns the top-10 most similar matches along with file metadata and vector distance.

```http
POST /repo/search
Content-Type: application/json
```

**Request Body**

```json
{
  "question": "How is authentication handled?"
}
```

**Response (`200 OK`)**

```json
{
  "question": "How is authentication handled?",
  "results": [
    {
      "content": "...",
      "metadata": {
        "path": "src/middleware/auth.ts"
      },
      "distance": 0.4215
    }
  ]
}
```

---

### Ask a Question (RAG)

Retrieves the top-10 relevant code chunks and generates a grounded answer with Gemini.

```http
POST /repo/ask
Content-Type: application/json
```

**Request Body**

```json
{
  "question": "Explain how the repository ingests files and stores embeddings."
}
```

**Response (`200 OK`)**

```json
{
  "question": "Explain how the repository ingests files and stores embeddings.",
  "answer": "...",
  "sources": [
    "src/services/github.service.ts",
    "src/services/vector.service.ts"
  ]
}
```

---

## Available Scripts

| Script | Command | Description |
| --- | --- | --- |
| `npm run dev` | `tsx watch src/index.ts` | Start the development server with file watching |
| `npm run build` | `tsc` | Compile TypeScript into `dist/` |
| `npm start` | `node dist/index.js` | Run the compiled production build |
| `npm run typecheck` | `tsc --noEmit` | Run TypeScript type checking without emitting files |
| `npm run clean` | Node script | Remove the `dist/` build directory |
