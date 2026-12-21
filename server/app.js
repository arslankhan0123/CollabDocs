import express from 'express';
import cookieParser from 'cookie-parser';
import multer from 'multer';
import { randomUUID, randomBytes } from 'node:crypto';
import { clean, fileToHtml, MAX_UPLOAD_BYTES } from './content.js';

const MAX_TITLE = 120;
const MAX_CONTENT = 500_000;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function validTitle(title) {
  if (typeof title !== 'string' || !title.trim()) throw new HttpError(400, 'Title cannot be empty.');
  if (title.trim().length > MAX_TITLE) throw new HttpError(400, `Title must be ${MAX_TITLE} characters or fewer.`);
  return title.trim();
}

function validContent(content) {
  if (typeof content !== 'string') throw new HttpError(400, 'Content must be a string.');
  if (content.length > MAX_CONTENT) throw new HttpError(413, 'Document is too large.');
  return clean(content);
}

export function createApp(db, { secret = process.env.SESSION_SECRET || randomBytes(32).toString('hex') } = {}) {
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser(secret));
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 } });

  const one = async (sql, args) => (await db.execute({ sql, args })).rows[0];
  const all = async (sql, args = []) => (await db.execute({ sql, args })).rows;

  // Mock auth: the reviewer picks a seeded user; a signed cookie remembers the choice.
  app.get('/api/users', async (_req, res) => res.json(await all('SELECT id, name, email FROM users ORDER BY name')));
  app.post('/api/session', async (req, res) => {
    const user = await one('SELECT id, name, email FROM users WHERE id = ?', [String(req.body?.userId)]);
    if (!user) throw new HttpError(400, 'Unknown user.');
    res.cookie('uid', user.id, {
      signed: true, httpOnly: true, sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production', maxAge: 7 * 24 * 3600 * 1000,
    });
    res.json(user);
  });
  app.delete('/api/session', (_req, res) => res.clearCookie('uid').status(204).end());

  app.use('/api', async (req, _res, next) => {
    const id = req.signedCookies.uid;
    req.user = id && (await one('SELECT id, name, email FROM users WHERE id = ?', [id]));
    if (!req.user) throw new HttpError(401, 'Please sign in.');
    next();
  });
  app.get('/api/session', (req, res) => res.json(req.user));

  // Single place where document access is decided.
  async function access(documentId, userId) {
    const doc = await one(
      `SELECT d.*, u.name AS owner_name, s.role AS shared_role FROM documents d
       JOIN users u ON u.id = d.owner_id
       LEFT JOIN shares s ON s.document_id = d.id AND s.user_id = ?
       WHERE d.id = ?`,
      [userId, documentId],
    );
    const role = doc && (doc.owner_id === userId ? 'owner' : doc.shared_role);
    // 404 rather than 403 so document ids cannot be probed.
    if (!role) throw new HttpError(404, 'Document not found.');
    return { doc, role };
  }

  const view = ({ doc, role }) => ({
    id: doc.id, title: doc.title, content: doc.content, version: doc.version,
    updatedAt: doc.updated_at, ownerName: doc.owner_name, role,
  });

  async function createDocument(userId, title, content) {
    const id = randomUUID();
    await db.execute({
      sql: 'INSERT INTO documents (id, owner_id, title, content, updated_at) VALUES (?, ?, ?, ?, ?)',
      args: [id, userId, title, content, new Date().toISOString()],
    });
    return view(await access(id, userId));
  }

  app.get('/api/documents', async (req, res) => {
    const owned = await all(
      `SELECT id, title, updated_at AS updatedAt FROM documents WHERE owner_id = ? ORDER BY updated_at DESC`,
      [req.user.id],
    );
    const shared = await all(
      `SELECT d.id, d.title, d.updated_at AS updatedAt, u.name AS ownerName, s.role
       FROM shares s JOIN documents d ON d.id = s.document_id JOIN users u ON u.id = d.owner_id
       WHERE s.user_id = ? ORDER BY d.updated_at DESC`,
      [req.user.id],
    );
    res.json({ owned, shared });
  });

  app.post('/api/documents', async (req, res) => {
    const title = req.body?.title === undefined ? 'Untitled document' : validTitle(req.body.title);
    res.status(201).json(await createDocument(req.user.id, title, validContent(req.body?.content ?? '')));
  });

  app.post('/api/documents/import', upload.single('file'), async (req, res) => {
    if (!req.file) throw new HttpError(400, 'Choose a file to import.');
    // multer reads filenames as latin1; recover UTF-8 names.
    const name = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
    let html;
    try {
      html = await fileToHtml(name, req.file.buffer);
    } catch (err) {
      throw new HttpError(400, name.toLowerCase().endsWith('.docx') ? 'Could not read this .docx file.' : err.message);
    }
    const title = name.replace(/\.[^.]+$/, '').trim().slice(0, MAX_TITLE) || 'Imported document';
    res.status(201).json(await createDocument(req.user.id, title, validContent(html)));
  });

  app.get('/api/documents/:id', async (req, res) => res.json(view(await access(req.params.id, req.user.id))));

  app.patch('/api/documents/:id', async (req, res) => {
    const { doc, role } = await access(req.params.id, req.user.id);
    if (role === 'viewer') throw new HttpError(403, 'You have view-only access.');
    const { title, content, version } = req.body ?? {};
    if (!Number.isInteger(version)) throw new HttpError(400, 'version is required.');
    if (title === undefined && content === undefined) throw new HttpError(400, 'Nothing to update.');
    // Optimistic concurrency: a stale save is rejected instead of silently overwriting.
    const result = await db.execute({
      sql: `UPDATE documents SET title = ?, content = ?, version = version + 1, updated_at = ?
            WHERE id = ? AND version = ?`,
      args: [
        title === undefined ? doc.title : validTitle(title),
        content === undefined ? doc.content : validContent(content),
        new Date().toISOString(), doc.id, version,
      ],
    });
    if (!result.rowsAffected) throw new HttpError(409, 'Someone else saved a newer version. Reload to continue.');
    res.json(view(await access(doc.id, req.user.id)));
  });

  async function requireOwner(req) {
    const found = await access(req.params.id, req.user.id);
    if (found.role !== 'owner') throw new HttpError(403, 'Only the owner can do this.');
    return found.doc;
  }

  app.delete('/api/documents/:id', async (req, res) => {
    const doc = await requireOwner(req);
    await db.batch(
      [
        { sql: 'DELETE FROM shares WHERE document_id = ?', args: [doc.id] },
        { sql: 'DELETE FROM documents WHERE id = ?', args: [doc.id] },
      ],
      'write',
    );
    res.status(204).end();
  });

  const listShares = (id) =>
    all(
      `SELECT u.id AS userId, u.name, u.email, s.role FROM shares s JOIN users u ON u.id = s.user_id
       WHERE s.document_id = ? ORDER BY u.name`,
      [id],
    );

  app.get('/api/documents/:id/shares', async (req, res) => {
    const doc = await requireOwner(req);
    res.json(await listShares(doc.id));
  });

  app.put('/api/documents/:id/shares/:userId', async (req, res) => {
    const doc = await requireOwner(req);
    const role = req.body?.role;
    if (!['viewer', 'editor'].includes(role)) throw new HttpError(400, 'Role must be viewer or editor.');
    if (req.params.userId === doc.owner_id) throw new HttpError(400, 'The owner already has access.');
    if (!(await one('SELECT 1 AS x FROM users WHERE id = ?', [req.params.userId]))) throw new HttpError(404, 'User not found.');
    await db.execute({
      sql: `INSERT INTO shares (document_id, user_id, role) VALUES (?, ?, ?)
            ON CONFLICT (document_id, user_id) DO UPDATE SET role = excluded.role`,
      args: [doc.id, req.params.userId, role],
    });
    res.json(await listShares(doc.id));
  });

  app.delete('/api/documents/:id/shares/:userId', async (req, res) => {
    const doc = await requireOwner(req);
    await db.execute({ sql: 'DELETE FROM shares WHERE document_id = ? AND user_id = ?', args: [doc.id, req.params.userId] });
    res.json(await listShares(doc.id));
  });

  app.use('/api', () => {
    throw new HttpError(404, 'Not found.');
  });

  app.use((err, _req, res, _next) => {
    if (err instanceof multer.MulterError) {
      const tooBig = err.code === 'LIMIT_FILE_SIZE';
      return res.status(tooBig ? 413 : 400).json({ error: tooBig ? 'File is larger than 2 MB.' : 'Upload failed.' });
    }
    const status = err.status || 500;
    if (status === 500) console.error(err);
    res.status(status).json({ error: status === 500 ? 'Something went wrong.' : err.message });
  });

  return app;
}
