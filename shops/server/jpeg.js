// Removes location and other hidden data from a JPEG. The browser already does
// this when it shrinks a photo; this is the server's own guarantee.
// Returns null if the bytes are not a readable JPEG.
export function cleanJpeg(bytes) {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  const keep = [bytes.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= bytes.length) {
    if (bytes[i] !== 0xff) return null;
    const marker = bytes[i + 1];
    if (marker === 0xff) { i++; continue; }
    if (marker === 0xda) {
      // Picture data. Stop at the end marker so nothing hidden after it is kept.
      let end = -1;
      for (let j = i + 2; j + 1 < bytes.length; j++) if (bytes[j] === 0xff && bytes[j + 1] === 0xd9) { end = j + 2; break; }
      if (end < 0) return null;
      keep.push(bytes.subarray(i, end));
      const out = new Uint8Array(keep.reduce((n, part) => n + part.length, 0));
      let at = 0;
      for (const part of keep) { out.set(part, at); at += part.length; }
      return out;
    }
    const length = (bytes[i + 2] << 8) | bytes[i + 3];
    if (length < 2 || i + 2 + length > bytes.length) return null;
    const isAppData = marker >= 0xe1 && marker <= 0xef && marker !== 0xee; // EXIF, GPS, XMP, IPTC...
    const isColorProfile = marker === 0xe2 && String.fromCharCode(...bytes.subarray(i + 4, i + 15)) === 'ICC_PROFILE';
    if ((!isAppData || isColorProfile) && marker !== 0xfe) keep.push(bytes.subarray(i, i + 2 + length));
    i += 2 + length;
  }
  return null;
}
