import express from "express";
import { chunkText } from "./chunkText.js";
import { generateEmbeddings } from "./embedding.js";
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

    const [owner, repo] = parts; //using the owner and repo we can get the files of that repo
    const response = await fetch(
      `https://api.github.com/repos/${owner}/${repo}`,
    ); //using this api we can get the metadata of any repo

    const data = await response.json();

    const branch = data.default_branch; // this branch is nothing but the actual branch where the files are

    const treeResponse = await fetch(
      `https://api.github.com/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`,
    ); // this is the actual api that fetches the files and
    //recursive=1 means to extract nested directories as well

    const treeData = await treeResponse.json(); //parsed into json format
    console.log("Tree API status:", treeResponse.status);
    console.log("Tree API response:", treeData);
    // console.log(treeData.tree); //treeData.tree is an array containing file and directory information for the repository.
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

      return /\.(ts|js|tsx|jsx|json|md|py|java|cpp|c|h|css|html|yml|yaml)$/.test(
        path,
      );
    });

    //But for RAG, we need the actual source code, not just the file paths.
    // GitHub provides a Contents API for this:
    // https://api.github.com/repos/OWNER/REPO/contents/PATH

    const repoFiles = [];

    for (const file of relevantFiles) {
      const fileResponse = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/contents/${file.path}`,
      ); //using this api we get the actual content of the file

      const fileData = await fileResponse.json(); //converts response into json and inside response we have .content in base64

      const content = Buffer.from(fileData.content, "base64").toString("utf-8"); //fileData.content is in base64 so we make it readabe by converting it into utf8

      repoFiles.push({
        path: file.path,
        content: content,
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

      console.log(
        `Embedded ${embeddedChunks.length}/${allChunks.length} chunks`,
      );
    }

    console.log("Total embedded chunks:", embeddedChunks.length);
    console.log(
      "First embedding dimensions:",
      embeddedChunks[0]?.embedding.length,
    );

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
app.listen(PORT, () => {
  console.log("app is running on ", PORT);
});
