// Vercel entry point: the same Express app, run as a serverless function.
import { createApp } from '../server/app.js';
import { createDb } from '../server/db.js';

export default createApp(await createDb());
