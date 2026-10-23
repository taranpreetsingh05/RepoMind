import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
dotenv.config();
const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY!,
});
export async function generateAnswer(
    question: string,
    context: string
): Promise<string> {
    const response = await ai.models.generateContent({
        model: "gemini-3.8-flash",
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