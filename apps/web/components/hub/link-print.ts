/** A short fingerprint of a meeting link, so the page can tell the link changed without ever shipping the link itself. */
export function linkPrint(url: string | null) {
  if (!url) return "none";
  let h = 0;
  for (let i = 0; i < url.length; i++) h = (h * 31 + url.charCodeAt(i)) | 0;
  return String(h >>> 0);
}
