# Exam Prep Assistant

Desktop app for exam revision: upload past papers and notes, then chat with an AI tutor about them. See `claudeexam.md` for the full prototype 1 spec.

## Status

Prototype 1 features are in: API key settings, document upload, streaming tutor chat, and Marking Mode (document picker with ordering and roles, question extraction, answer/hint/skip/try-again loop, marking cards with criteria, results with revision topics and Markdown export).

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Run with hot reload |
| `npm run build` | Build and package the installer into `release/` (`.exe` on Windows, `.dmg` on macOS: build on a Mac) |
| `npm run build:dir` | Build an unpacked app without an installer (faster) |
| `npm test` | Unit tests (Vitest; the API is mocked) |
| `npm run typecheck` | Type-check renderer and main process |

On first launch the app asks for an Anthropic API key. It's checked against the API, then encrypted with Electron `safeStorage` and saved in the user-data folder.

## Layout

```
electron/          main process (all API calls happen here)
  main.ts          window and security settings
  preload.ts       typed contextBridge API (window.api)
  ipc.ts           IPC handlers; validates everything from the renderer with zod
  keyStore.ts      encrypted API key storage
  ai/              chat(), classifyDocuments(), extractQuestions(), markAnswer(), giveHint(),
                   summariseResults(); structured output helper, config (MODEL), prompts, errors
  attachments.ts   photos of handwritten working attached to answers
  images.ts        downsizes large images before they're sent
  documents/       parsing (PDF, DOCX, TXT, MD, PNG, JPG) and the in-memory store
src/               React renderer
  components/      UI
  store/           Zustand stores (documents, chat, marking session, settings, toasts)
  lib/             types, zod schemas, IPC contract, and pure logic shared with main
                   (markingSession.ts is the Marking Mode state machine; marking.ts does scoring)
tests/             Vitest
```

The model, and per-task output limits and reasoning effort, are set in `electron/ai/config.ts`.

Marks are never added up by the model: it judges each marking criterion, and `src/lib/marking.ts` totals marks, assigns verdicts and computes the score and weakest topics.
