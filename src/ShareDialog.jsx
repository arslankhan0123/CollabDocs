import { useEffect, useState } from 'react';
import { api } from './api.js';

export default function ShareDialog({ docId, users, onClose }) {
  const [shares, setShares] = useState(null);
  const [userId, setUserId] = useState(users[0]?.id ?? '');
  const [role, setRole] = useState('editor');
  const [error, setError] = useState('');
  const base = `/documents/${docId}/shares`;

  const run = (promise) => promise.then((s) => { setShares(s); setError(''); }).catch((e) => setError(e.message));

  useEffect(() => { run(api(base)); }, [base]);

  return (
    <div className="backdrop" onClick={onClose} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label="Share document" onClick={(e) => e.stopPropagation()}>
        <h2>Share document</h2>
        <form onSubmit={(e) => { e.preventDefault(); run(api(`${base}/${userId}`, { method: 'PUT', body: { role } })); }}>
          <select aria-label="User" value={userId} onChange={(e) => setUserId(e.target.value)} autoFocus>
            {users.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.email})</option>)}
          </select>
          <select aria-label="Role" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="editor">Can edit</option>
            <option value="viewer">Can view</option>
          </select>
          <button className="primary">Share</button>
        </form>
        {error && <p className="error" role="alert">{error}</p>}
        <h3>People with access</h3>
        {shares?.length === 0 && <p className="muted">Only you.</p>}
        <ul>
          {shares?.map((s) => (
            <li key={s.userId}>
              <span>{s.name} · {s.role === 'editor' ? 'can edit' : 'can view'}</span>
              <button onClick={() => run(api(`${base}/${s.userId}`, { method: 'DELETE' }))}>Remove</button>
            </li>
          ))}
        </ul>
        <button onClick={onClose}>Done</button>
      </div>
    </div>
  );
}
