import axios from 'axios';
import { initPinecone } from '../../lib/pineconeClient';
import { Pinecone } from '@pinecone-database/pinecone';

const EMBEDDING_URL = `https://generativelanguage.googleapis.com/v1beta/models/embedding-001:embedContent?key=${process.env.GEMINI_API_KEY}`;
const GENERATION_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key=${process.env.GEMINI_API_KEY}`;

// Use axios for Gemini embedding
async function embedText(text) {
  try {
    const response = await axios.post(EMBEDDING_URL, {
      content: {
        parts: [
          { text: text }
        ]
      }
    });
    return response.data.embedding.values;
  } catch (error) {
    console.error('Gemini embedding error with axios:', error?.response?.data || error.message);
    return null;
  }
}

// Use axios for Gemini generation
async function generateAnswer(prompt) {
  try {
    const res = await axios.post(GENERATION_URL, {
      contents: [{
        parts: [{ text: prompt }]
      }]
    });
    return res.data.candidates[0].content.parts[0].text;
  } catch (error) {
    console.error('Gemini generation error with axios:', error?.response?.data || error.message);
    return 'Error generating answer.';
  }
}

// Query Pinecone for vectors
async function queryPinecone(embedding, topK = 15) {
  const index = await initPinecone();
  const queryResponse = await index.query({
    vector: embedding,
    topK,
    includeMetadata: true,
  });
  return queryResponse.matches.map((match) => ({
    text: match.metadata.text,
    metadata: JSON.stringify(match.metadata),
  }));
}

// A simple keyword-based reranker
async function rerankChunks(query, chunks) {
  const queryWords = new Set(query.toLowerCase().split(/\s+/));
  return chunks.sort((a, b) => {
    const scoreA = a.text.toLowerCase().split(/\s+/).filter(word => queryWords.has(word)).length;
    const scoreB = b.text.toLowerCase().split(/\s+/).filter(word => queryWords.has(word)).length;
    return scoreB - scoreA;
  });
}

// Build prompt for LLM with inline citations and "no-answer" logic
function buildPromptWithCitations(query, chunks) {
  let prompt = `Answer the question based on the context snippets below. If the context does not contain the answer, state that you cannot answer the question based on the provided information.\n\n`;
  chunks.forEach((c, i) => {
    prompt += `[${i + 1}] ${c.text}\n`;
  });
  prompt += `\nQuestion: ${query}\nAnswer with inline citations referencing snippet numbers.`;
  return prompt;
}

export default async function handler(req, res) {
  try {
    const { query } = req.body;
    if (!query) {
      return res.status(400).json({ error: 'Query is required.' });
    }

    const queryEmbedding = await embedText(query);
    if (!queryEmbedding) {
      return res.status(500).json({ error: 'Failed to create query embedding.' });
    }

    const retrievedChunks = await queryPinecone(queryEmbedding, 15);
    const rerankedChunks = await rerankChunks(query, retrievedChunks);

    const prompt = buildPromptWithCitations(query, rerankedChunks);
    const answer = await generateAnswer(prompt);

    res.status(200).json({ answer, sources: rerankedChunks });
  } catch (error) {
    console.error('RAG pipeline error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}