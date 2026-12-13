/**
 * File uploads (paper PDFs, event posters).
 * With DATA_API_URL set, files go to Cloudflare R2 through the rgpv-data Worker and are
 * served from <DATA_API_URL>/files/<key> (or FILES_PUBLIC_URL/<key> if you put R2 on its own domain).
 * Without it, they still go to Firebase Storage as before.
 */
export function useR2() {
  return !!(process.env.DATA_API_URL && process.env.DATA_API_SECRET);
}

export function publicFileUrl(key: string) {
  const base = (process.env.FILES_PUBLIC_URL || `${process.env.DATA_API_URL!.replace(/\/$/, "")}/files`).replace(/\/$/, "");
  return `${base}/${key.split("/").map(encodeURIComponent).join("/")}`;
}

export async function uploadToR2(key: string, body: Buffer, contentType: string) {
  const base = process.env.DATA_API_URL!.replace(/\/$/, "");
  const res = await fetch(`${base}/files/${key.split("/").map(encodeURIComponent).join("/")}`, {
    method: "PUT",
    headers: {
      "content-type": contentType,
      authorization: `Bearer ${process.env.DATA_API_SECRET}`,
    },
    body: new Uint8Array(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`R2 upload failed (${res.status}): ${text}`);
  }
  return publicFileUrl(key);
}
