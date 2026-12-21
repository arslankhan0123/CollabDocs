# CollabDocs

A lightweight collaborative document editor: rich text, file import, sharing with view/edit roles.

**Live URL:** _add after deployment_

## Run locally
Requires Node 20+.

```bash
npm install
npm run build
npm start          # http://localhost:3001
```
For development with reload: `npm run dev`, then open http://localhost:5173.
Tests: `npm test`.

Data is stored in `data/app.db`. Environment variables are listed in `.env.example` (set them in your shell or host).

## Test accounts
Sign-in is mocked: click a seeded user (Alice, Bob or Carol). No password.

## Review the sharing flow
1. Sign in as Alice, create a document, click **Share**, give Bob "Can view".
2. In a private window, sign in as Bob. The document is under **Shared with me** and is read-only.
3. Change Bob to "Can edit" (Bob reloads), or remove access.

## File import
`.txt`, `.md`, `.docx`, up to 2 MB. Each import creates a new document. Images, tables, links and colours are not kept.

## Deploy (Render + Turso)
1. Create a database at turso.tech; copy its URL and a token.
2. On Render choose **New > Blueprint**, select this repository, and enter `DATABASE_URL` and `DATABASE_AUTH_TOKEN`.

Without a hosted database, data on Render's free disk is lost on restart. The free service sleeps when idle, so the first request can be slow.

## Status
**Working:** create, rename, edit, autosave, reopen, delete (owner); bold, italic, underline, headings, lists, undo/redo; import; share, change role, revoke.

**Not built:** real authentication, live co-editing and presence, version history, export, attachments.

**Next 2-4 hours:** real sign-in; browser tests for the editor flow; Markdown export; refresh a viewer's page when the document changes; code-split the editor bundle.
