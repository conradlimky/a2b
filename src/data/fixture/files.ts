/** Fixture files (attachments, journal photos): data URLs under their own localStorage key, memory on the server. */
import { RepoError } from "../types";

const FILES_KEY = "a2b.fixture.files.v2";
const memFiles = new Map<string, string>();
const hasStorage = () => typeof window !== "undefined" && !!window.localStorage;

export function files(): Record<string, string> {
  if (!hasStorage()) return Object.fromEntries(memFiles);
  try {
    return JSON.parse(localStorage.getItem(FILES_KEY) ?? "{}") as Record<string, string>;
  } catch {
    return {};
  }
}
export function putFiles(next: Record<string, string>) {
  if (!hasStorage()) {
    memFiles.clear();
    Object.entries(next).forEach(([k, v]) => memFiles.set(k, v));
    return;
  }
  try {
    localStorage.setItem(FILES_KEY, JSON.stringify(next));
  } catch {
    throw new RepoError("invalid", "The demo's browser storage is full. Remove a file first.");
  }
}

export async function dataUrl(file: Blob): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${file.type};base64,${btoa(bin)}`;
}
