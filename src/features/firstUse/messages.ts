/**
 * Error texts of the first use (docs/07-ux.md, steps 3 to 5). The core's
 * errors carry no secret and no path; the screen adds the address the user typed.
 */
import type { FolderError, LoginError } from "../../ipc/bindings";
import { t, type MessageKey } from "../../i18n";

const LOGIN_TEXTS: Partial<Record<LoginError["kind"], MessageKey>> = {
  NotNextcloud: "firstUse.error.notNextcloud",
  InvalidAddress: "firstUse.error.notNextcloud",
  EmptyAddress: "firstUse.error.notNextcloud",
  NoConnection: "firstUse.error.noConnection",
  InvalidCertificate: "firstUse.error.invalidCertificate",
  NotHttps: "firstUse.error.notHttps",
  TimedOut: "firstUse.login.timedOut",
  Keychain: "firstUse.error.keychain",
};

const FOLDER_TEXTS: Partial<Record<FolderError["kind"], MessageKey>> = {
  NoConnection: "firstUse.error.noConnection",
  InvalidCertificate: "firstUse.error.invalidCertificate",
};

export function loginMessage(error: LoginError, server: string): string {
  return t(LOGIN_TEXTS[error.kind] ?? "firstUse.error.other", { server });
}

export function folderMessage(error: FolderError, server: string): string {
  return t(FOLDER_TEXTS[error.kind] ?? "firstUse.error.other", { server });
}
