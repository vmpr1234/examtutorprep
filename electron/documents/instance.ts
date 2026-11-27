import { app } from "electron";
import { join } from "node:path";
import { createDocumentStore } from "./store";

/** The app's document store, saved under the user's data folder. */
export const documentStore = createDocumentStore(() => join(app.getPath("userData"), "documents"));
