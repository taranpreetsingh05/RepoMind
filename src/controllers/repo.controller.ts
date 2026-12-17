import type { Request, Response } from "express";
import {
  askRepository,
  parseAndIndexRepository,
  searchRepository,
} from "../services/repo.service.js";
import { AppError } from "../utils/errors.js";

function handleControllerError(
  res: Response,
  error: unknown,
  fallbackMessage: string
) {
  if (error instanceof AppError) {
    return res.status(error.statusCode).json({ error: error.message });
  }

  console.error(`${fallbackMessage}:`, error);
  return res.status(500).json({ error: fallbackMessage });
}

/**
 * Handles POST /repo/parse requests to index a GitHub repository.
 */
export async function parseRepoHandler(req: Request, res: Response) {
  const { repoUrl } = (req.body ?? {}) as { repoUrl?: unknown };

  if (typeof repoUrl !== "string" || !repoUrl.trim()) {
    return res.status(400).json({
      error: "Repository URL is required",
    });
  }

  try {
    const result = await parseAndIndexRepository(repoUrl.trim());
    return res.json(result);
  } catch (error) {
    return handleControllerError(res, error, "Failed to parse repository");
  }
}

/**
 * Handles POST /repo/search requests for semantic code chunk search.
 */
export async function searchRepoHandler(req: Request, res: Response) {
  const { question } = (req.body ?? {}) as { question?: unknown };

  if (typeof question !== "string" || !question.trim()) {
    return res.status(400).json({
      error: "Question is required",
    });
  }

  try {
    const results = await searchRepository(question.trim());
    return res.json({
      question: question.trim(),
      results,
    });
  } catch (error) {
    return handleControllerError(res, error, "Failed to search repository");
  }
}

/**
 * Handles POST /repo/ask requests to answer questions about an indexed repository.
 */
export async function askRepoHandler(req: Request, res: Response) {
  const { question } = (req.body ?? {}) as { question?: unknown };

  if (typeof question !== "string" || !question.trim()) {
    return res.status(400).json({
      error: "A valid question is required",
    });
  }

  try {
    const response = await askRepository(question.trim());
    return res.json(response);
  } catch (error) {
    return handleControllerError(
      res,
      error,
      "Failed to answer repository question"
    );
  }
}
