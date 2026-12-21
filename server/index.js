import express from 'express';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { createApp } from './app.js';
import { createDb } from './db.js';

const app = createApp(await createDb());
const dist = resolve(import.meta.dirname, '../dist');
if (existsSync(dist)) {
  app.use(express.static(dist));
  app.get('/{*path}', (_req, res) => res.sendFile(resolve(dist, 'index.html')));
}
const port = process.env.PORT || 3001;
app.listen(port, () => console.log(`Listening on http://localhost:${port}`));
