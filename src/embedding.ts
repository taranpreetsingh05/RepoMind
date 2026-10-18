import dotenv from "dotenv";
dotenv.config();
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY!,
});

export async function generateEmbedding(text: string): Promise<number[]> {
    const response = await ai.models.embedContent({
        model: "gemini-embedding-001",
        contents: text,
    });
    return response.embeddings?.[0]?.values ?? [];
}

export async function generateEmbeddings(
    texts: string[]
): Promise<number[][]> {
    const response = await ai.models.embedContent({
        model: "gemini-embedding-001",
        contents: texts,
    });

    const embeddings = response.embeddings;

    if (!embeddings || embeddings.length !== texts.length) {
        throw new Error("Failed to generate embeddings for all texts");
    }

    return embeddings.map((item) => {
        if (!item.values) {
            throw new Error("An embedding vector is missing");
        }

        return item.values;
    });
}
