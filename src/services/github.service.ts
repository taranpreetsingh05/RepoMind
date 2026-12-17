import axios from "axios";
import { env } from "../config/env.js";
import type { RepoCoordinates, RepoFile } from "../types/repo.js";
import { AppError } from "../utils/errors.js";

const IGNORED_PATH_SEGMENTS = ["node_modules/", "dist/", "build/"];
const IGNORED_FILE_SUFFIXES = [
  "package-lock.json",
  "yarn.lock",
  "pnpm-lock.yaml",
  ".env",
];
const SUPPORTED_EXTENSIONS =
  /\.(ts|js|tsx|jsx|json|md|py|java|cpp|c|h|css|html|yml|yaml|txt|sql|xml|sh)$/i;

function buildGitHubHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
  };

  if (env.githubToken) {
    headers.Authorization = `Bearer ${env.githubToken}`;
  }

  return headers;
}

/**
 * Validates and extracts owner and repository name from a GitHub URL.
 */
export function parseGitHubRepoUrl(repoUrl: string): RepoCoordinates {
  let url: URL;

  try {
    url = new URL(repoUrl);
  } catch {
    throw new AppError("Invalid GitHub URL", 400);
  }

  if (url.hostname !== "github.com") {
    throw new AppError("Invalid GitHub URL", 400);
  }

  const parts = url.pathname.split("/").filter(Boolean);

  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new AppError("Invalid repository URL format", 400);
  }

  return {
    owner: parts[0],
    repo: parts[1].replace(/\.git$/, ""),
  };
}

function isRelevantFilePath(path: string): boolean {
  if (IGNORED_PATH_SEGMENTS.some((segment) => path.includes(segment))) {
    return false;
  }

  if (IGNORED_FILE_SUFFIXES.some((suffix) => path.endsWith(suffix))) {
    return false;
  }

  return SUPPORTED_EXTENSIONS.test(path);
}

/**
 * Fetches and decodes all relevant source files from a GitHub repository's default branch.
 */
export async function fetchRepositoryFiles(
  owner: string,
  repo: string
): Promise<RepoFile[]> {
  const headers = buildGitHubHeaders();

  const repoMetaUrl = `https://api.github.com/repos/${owner}/${repo}`;
  const repoResponse = await axios.get<{ default_branch: string }>(
    repoMetaUrl,
    { headers }
  );
  const branch = repoResponse.data.default_branch;

  const treeUrl = `https://api.github.com/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`;
  const treeResponse = await axios.get<{
    tree?: { type: string; path: string }[];
  }>(treeUrl, { headers });

  if (!Array.isArray(treeResponse.data.tree)) {
    throw new Error("GitHub API did not return a valid repository tree");
  }

  const relevantFiles = treeResponse.data.tree.filter(
    (item) => item.type === "blob" && isRelevantFilePath(item.path)
  );

  const repoFiles: RepoFile[] = [];

  for (const file of relevantFiles) {
    const fileUrl = `https://api.github.com/repos/${owner}/${repo}/contents/${file.path}`;
    const fileResponse = await axios.get<{ content?: unknown }>(fileUrl, {
      headers,
    });

    if (typeof fileResponse.data.content !== "string") {
      console.warn(`Skipping file without text content: ${file.path}`);
      continue;
    }

    const content = Buffer.from(fileResponse.data.content, "base64").toString(
      "utf-8"
    );

    repoFiles.push({
      path: file.path,
      content,
    });
  }

  return repoFiles;
}
