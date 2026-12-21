# AI workflow note

## Tools
Claude, used as an agentic coding assistant with access to a code workspace and my browser.

## Where AI sped up the work
Claude generated the application code, tests and document drafts from the assignment brief, and carried out most of the deployment steps in my browser. This compressed the build from hours to well under one.

## My part
I supplied the brief, directed the work step by step, set up the GitHub, Turso and Vercel accounts, approved access, and entered the secrets myself.

## Design choices proposed by the AI
Stack, sanitised HTML storage, mock sign-in, version-based conflict handling and the scope cuts.

## What was changed or rejected
- Render was dropped because it required a payment card; the app was adapted for Vercel.
- The first Vercel build failed with an ESM loading error; a dependency was pinned.
- Using two tabs showed that one could keep the previous user's name; a fix was added.

## Verification
- 4 automated API tests covering permissions, sanitising, stale writes and import.
- A scripted two-user browser run before deployment.
- On the live app: `.docx` import, save and reload, view-only sharing and blocked access for a third user (run by Claude).