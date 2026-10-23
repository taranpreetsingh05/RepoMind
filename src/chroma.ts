
import { ChromaClient } from "chromadb";

export const chromaClient = new ChromaClient({
    host: "localhost",
    port: 8002,
});

export async function getRepoCollection() {
    const collection = await chromaClient.getCollection({
        name: "repomind_chunks",
        embeddingFunction: null!,
    });

    return collection;
}

export async function storeChunks(
    chunks: {
        path: string;
        content: string;
        embedding: number[];
    }[]
)
 {
    const collection = await getRepoCollection();

    await collection.upsert({//upsert means insertng with same id if present otherwise unique.used to not get dupes
        ids: chunks.map((chunk, index) => `${chunk.path}-${index}`),
        embeddings: chunks.map((chunk) => chunk.embedding),
        documents: chunks.map((chunk) => chunk.content),
        metadatas: chunks.map((chunk) => ({
            path: chunk.path,
        })),
    });
    console.log(`Stored ${chunks.length} chunks in ChromaDB`);
}
export async function testStoredChunks() {
    const collection = await getRepoCollection();

    console.log("Stored chunk count:", await collection.count());

    const result = await collection.get({
        limit: 3,
        include: ["documents", "metadatas"],
    });

    console.log("Sample stored chunks:", result.documents);
    console.log("Sample metadata:", result.metadatas);
}
export async function searchChunks(
    queryEmbedding: number[],
    limit: number = 5
) {
    const collection = await getRepoCollection();

    const results = await collection.query({
        queryEmbeddings: [queryEmbedding],
        nResults: limit,
        include: ["documents", "metadatas", "distances"],
    });

    return results;
}