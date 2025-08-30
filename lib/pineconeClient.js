import { Pinecone } from '@pinecone-database/pinecone';

let pineconeClient = null;

export async function initPinecone() {
  if (pineconeClient) {
    return pineconeClient.Index(process.env.PINECONE_INDEX_NAME);
  }

  const pc = new Pinecone({
    apiKey: process.env.PINECONE_API_KEY,
  });

  pineconeClient = pc;
  return pc.Index(process.env.PINECONE_INDEX_NAME);
}