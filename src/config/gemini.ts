import { GoogleGenAI } from "@google/genai";
import { env } from "../config/env.js";
import { AppError } from "../utils/errors.js";

let client: GoogleGenAI | null = null;

/**
 * Returns a shared GoogleGenAI client instance after validating the API key.
 */
export function getGeminiClient(): GoogleGenAI {
  if (!env.geminiApiKey) {
    throw new AppError("GEMINI_API_KEY environment variable is not set", 500);
  }

  if (!client) {
    client = new GoogleGenAI({ apiKey: env.geminiApiKey });
  }

  return client;
}
