import express from "express";
import { chunkText } from "./chunkText.js";
import { generateEmbeddings,generateEmbedding  } from "./embedding.js";
import { storeChunks, testStoredChunks,searchChunks  } from "./chroma.js";
import { generateAnswer } from "./generation.js";
import axios from "axios";
const app = express(); //creats an object of express
const PORT = 8000;
app.use(express.json()); //middleware which  will parse the json into req.body
app.get("/", (req, res) => {
  res.send("api is running");
});

app.post("/repo/parse", async (req, res) => {
  const { repoUrl } = req.body; //get repo url from the json body

  if (!repoUrl) {
    return res.status(400).json({
      error: "Repository URL is required",
    });
  }

  try {
    const url = new URL(repoUrl); // convert url into in buit url object of node

    if (url.hostname !== "github.com") {
      return res.status(400).json({
        error: "Invalid GitHub URL",
      });
    }

    const parts = url.pathname.split("/").filter(Boolean); // check once why do we write filter(boolean), it shows ball knowledge

    if (parts.length !== 2) {
      return res.status(400).json({
        error: "Invalid repository URL format",
      });
    }

    const [owner, repo] = parts;

    const headers = {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      Accept: "application/vnd.github+json",
    };

    // Fetch repository metadata
    const repoUrlApi = `https://api.github.com/repos/${owner}/${repo}`;

    const response = await axios.get(repoUrlApi, { headers });
    const data = response.data;

    const branch = data.default_branch;

    // Fetch the complete repository tree
    const treeUrl = `https://api.github.com/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`;

    const treeResponse = await axios.get(treeUrl, { headers });
    const treeData = treeResponse.data;

    console.log("Tree API status:", treeResponse.status);

    // Ensure GitHub returned a valid tree before filtering
    if (!Array.isArray(treeData.tree)) {
      throw new Error("GitHub API did not return a valid repository tree");
    }

    const files = treeData.tree.filter(
      (item: { type: string }) => item.type === "blob",
    );

    const relevantFiles = files.filter((item: { path: string }) => {
      const path = item.path;

      if (
        path.includes("node_modules/") ||
        path.includes("dist/") ||
        path.includes("build/") ||
        path.endsWith("package-lock.json") ||
        path.endsWith("yarn.lock") ||
        path.endsWith("pnpm-lock.yaml") ||
        path.endsWith(".env")
      ) {
        return false;
      }

      return /\.(ts|js|tsx|jsx|json|md|py|java|cpp|c|h|css|html|yml|yaml|txt|sql|xml|sh)$/i.test(path);
    });

    //But for RAG, we need the actual source code, not just the file paths.
    // GitHub provides a Contents API for this:
    // https://api.github.com/repos/OWNER/REPO/contents/PATH

    const repoFiles = [];

    for (const file of relevantFiles) {
      const fileUrl = `https://api.github.com/repos/${owner}/${repo}/contents/${file.path}`;

      const fileResponse = await axios.get(fileUrl, { headers });
      const fileData = fileResponse.data;

      if (typeof fileData.content !== "string") {
        console.warn(`Skipping file without text content: ${file.path}`);
        continue;
      }

      const content = Buffer.from(fileData.content, "base64").toString("utf-8");

      repoFiles.push({
        path: file.path,
        content,
      });
    }
    //console.log(repoFiles);

    const allChunks = repoFiles.flatMap((file) => {
      //do check what is flat map and understand this part
      return chunkText(file.content).map((chunk) => ({
        path: file.path,
        content: chunk,
      }));
    });

    const embeddedChunks: {
      //embedded chunks is nothing but an array containing path,content and embedding of the chunk.why path and content because embedding is only no. and  doesnt tell where the data came from
      path: string;
      content: string;
      embedding: number[];
    }[] = [];

    const batchSize = 10; //this means we will process ten chunks per batch so that we dont hit the api rate limit

    for (let i = 0; i < allChunks.length; i += batchSize) {
      const batch = allChunks.slice(i, i + batchSize);

      const vectors = await generateEmbeddings(
        batch.map((chunk) => chunk.content),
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
    await storeChunks(embeddedChunks);
    // ### How this works

    // 1. Takes 10 chunks at a time.
    // 2. Sends their text to Gemini.
    // 3. Matches each returned vector with its original file path and content.
    // 4. Repeats until all chunks have embeddings.

    // For around 211 chunks, this means roughly 22 batch requests rather than 211 individual requests.

    // **Important:** This stores the embeddings in memory for now; it does not yet save them to ChromaDB. API quotas still apply, so if Gemini returns a quota error, stop and share the error rather than repeatedly retrying.

    // Implement these changes and test your POST endpoint. Tell me the final `Total embedded chunks` and `First embedding dimensions` values.
    
    return res.json({
      success: true,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      error: "Failed to parse repository",
    });
  }
});
app.post("/repo/search", async (req, res) => {
    const { question } = req.body;

    if (!question) {
        return res.status(400).json({
            error: "Question is required",
        });
    }

    try {
        // Convert the user's question into an embedding
        const queryEmbedding = await generateEmbedding(question);

        // Retrieve the 5 most relevant code chunks
        const results = await searchChunks(queryEmbedding, 5);

        return res.json({
            question,
            results: results.documents[0]?.map((document, index) => ({
                content: document,
                metadata: results.metadatas[0]?.[index],
                distance: results.distances?.[0]?.[index],
            })) ?? [],
        });
    } catch (error) {
        console.error(error);

        return res.status(500).json({
            error: "Failed to search repository",
        });
    }
});
app.post("/repo/ask", async (req, res) => {
    const { question } = req.body;

    if (!question || typeof question !== "string") {
        return res.status(400).json({
            error: "A valid question is required",
        });
    }

    try {
        const queryEmbedding = await generateEmbedding(question);

        const results = await searchChunks(queryEmbedding, 5);

        const documents = results.documents[0] ?? [];
        const metadatas = results.metadatas[0] ?? [];

        const context = documents
            .map((document, index) => {
                const path = metadatas[index]?.path ?? "Unknown file";
                return `File: ${path}\n${document}`;
            })
            .join("\n\n");

        const answer = await generateAnswer(question, context);

        return res.json({
            question,
            answer,
            sources: metadatas.map((metadata) => metadata?.path),
        });
    } catch (error) {
        console.error("Error answering repository question:", error);

        return res.status(500).json({
            error: "Failed to answer repository question",
        });
    }
});
app.listen(PORT, () => {
  console.log("app is running on ", PORT);
});
