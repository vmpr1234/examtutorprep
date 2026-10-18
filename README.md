# Exam Prep Assistant

Desktop app for exam revision: upload past papers and notes, then chat with an AI tutor about them. See `claudeexam.md` for the full prototype 1 spec.

## Status

Slice 1 is done: scaffold, API key settings, document upload and streaming tutor chat. Marking Mode comes next (the button is in place but disabled).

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
  ai/              chat() plus shared client, config (MODEL), prompts, caching, errors
  documents/       parsing (PDF, DOCX, TXT, MD, PNG, JPG) and the in-memory store
src/               React renderer
  components/      UI
  store/           Zustand stores (documents, chat, settings, toasts)
  lib/             types, IPC contract and pure helpers shared with main
tests/             Vitest
```

The model is set in `electron/ai/config.ts`.
