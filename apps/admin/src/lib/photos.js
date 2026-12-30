/**
 * Gets a phone photo ready to upload: resized to at most 2000px and re-encoded in the browser. That keeps it well under
 * the server's size limit and drops the camera's metadata, including where the photo was taken.
 * (createImageBitmap, not a blob: URL, which the admin's content security policy would block.)
 */
export const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp";
const MAX_INPUT_BYTES = 30 * 1024 * 1024;

const toBlob = (canvas, type, quality) => new Promise((resolve) => canvas.toBlob(resolve, type, quality));

export async function preparePhoto(file, maxBytes) {
  if (!PHOTO_ACCEPT.split(",").includes(file.type)) throw new Error("Use a JPEG, PNG or WebP photo.");
  if (file.size > MAX_INPUT_BYTES) throw new Error("That photo is too large to open. Pick a smaller one.");
  let img;
  try { img = await createImageBitmap(file, { imageOrientation: "from-image" }); }
  catch { throw new Error("That file isn't a photo we can read."); }
  // JPEG stays JPEG; PNG and WebP can be transparent, so they become WebP (PNG where the browser can't write WebP)
  const type = file.type === "image/jpeg" ? "image/jpeg" : "image/webp";
  let scale = Math.min(1, 2000 / Math.max(img.width, img.height));
  try {
    for (let step = 0; step < 6; step++, scale *= 0.75) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Your browser can't prepare photos.");
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const blob = await toBlob(canvas, type, 0.85);
      if (blob && blob.size <= maxBytes) return { blob, name: file.name };
    }
  } finally {
    img.close?.();
  }
  throw new Error("That photo is still too large after shrinking it.");
}
