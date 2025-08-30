import Link from 'next/link';

export default function HomePage() {
  return (
    <main style={{ padding: '2rem', textAlign: 'center' }}>
      <h1>Welcome to RAG App</h1>
      <Link href="/chat">Go to Chat</Link>
    </main>
  );
}
