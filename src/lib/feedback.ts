import { api } from "./api";

/** One of the learner's own reports, as GET /me/feedback returns it (keys are camelCased by api.ts). */
export interface MyReport { id: number; note: string; page: string | null; hasScreenshot: boolean; status: "open" | "closed" | string; createdAt: number }

export const NOTE_MIN = 3;
export const NOTE_MAX = 4000;
/** The API refuses a screenshot over 3,000,000 characters; stay well under it. */
const SHOT_MAX_CHARS = 2_500_000;
const MAX_EDGE = 1600;

export const listReports = () => api.get<MyReport[]>("/me/feedback");

export const sendReport = (note: string, page: string, screenshot: string | null) =>
  api.post<{ ok: boolean; id: number }>("/me/feedback", { note: note.trim(), page: page.slice(0, 500), ...(screenshot ? { screenshot } : {}) });

/**
 * A picked or pasted image as a JPEG data URL, longest edge 1600px. Screenshots are read for their layout, not their
 * pixels. If it is still too big for the API, the edge shrinks by a third until it fits.
 */
export async function shrinkImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("That file is not an image.");
  const bitmap = await createImageBitmap(file);
  try {
    let edge = MAX_EDGE;
    for (let i = 0; i < 4; i++) {
      const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const url = canvas.toDataURL("image/jpeg", 0.72);
      if (url.length <= SHOT_MAX_CHARS) return url;
      edge = Math.round(edge * 0.66);
    }
    throw new Error("That screenshot is too large. Crop it and try again.");
  } finally {
    bitmap.close();
  }
}
