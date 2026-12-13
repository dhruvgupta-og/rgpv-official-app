import { Platform } from "react-native";

const GVIEW_PREFIX = "https://docs.google.com/gview";

export function getViewerUrl(rawUrl: string) {
  const url = rawUrl.trim();
  if (!url) return url;

  if (url.includes("drive.google.com")) {
    const fileIdMatch = url.match(/\/file\/d\/([^/]+)/);
    if (fileIdMatch?.[1]) {
      return `https://drive.google.com/file/d/${fileIdMatch[1]}/preview`;
    }
    const idMatch = url.match(/[?&]id=([^&]+)/);
    if (idMatch?.[1]) {
      return `https://drive.google.com/file/d/${idMatch[1]}/preview`;
    }
  }

  // Browsers show PDFs themselves, and Google's viewer refuses to load inside a frame
  // on the website ("docs.google.com refused to connect"), so the web uses the file as is.
  if (Platform.OS === "web") return url;

  // The Android WebView can't render PDFs, so the app goes through Google's viewer.
  return `${GVIEW_PREFIX}?embedded=true&url=${encodeURIComponent(url)}`;
}

/** The PDF file behind a viewer link (undoes the Google viewer wrapping). */
export function getDirectPdfUrl(viewerUrl: string) {
  if (!viewerUrl.startsWith(GVIEW_PREFIX)) return viewerUrl;
  try {
    return new URL(viewerUrl).searchParams.get("url") || viewerUrl;
  } catch {
    return viewerUrl;
  }
}
