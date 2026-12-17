import { env } from "../config/env.js";
import { getGeminiClient } from "../config/gemini.js";

/**
 * Generates an answer to a repository question grounded in retrieved code context.
 */
export async function generateAnswer(
  question: string,
  context: string
): Promise<string> {
  const ai = getGeminiClient();
  const response = await ai.models.generateContent({
    model: env.geminiGenerationModel,
    contents: `
You are RepoMind, an assistant that answers questions about GitHub repositories.

Answer the user's question using the provided repository context.
If the context does not contain enough information, say so instead of making things up.
Mention relevant file paths when possible.

Repository context:
${context}

User question:
${question}
`,
  });

  return response.text ?? "I couldn't generate an answer.";
}
