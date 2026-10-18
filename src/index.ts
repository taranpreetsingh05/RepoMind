import express from "express";
import { chunkText } from "./chunkText.js";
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
