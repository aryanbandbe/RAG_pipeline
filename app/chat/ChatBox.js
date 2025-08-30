'use client';
import { useState } from 'react';

export default function ChatBox() {
  const [messages, setMessages] = useState([]);
  const [sources, setSources] = useState([]);
  const [loading, setLoading] = useState(false);
  const [input, setInput] = useState('');
  const [file, setFile] = useState(null);
  const [fileName, setFileName] = useState('');
  const [largeText, setLargeText] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  // File upload handler
  const handleFileChange = (event) => {
    const f = event.target.files[0];
    setFile(f || null);
    setFileName(f ? f.name : '');
  };

  // Upload file
  const handleFileUpload = async () => {
    if (!file) return;
    setLoading(true);
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      setMessages((msgs) => [...msgs, { from: 'bot', text: data.message || 'File uploaded.' }]);
      setStatusMessage(data.message || 'File uploaded successfully!');
    } catch (err) {
      setMessages((msgs) => [...msgs, { from: 'bot', text: 'Error uploading file.' }]);
      setStatusMessage('Error uploading file.');
    }
    setFile(null);
    setFileName('');
    setLoading(false);
    setTimeout(() => setStatusMessage(''), 5000);
  };

  // Large text ingestion
  const handleTextIngest = async () => {
    if (!largeText.trim()) return;
    setLoading(true);
    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ largeText }),
      });
      const data = await res.json();
      setMessages((msgs) => [...msgs, { from: 'bot', text: data.message || 'Text uploaded.' }]);
      setStatusMessage(data.message || 'Text ingested successfully!');
    } catch (err) {
      setMessages((msgs) => [...msgs, { from: 'bot', text: 'Error uploading text.' }]);
      setStatusMessage('Error ingesting text.');
    }
    setLargeText('');
    setLoading(false);
    setTimeout(() => setStatusMessage(''), 5000);
  };

  // Ask query (normal chat)
  const sendQuery = async () => {
    if (!input.trim()) return;
    setLoading(true);
    setMessages((msgs) => [...msgs, { from: 'user', text: input }]);
    try {
      const res = await fetch('/api/rag', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: input }),
      });
      const data = await res.json();

      // Check if the response contains a valid answer before updating state
      if (data.answer) {
        setMessages((msgs) => [...msgs, { from: 'bot', text: data.answer }]);
        setSources(data.sources || []);
      } else {
        setMessages((msgs) => [...msgs, { from: 'bot', text: 'Sorry, I could not find an answer.' }]);
        setSources([]);
      }
    } catch (error) {
      console.error('API request error:', error);
      setMessages((msgs) => [...msgs, { from: 'bot', text: 'Error processing request.' }]);
    }
    setInput('');
    setLoading(false);
  };

  return (
    <section className="container">
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', marginBottom: '1.5rem' }}>
        <h2>RAG Chat</h2>
      </div>

      <div className="chat-box">
        {messages.map((m, i) => (
          <p key={i} style={{ textAlign: m.from === 'user' ? 'right' : 'left' }}>
            <b>{m.from === 'user' ? 'You' : 'Bot'}:</b> {m.text}
          </p>
        ))}
      </div>

      {/* Choose file and upload */}
      <div className="file-upload">
        <input
          type="file"
          accept=".pdf,.doc,.docx,.txt"
          onChange={handleFileChange}
        />
        <span>{fileName}</span>
        <button onClick={handleFileUpload} disabled={!file || loading}>Upload</button>
      </div>

      {/* Paste large text and submit */}
      <div style={{ marginBottom: "10px" }}>
        <textarea
          rows={3}
          value={largeText}
          onChange={e => setLargeText(e.target.value)}
          placeholder="Paste large text here for ingestion..."
          style={{ width: '90%', padding: '10px', resize: 'vertical', borderRadius: '6px' }}
        />
        <button onClick={handleTextIngest} disabled={!largeText.trim() || loading}>
          Ingest Text
        </button>
      </div>

      {/* Question input and send */}
      <div style={{ marginBottom: "14px" }}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !loading && sendQuery()}
          disabled={loading}
          placeholder="Ask something..."
        />
        <button onClick={sendQuery} disabled={loading || !input.trim()}>Send</button>
      </div>

      {/* Success/Error Popup */}
      {statusMessage && (
        <div style={{ marginTop: '1rem', padding: '10px', backgroundColor: statusMessage.includes('Error') ? '#ffcccc' : '#d4edda', borderRadius: '6px', textAlign: 'center' }}>
          {statusMessage}
        </div>
      )}

      {/* Show citations */}
      <div style={{ marginTop: '1.2rem' }}>
        <h4>Source Snippets</h4>
        {sources.length === 0 && <p>No citations yet.</p>}
        {sources.map((src, i) => (
          <div className="SourceSnippet" key={i}>
            <b>[{i + 1}]</b> {src.text}
            <br />
            <small>{src.metadata || 'No metadata available'}</small>
          </div>
        ))}
      </div>
    </section>
  );
}