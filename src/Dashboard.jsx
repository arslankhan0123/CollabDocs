import { useEffect, useRef, useState } from 'react';
import { api } from './api.js';
import { Icon } from './ui.jsx';

const when = (iso) => new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
const open = (id) => { window.location.hash = `#/doc/${id}`; };

export default function Dashboard({ user }) {
  const [docs, setDocs] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const fileInput = useRef(null);

  useEffect(() => {
    api('/documents').then(setDocs).catch((e) => setError(e.message));
  }, []);

  async function run(action) {
    setBusy(true);
    setError('');
    try {
      open((await action()).id);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  function importFile(event) {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return setError('File is larger than 2 MB.');
    const body = new FormData();
    body.append('file', file);
    run(() => api('/documents/import', { method: 'POST', body }));
  }

  const list = (items, empty) =>
    items.length === 0 ? (
      <p className="empty">{empty}</p>
    ) : (
      <ul className="doclist">
        {items.map((d) => (
          <li key={d.id}>
            <div className="thumb" aria-hidden="true"><i /><i /><i /><i /><i /></div>
            <div className="meta">
              <a href={`#/doc/${d.id}`}>{d.title}</a>
              <span className="muted">
                {d.ownerName ? `Owned by ${d.ownerName} · ` : ''}Updated {when(d.updatedAt)}
              </span>
              <span className={`badge ${d.role ?? 'owner'}`}>{d.role ? `Shared · ${d.role}` : 'Owner'}</span>
            </div>
          </li>
        ))}
      </ul>
    );

  return (
    <main className="page wide">
      <section className="hero">
        <div>
          <h1>Welcome back, {user.name.split(' ')[0]}</h1>
          <p>Create a document or import a file. Import supports .txt, .md and .docx, up to 2 MB.</p>
        </div>
        <div className="actions">
          <button className="primary" disabled={busy} onClick={() => run(() => api('/documents', { method: 'POST', body: {} }))}>
            <Icon name="plus" />New document
          </button>
          <button disabled={busy} onClick={() => fileInput.current.click()}><Icon name="upload" />Import file</button>
          <input ref={fileInput} type="file" accept=".txt,.md,.docx" hidden onChange={importFile} />
        </div>
      </section>
      {error && <p className="error" role="alert">{error}</p>}
      {!docs && !error && <p className="muted">Loading…</p>}
      {docs && (
        <>
          <h2 className="section">My documents <span>{docs.owned.length}</span></h2>
          {list(docs.owned, 'No documents yet. Create one or import a file.')}
          <h2 className="section">Shared with me <span>{docs.shared.length}</span></h2>
          {list(docs.shared, 'Nothing has been shared with you yet.')}
        </>
      )}
    </main>
  );
}
