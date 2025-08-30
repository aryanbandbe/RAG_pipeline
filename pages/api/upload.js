import formidable from 'formidable-serverless';
import fs from 'fs';
import pdfParse from 'pdf-parse';
import axios from 'axios';
import { Pinecone } from '@pinecone-database/pinecone';

export const config = {
  api: { bodyParser: false }
};

async function initPinecone() {
  const pinecone = new Pinecone({
    apiKey: process.env.PINECONE_API_KEY,
  });
  return pinecone.Index(process.env.PINECONE_INDEX_NAME);
}

function chunkText(text, chunkSize = 1000, overlap = 0.15) {
  const tokens = text.split(/\s+/);
  const step = Math.floor(chunkSize * (1 - overlap));
  const chunks = [];
  for (let i = 0; i < tokens.length; i += step) {
    const chunkTokens = tokens.slice(i, i + chunkSize);
    chunks.push({ text: chunkTokens.join(' '), start: i, end: i + chunkTokens.length - 1 });
  }
  return chunks;
}

async function embedText(text) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/embedding-001:embedContent?key=${process.env.GEMINI_API_KEY}`;
  try {
    const response = await axios.post(url, {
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

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const form = new formidable.IncomingForm();

  try {
    const [fields, files] = await new Promise((resolve, reject) => {
      form.parse(req, (err, fields, files) => {
        if (err) {
          reject(err);
        }
        resolve([fields, files]);
      });
    });

    if (!files.file && !fields.largeText) {
      return res.status(400).json({ message: 'No file or text uploaded!' });
    }

    let text = '';
    let fileName = '';

    if (files.file) {
      const file = files.file;
      fileName = file.name;
      const ext = file.name.split('.').pop().toLowerCase();

      if (ext === 'pdf') {
        const dataBuffer = fs.readFileSync(file.path);
        const pdfData = await pdfParse(dataBuffer);
        text = pdfData.text;
      } else if (ext === 'txt') {
        text = fs.readFileSync(file.path, 'utf-8');
      } else {
        return res.status(400).json({ message: 'Unsupported file type! Only PDF and TXT are allowed.' });
      }
    } else if (fields.largeText) {
      text = fields.largeText;
      fileName = 'large_text_upload';
    }

    const chunks = chunkText(text).filter(c => c.text.trim().length > 10);
    const vectors = [];

    for (let i = 0; i < chunks.length; i++) {
      const embedding = await embedText(chunks[i].text);
      if (embedding) {
        vectors.push({
          id: `filechunk-${Date.now()}-${i}`,
          values: embedding,
          metadata: { text: chunks[i].text, chunk_index: i, filename: fileName }
        });
      }
    }

    if (vectors.length === 0) {
      return res.status(500).json({ message: 'Failed to embed text chunks. Check API logs.' });
    }

    const index = await initPinecone();
    await index.upsert(vectors); // Corrected syntax for the new client

    res.status(200).json({ message: `Document uploaded and ${vectors.length} chunks saved.` });

  } catch (error) {
    console.error('File processing error:', error);
    res.status(500).json({ message: 'Error processing and uploading file.' });
  }
}