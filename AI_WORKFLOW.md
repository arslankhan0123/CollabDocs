# AI workflow note

> Draft. Edit so that every statement is true of your own work before submitting.

## Tools
Claude (agentic coding assistant).

## Where AI sped up the work
Claude wrote the API, the React UI, the tests, the deployment config and the first drafts of these documents from the assignment brief.

## Choices made by the AI
Stack, HTML storage, mock auth, version-based conflict handling and the scope cuts were proposed by Claude.

## What I changed or rejected
_TODO (yours): what you reviewed, changed, or disagreed with, and why._

## Verification
- Done by Claude: 4 API tests; a scripted two-user browser run (formatting survives reload, viewer is read-only, Markdown import, last keystrokes saved on navigation); a production build.
- Done on the live deployment by Claude: `.docx` import, save and reload, view-only sharing and blocked access for a third user. This found and fixed an ESM loading error and a stale signed-in user across tabs.
- Done by me: _TODO (yours): manual checks on the live URL._
