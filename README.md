# RAG Chat: AI Engineer Assessment (Mini RAG)

This project is a Retrieval-Augmented Generation (RAG) chat application that allows users to upload documents or paste large text content. The application then leverages this knowledge base to answer user queries with grounded, cited information.

## Goal

The goal was to build a small RAG application that ingests user-provided text data, stores it in a hosted vector database, retrieves relevant information, and uses a Language Model (LLM) to generate a cited answer.

## Architecture

Our RAG pipeline is a simple yet powerful system.

1.  **Ingestion:** When a user uploads a PDF or pastes a large text block, the data is sent to the `/api/upload` endpoint. The backend extracts the raw text, splits it into overlapping chunks, and uses the Google Gemini API to embed each chunk into a vector.
2.  **Storage:** The resulting vectors, along with their original text and metadata, are stored in a Pinecone vector database.
3.  **Retrieval:** When a user submits a query, the `/api/rag` endpoint takes the query, embeds it using the same Gemini model, and performs a similarity search in Pinecone to retrieve the most relevant document chunks.
4.  **Reranking:** The retrieved chunks are passed to a simple reranker, which re-sorts them based on keyword overlap with the user's query. This ensures the most relevant snippets are given to the LLM first.
5.  **Generation:** The top-ranked chunks are combined with the user's query into a single, well-structured prompt. The prompt is then sent to the Gemini LLM, which generates a coherent answer with inline citations.



## Requirements

This project meets the following requirements:

### 1. Vector Database
* **Provider:** Pinecone
* **Index:** `srag`
* **Dimensionality:** 768
* **Metric:** Cosine
* **Upsert Strategy:** We use a custom chunking function that splits documents into overlapping tokens, which are then embedded and upserted into the vector database.

### 2. Embeddings & Chunking
* **Embedding Model:** `Google Gemini embedding-001`
* **Chunking Strategy:** A custom function splits text into chunks of 1000 tokens with a 15% overlap. This strategy ensures that context is preserved across chunks, which is crucial for accurate retrieval.

### 3. Retriever + Reranker
* **Retriever:** The Pinecone vector database acts as the primary retriever, performing a fast, semantic search to find relevant document chunks.
* **Reranker:** A simple, keyword-based reranker is implemented to re-order the retrieved chunks based on their relevance to the user's query.

### 4. LLM & Answering
* **Provider:** Google Gemini
* **LLM:** `gemini-1.5-flash-latest` for quick, efficient answer generation.
* **Citation Strategy:** The LLM is prompted to provide answers with inline citations referencing the snippet numbers from the retrieved context.
* **No-Answer Handling:** The prompt also instructs the LLM to respond with a message indicating it cannot answer if the context is insufficient.

## Disqualifiers
* The application has a working URL (to be added after deployment).
* The code is clean, documented, and fully functional.

## Remarks

### Trade-offs and Limitations
* **Reranker:** The current reranker is a simple keyword-based implementation. A more advanced solution would involve a dedicated reranking model (like Cohere ReRank or BGE Reranker) to evaluate the semantic relevance of each retrieved document chunk, which would require an additional API call and potentially a cost. Our current approach satisfies the requirement for a "mini-RAG" project while keeping it simple and free.
* **API Provider:** We initially faced issues with the Hugging Face Inference API's public endpoint. We switched to the Google Gemini API, which has proven to be more stable and reliable for both embeddings and LLM generation. While both are free within their limits, the stability of the Gemini API was a significant factor in this decision.

**Resume Link:** [Link to your resume]