import { useEffect, useState } from 'react';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { api } from './api.js';
import { useAutosave } from './useAutosave.js';
import ShareDialog from './ShareDialog.jsx';
import { Icon } from './ui.jsx';

const STATUS = { saved: 'All changes saved', saving: 'Saving…', unsaved: 'Unsaved changes', error: 'Save failed, retrying', blocked: 'Not saved' };

export default function DocumentPage({ id, users, user }) {
  const [doc, setDoc] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api(`/documents/${id}`).then(setDoc).catch((e) => setError(e.message));
  }, [id]);

  if (error) return <main className="page"><p className="error" role="alert">{error}</p><a href="#/">Back to documents</a></main>;
  if (!doc) return <p className="center">Loading…</p>;
  return <Editor doc={doc} users={users} user={user} />;
}

function Editor({ doc, users, user }) {
  const readOnly = doc.role === 'viewer';
  const [title, setTitle] = useState(doc.title);
  const [savedTitle, setSavedTitle] = useState(doc.title);
  const [sharing, setSharing] = useState(false);
  const { status, error, queue, flush, setVersion } = useAutosave(doc.id);
  useState(() => setVersion(doc.version));

  const editor = useEditor({
    extensions: [StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: false })],
    content: doc.content,
    editable: !readOnly,
    onUpdate: ({ editor }) => queue({ content: editor.getHTML() }),
  });

  function commitTitle() {
    const next = title.trim();
    if (!next) return setTitle(savedTitle);
    if (next === savedTitle) return;
    setTitle(next);
    setSavedTitle(next);
    queue({ title: next });
    flush();
  }

  async function remove() {
    if (!window.confirm(`Delete "${savedTitle}" for everyone? This cannot be undone.`)) return;
    try {
      await api(`/documents/${doc.id}`, { method: 'DELETE' });
      window.location.hash = '#/';
    } catch (e) {
      window.alert(e.message);
    }
  }

  return (
    <main className="page">
      <div className="docbar">
        <a className="back" href="#/" aria-label="Back to documents"><Icon name="back" /></a>
        <input
          className="title"
          aria-label="Document title"
          value={title}
          maxLength={120}
          readOnly={readOnly}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={commitTitle}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
        <span className={`badge ${doc.role}`}>{doc.role === 'owner' ? 'Owner' : `Shared by ${doc.ownerName} · ${doc.role}`}</span>
        {!readOnly && <span className={`status ${status}`} aria-live="polite">{STATUS[status]}</span>}
        {doc.role === 'owner' && (
          <>
            <button className="primary" onClick={() => setSharing(true)}><Icon name="share" />Share</button>
            <button className="danger" onClick={remove}><Icon name="trash" />Delete</button>
          </>
        )}
      </div>
      {error && (
        <p className="error" role="alert">
          {error} {status === 'blocked' && <button onClick={() => window.location.reload()}>Reload (discards unsaved edits)</button>}
        </p>
      )}
      {readOnly ? <p className="notice">View only. Ask the owner for edit access.</p> : <Toolbar editor={editor} />}
      <EditorContent editor={editor} className="sheet" />
      {sharing && <ShareDialog docId={doc.id} users={users.filter((u) => u.id !== user.id)} onClose={() => setSharing(false)} />}
    </main>
  );
}

const BUTTONS = [
  ['B', 'Bold', 'bold', (c) => c.toggleBold()],
  ['I', 'Italic', 'italic', (c) => c.toggleItalic()],
  ['U', 'Underline', 'underline', (c) => c.toggleUnderline()],
  ['H1', 'Heading 1', 'h1', (c) => c.toggleHeading({ level: 1 })],
  ['H2', 'Heading 2', 'h2', (c) => c.toggleHeading({ level: 2 })],
  ['H3', 'Heading 3', 'h3', (c) => c.toggleHeading({ level: 3 })],
  [<Icon name="bulletList" />, 'Bulleted list', 'bulletList', (c) => c.toggleBulletList()],
  [<Icon name="orderedList" />, 'Numbered list', 'orderedList', (c) => c.toggleOrderedList()],
];

function Toolbar({ editor }) {
  const active = useEditorState({
    editor,
    selector: ({ editor }) =>
      editor && Object.fromEntries(
        BUTTONS.map(([, , key]) => [key, key[0] === 'h' ? editor.isActive('heading', { level: Number(key[1]) }) : editor.isActive(key)]),
      ),
  });
  if (!editor) return null;
  return (
    <div className="toolbar" role="toolbar" aria-label="Formatting">
      {BUTTONS.map(([label, name, key, apply]) => (
        <button
          key={key}
          title={name}
          aria-label={name}
          aria-pressed={!!active?.[key]}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => apply(editor.chain().focus()).run()}
        >
          {label}
        </button>
      ))}
      <span className="divider" />
      <button title="Undo" aria-label="Undo" onClick={() => editor.chain().focus().undo().run()}><Icon name="undo" /></button>
      <button title="Redo" aria-label="Redo" onClick={() => editor.chain().focus().redo().run()}><Icon name="redo" /></button>
    </div>
  );
}
