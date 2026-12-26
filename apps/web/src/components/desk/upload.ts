import type { Schemas } from "@/lib/api/load";

export type StoredImage = Schemas["UploadedImage"];

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
export const UPLOAD_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

const FAILURES: Readonly<Record<number, string>> = {
  401: "Your session has ended. Sign in again in another tab, then add the image.",
  413: "That image is larger than 4 MB. Choose a smaller one.",
  415: "That file is not a JPEG, PNG or WebP image.",
};

/** Why a file cannot be used, before anything is uploaded. */
export function uploadProblem(file: Readonly<{ type: string; size: number }>): string | null {
  if (!UPLOAD_TYPES.some((type) => type === file.type)) return "Choose a JPEG, PNG or WebP image.";
  if (file.size > MAX_UPLOAD_BYTES) return "That image is larger than 4 MB. Choose a smaller one.";
  return null;
}

/** Reads an image in the browser, so that it can be shown before it is uploaded. */
export async function readImage(
  file: File,
): Promise<Readonly<{ source: string; width: number; height: number }>> {
  const source = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve(reader.result as string);
    };
    reader.onerror = () => {
      reject(new Error("The file could not be read."));
    };
    reader.readAsDataURL(file);
  });
  const image = new Image();
  image.src = source;
  await image.decode();
  return { source, width: image.naturalWidth, height: image.naturalHeight };
}

/** Stores an image. A string says why it was refused. */
export async function uploadImage(file: File, altText: string): Promise<StoredImage | string> {
  const form = new FormData();
  form.set("file", file);
  form.set("alt_text", altText);
  try {
    const response = await fetch("/api/admin/media", { method: "POST", body: form });
    if (response.ok) return (await response.json()) as StoredImage;
    return FAILURES[response.status] ?? "The image was not added. Try again in a moment.";
  } catch {
    return "The image was not added. Check your connection and try again.";
  }
}
