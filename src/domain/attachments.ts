/** Attachment rules shared by both backends and the upload UI. */
export const ATTACHMENT_TYPES = ["application/pdf", "image/png", "image/jpeg", "image/webp", "image/heic", "image/gif", "text/plain"];
/** Storage bucket limit (Supabase). The browser-only demo keeps files in localStorage, so it allows less. */
export const MAX_BYTES = 10 * 1024 * 1024;
export const MAX_BYTES_DEMO = 2 * 1024 * 1024;

/** Safe object name: "<trip>/<id>-<cleaned file name>". */
export function attachmentPath(tripId: string, id: string, fileName: string): string {
  const clean =
    fileName
      .normalize("NFKD")
      .replace(/[^\w.\-]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^[-.]+|[-.]+$/g, "")
      .slice(-80) || "file";
  return `${tripId}/${id}-${clean}`;
}

export type FileProblem = "type" | "size" | "empty";

export function checkFile(f: { type: string; size: number }, max = MAX_BYTES): FileProblem | null {
  if (!f.size) return "empty";
  if (!ATTACHMENT_TYPES.includes(f.type)) return "type";
  if (f.size > max) return "size";
  return null;
}
