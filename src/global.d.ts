import type { ExamPrepApi } from "./lib/ipc";

declare global {
  interface Window {
    api: ExamPrepApi;
  }
}
