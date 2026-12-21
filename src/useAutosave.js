import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api.js';

// Debounced autosave. Only one request is in flight at a time, so our own saves
// never conflict with each other; a 409 therefore means someone else saved.
export function useAutosave(id) {
  const [status, setStatus] = useState('saved');
  const [error, setError] = useState('');
  const state = useRef({ version: 0, pending: {}, inFlight: false, timer: null, blocked: false });

  const flush = useCallback(async () => {
    const s = state.current;
    clearTimeout(s.timer);
    if (s.inFlight || s.blocked || !Object.keys(s.pending).length) return;
    const changes = s.pending;
    s.pending = {};
    s.inFlight = true;
    setStatus('saving');
    try {
      const doc = await api(`/documents/${id}`, { method: 'PATCH', body: { ...changes, version: s.version } });
      s.version = doc.version;
      s.inFlight = false;
      setError('');
      if (Object.keys(s.pending).length) flush();
      else setStatus('saved');
    } catch (e) {
      s.inFlight = false;
      s.pending = { ...changes, ...s.pending };
      setError(e.message);
      if (e.status && e.status < 500) {
        s.blocked = true; // conflict, revoked access or invalid input: retrying will not help
        setStatus('blocked');
      } else {
        setStatus('error');
        s.timer = setTimeout(flush, 5000);
      }
    }
  }, [id]);

  const queue = useCallback((changes) => {
    const s = state.current;
    Object.assign(s.pending, changes);
    if (s.blocked) return;
    setStatus('unsaved');
    clearTimeout(s.timer);
    s.timer = setTimeout(flush, 800);
  }, [flush]);

  const setVersion = useCallback((v) => { state.current.version = v; }, []);

  useEffect(() => {
    const warn = (e) => {
      const s = state.current;
      if (s.inFlight || Object.keys(s.pending).length) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => {
      window.removeEventListener('beforeunload', warn);
      flush(); // leaving the page inside the app
    };
  }, [flush]);

  return { status, error, queue, flush, setVersion };
}
