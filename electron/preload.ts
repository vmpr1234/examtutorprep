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
    list: () => ipcRenderer.invoke(IPC.listDocuments),
    clearAll: () => ipcRenderer.invoke(IPC.clearDocuments),
    categorise: (docIds, folders, section) => ipcRenderer.invoke(IPC.categorise, docIds, folders, section),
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
  marking: {
    classify: (docIds) => ipcRenderer.invoke(IPC.classify, docIds),
    extract: (examIds, guideIds) => ipcRenderer.invoke(IPC.extract, examIds, guideIds),
    mark: (request) => ipcRenderer.invoke(IPC.mark, request),
    hint: (request) => ipcRenderer.invoke(IPC.hint, request),
    summarise: (request) => ipcRenderer.invoke(IPC.summarise, request),
    pickAnswerImages: () => ipcRenderer.invoke(IPC.pickAnswerImages),
    releaseAnswerImages: (ids) => ipcRenderer.send(IPC.releaseAnswerImages, ids),
  },
  context: {
    derive: (docIds, section, existing) => ipcRenderer.invoke(IPC.deriveContext, docIds, section, existing),
  },
  tutor: {
    generate: (request) => ipcRenderer.invoke(IPC.generateMaterial, request),
    differentiate: (request) => ipcRenderer.invoke(IPC.differentiate, request),
    markWork: (request) => ipcRenderer.invoke(IPC.markWork, request),
  },
  dev: {
    testPackPaths: () => ipcRenderer.invoke(IPC.testPackPaths),
  },
  files: {
    saveMarkdown: (defaultName, content) => ipcRenderer.invoke(IPC.saveMarkdown, defaultName, content),
  },
};

contextBridge.exposeInMainWorld("api", api);
