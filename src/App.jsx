import { useEffect, useState } from 'react';
import { api } from './api.js';
import Dashboard from './Dashboard.jsx';
import DocumentPage from './DocumentPage.jsx';

const docIdFromHash = () => window.location.hash.match(/^#\/doc\/([\w-]+)$/)?.[1] ?? null;

export default function App() {
  const [user, setUser] = useState(undefined); // undefined = still checking
  const [users, setUsers] = useState([]);
  const [docId, setDocId] = useState(docIdFromHash);
  const [error, setError] = useState('');

  useEffect(() => {
    const onHash = () => setDocId(docIdFromHash());
    window.addEventListener('hashchange', onHash);
    api('/users').then(setUsers).catch((e) => setError(e.message));
    api('/session').then(setUser).catch(() => setUser(null));
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // The session cookie is shared by all tabs. If another tab switched user, start over
  // so this tab never shows one user while acting as another.
  useEffect(() => {
    if (!user) return;
    const restart = () => { window.location.hash = ''; window.location.reload(); };
    const check = () =>
      api('/session')
        .then((current) => { if (current.id !== user.id) restart(); })
        .catch((e) => { if (e.status === 401) restart(); });
    window.addEventListener('focus', check);
    return () => window.removeEventListener('focus', check);
  }, [user]);

  async function signIn(userId) {
    try {
      setUser(await api('/session', { method: 'POST', body: { userId } }));
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }

  async function signOut() {
    await api('/session', { method: 'DELETE' }).catch(() => {});
    window.location.hash = '';
    setUser(null);
  }

  if (user === undefined) return <p className="center">Loading…</p>;

  if (!user) {
    return (
      <main className="login">
        <h1>CollabDocs</h1>
        <p>Demo sign-in: pick a seeded user. No password needed.</p>
        {users.map((u) => (
          <button key={u.id} onClick={() => signIn(u.id)}>
            <strong>{u.name}</strong>
            <span>{u.email}</span>
          </button>
        ))}
        {error && <p className="error" role="alert">{error}</p>}
      </main>
    );
  }

  return (
    <>
      <header className="topbar">
        <a href="#/" className="brand">CollabDocs</a>
        <span>Signed in as <strong>{user.name}</strong></span>
        <button onClick={signOut}>Switch user</button>
      </header>
      {docId ? <DocumentPage key={docId} id={docId} users={users} user={user} /> : <Dashboard />}
    </>
  );
}
