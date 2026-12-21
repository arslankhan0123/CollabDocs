# Architecture note

## Shape
React + TipTap (ProseMirror) single-page app, Express JSON API, libSQL (SQLite file locally, Turso when hosted). Locally one Node process serves both; on Vercel the same app runs as a serverless function next to the static frontend. SESSION_SECRET must be set there so all instances accept the same cookie.

## What was prioritised
1. A dependable editing and saving loop.
2. Access control enforced on the server.
3. Import that lands in the same editable format.

## Key decisions
- **Content stored as sanitised HTML.** Simple and readable, preserves formatting, and import converters already produce it. The server allowlist matches what the editor can express. TipTap JSON would be the better choice for live collaboration.
- **One access function** decides owner/editor/viewer for every document route. Users without access get 404, so ids cannot be probed.
- **Autosave with a version number.** Saves are debounced and serialised per tab. A stale write gets 409 and the user is told to reload, rather than silently overwriting someone's work.
- **Mock auth** with a signed cookie. It is not secure (anyone can pick any user) and is there only to demonstrate sharing.
- **Import creates a new document**, so it can never damage an existing one.

## Deliberately cut
Real-time co-editing (needs CRDT/OT), authentication, images and tables, attachments, version history.

## Tests
API tests cover permissions, revocation, sanitising, formatting round-trip, stale writes and import validation. The UI has no committed automated tests.
