import { contextBridge, ipcRenderer, webUtils } from "electron";
import { IPC, type ChatEvent, type ExamPrepApi } from "../src/lib/ipc";

const api: ExamPrepApi = {
  settings: {
    hasApiKey: () => ipcRenderer.invoke(IPC.hasApiKey),
    setApiKey: (key) => ipcRenderer.invoke(IPC.setApiKey, key),
    clearApiKey: () => ipcRenderer.invoke(IPC.clearApiKey),
  },
  documents: {
    pickAndUpload: () => ipcRenderer.invoke(IPC.pickAndUpload),
    uploadPaths: (paths) => ipcRenderer.invoke(IPC.uploadPaths, paths),
    remove: (id) => ipcRenderer.invoke(IPC.removeDocument, id),
    pathForFile: (file) => webUtils.getPathForFile(file),
  },
  chat: {
    send: (request) => ipcRenderer.invoke(IPC.chatSend, request),
    cancel: (requestId) => ipcRenderer.send(IPC.chatCancel, requestId),
    onEvent: (listener) => {
      const handler = (_e: Electron.IpcRendererEvent, event: ChatEvent) => listener(event);
      ipcRenderer.on(IPC.chatEvent, handler);
      return () => ipcRenderer.removeListener(IPC.chatEvent, handler);
    },
  },
};

contextBridge.exposeInMainWorld("api", api);
