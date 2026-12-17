import { Capacitor } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { isNativePlatformRuntime } from "./webStorage";

export const FLOCK_PHOTOS_DIR = "flock-photos";
export const MAX_HEN_PHOTO_DIMENSION_PX = 1024;
export const HEN_PHOTO_JPEG_QUALITY = 0.82;

export interface PhotoFilesystemLike {
  writeFile(options: {
    path: string;
    data: string;
    directory: Directory;
    recursive?: boolean;
  }): Promise<{ uri: string }>;
  readFile(options: {
    path: string;
    directory: Directory;
  }): Promise<{ data: string | Blob }>;
  getUri(options: {
    path: string;
    directory: Directory;
  }): Promise<{ uri: string }>;
  deleteFile?(options: {
    path: string;
    directory: Directory;
  }): Promise<void>;
}

export interface PhotoRuntimeDeps {
  isNative?: () => boolean;
  filesystem?: PhotoFilesystemLike;
  convertFileSrc?: (path: string) => string;
  compressDataUrl?: (dataUrl: string) => Promise<string>;
}

const resolvedPhotoUrlCache = new Map<string, string>();

export function isRelativePhotoPath(uri: string | null | undefined): boolean {
  if (!uri || typeof uri !== "string") return false;
  const trimmed = uri.trim();
  return (
    trimmed.startsWith(`${FLOCK_PHOTOS_DIR}/`) ||
    trimmed.startsWith(`/${FLOCK_PHOTOS_DIR}/`)
  );
}

export function isDataUrlPhoto(uri: string | null | undefined): boolean {
  return typeof uri === "string" && uri.trim().startsWith("data:image/");
}

function sanitizePhotoId(hint?: string): string {
  const clean = (hint ?? "hen")
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
  const rand = Math.random().toString(36).slice(2, 8);
  return `${clean || "hen"}_${Date.now()}_${rand}`;
}

function extractBase64Payload(dataUrl: string): { mime: string; base64: string } {
  const trimmed = dataUrl.trim();
  const match = trimmed.match(/^data:([^;]+);base64,(.+)$/s);
  if (match) {
    return { mime: match[1] || "image/jpeg", base64: match[2].trim() };
  }
  return { mime: "image/jpeg", base64: trimmed };
}

function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("PHOTO_READ_FAILED"));
      }
    };
    reader.onerror = () => reject(new Error("PHOTO_READ_FAILED"));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("PHOTO_DECODE_FAILED"));
    img.src = src;
  });
}

/**
 * Resizes any image to max 1024px (preserving aspect ratio) and re-encodes as JPEG
 * so neither Filesystem nor PWA localStorage accumulates oversized multi-MB blobs.
 */
export async function compressImageDataUrl(
  dataUrl: string,
  maxDimension = MAX_HEN_PHOTO_DIMENSION_PX,
  quality = HEN_PHOTO_JPEG_QUALITY
): Promise<string> {
  if (typeof document === "undefined" || typeof Image === "undefined") {
    return dataUrl;
  }
  try {
    const img = await loadImageElement(dataUrl);
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) return dataUrl;

    const scale = Math.min(1, maxDimension / Math.max(width, height));
    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return dataUrl;

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const compressed = canvas.toDataURL("image/jpeg", quality);
    return compressed.startsWith("data:image/") ? compressed : dataUrl;
  } catch {
    return dataUrl;
  }
}

export async function compressImageFileToDataUrl(
  file: Blob,
  maxDimension = MAX_HEN_PHOTO_DIMENSION_PX,
  quality = HEN_PHOTO_JPEG_QUALITY
): Promise<string> {
  const raw = await readFileAsDataUrl(file);
  return compressImageDataUrl(raw, maxDimension, quality);
}

/**
 * Persists a photo for a hen:
 * - On native Android: compresses to JPEG <= 1024px, writes to Directory.Data/flock-photos/<id>.jpg,
 *   and returns ONLY the relative reference (`flock-photos/<id>.jpg`).
 * - On Web/PWA: compresses to JPEG <= 1024px DataURL and returns it.
 */
export async function persistHenPhoto(
  inputUri: string | null | undefined,
  idHint?: string,
  deps?: PhotoRuntimeDeps
): Promise<string | null> {
  if (!inputUri || !inputUri.trim()) return null;
  const trimmed = inputUri.trim();

  if (isRelativePhotoPath(trimmed)) {
    return trimmed.replace(/^\/+/, "");
  }

  const isNative = deps?.isNative ? deps.isNative() : isNativePlatformRuntime();
  const compress = deps?.compressDataUrl ?? compressImageDataUrl;
  const normalizedDataUrl = isDataUrlPhoto(trimmed) ? await compress(trimmed) : trimmed;

  if (!isNative) {
    return normalizedDataUrl;
  }

  if (!isDataUrlPhoto(normalizedDataUrl)) {
    return normalizedDataUrl;
  }

  const fs = deps?.filesystem ?? Filesystem;
  const relativePath = `${FLOCK_PHOTOS_DIR}/${sanitizePhotoId(idHint)}.jpg`;
  const { base64 } = extractBase64Payload(normalizedDataUrl);

  const writeRes = await fs.writeFile({
    path: relativePath,
    data: base64,
    directory: Directory.Data,
    recursive: true,
  });

  const convert = deps?.convertFileSrc ?? ((p: string) => Capacitor.convertFileSrc(p));
  if (writeRes?.uri) {
    resolvedPhotoUrlCache.set(relativePath, convert(writeRes.uri));
  }

  return relativePath;
}

export async function persistHenPhotoFromFile(
  file: Blob,
  idHint?: string,
  deps?: PhotoRuntimeDeps
): Promise<string> {
  const compressedDataUrl = await compressImageFileToDataUrl(file);
  const stored = await persistHenPhoto(compressedDataUrl, idHint, deps);
  return stored ?? compressedDataUrl;
}

/**
 * Converts a stored photo reference (`flock-photos/...` or DataURL) into a displayable `<img src>`
 * that survives WebView/app restarts on Android.
 */
export async function resolvePhotoDisplaySrc(
  photoUri: string | null | undefined,
  deps?: PhotoRuntimeDeps
): Promise<string | null> {
  if (!photoUri || !photoUri.trim()) return null;
  const trimmed = photoUri.trim();

  if (!isRelativePhotoPath(trimmed)) {
    return trimmed;
  }

  const normalizedPath = trimmed.replace(/^\/+/, "");
  const cached = resolvedPhotoUrlCache.get(normalizedPath);
  if (cached) return cached;

  const isNative = deps?.isNative ? deps.isNative() : isNativePlatformRuntime();
  if (!isNative) return null;

  const fs = deps?.filesystem ?? Filesystem;
  const convert = deps?.convertFileSrc ?? ((p: string) => Capacitor.convertFileSrc(p));

  try {
    const uriRes = await fs.getUri({
      path: normalizedPath,
      directory: Directory.Data,
    });
    if (uriRes?.uri) {
      const converted = convert(uriRes.uri);
      resolvedPhotoUrlCache.set(normalizedPath, converted);
      return converted;
    }
  } catch {
    // Fall back to direct readFile if getUri is unavailable
  }

  try {
    const readRes = await fs.readFile({
      path: normalizedPath,
      directory: Directory.Data,
    });
    if (typeof readRes?.data === "string" && readRes.data.length > 0) {
      const url = readRes.data.startsWith("data:")
        ? readRes.data
        : `data:image/jpeg;base64,${readRes.data}`;
      resolvedPhotoUrlCache.set(normalizedPath, url);
      return url;
    }
  } catch {
    // Missing photo file on disk
  }

  return null;
}

/**
 * Exports a hen photo stored in Filesystem (`flock-photos/...`) as a portable DataURL
 * for JSON backups, without mutating the SQLite database row.
 */
export async function inlinePhotoForBackup(
  photoUri: string | null | undefined,
  deps?: PhotoRuntimeDeps
): Promise<string | null> {
  if (!photoUri || !photoUri.trim()) return null;
  const trimmed = photoUri.trim();
  if (!isRelativePhotoPath(trimmed)) {
    return trimmed;
  }

  const fs = deps?.filesystem ?? Filesystem;
  const normalizedPath = trimmed.replace(/^\/+/, "");
  try {
    const res = await fs.readFile({
      path: normalizedPath,
      directory: Directory.Data,
    });
    if (typeof res?.data === "string" && res.data.length > 0) {
      return res.data.startsWith("data:")
        ? res.data
        : `data:image/jpeg;base64,${res.data}`;
    }
  } catch {
    // Keep path string if file cannot be read
  }
  return normalizedPath;
}

export async function deleteStoredHenPhoto(
  photoUri: string | null | undefined,
  deps?: PhotoRuntimeDeps
): Promise<void> {
  if (!isRelativePhotoPath(photoUri)) return;
  const normalizedPath = photoUri!.trim().replace(/^\/+/, "");
  resolvedPhotoUrlCache.delete(normalizedPath);

  const isNative = deps?.isNative ? deps.isNative() : isNativePlatformRuntime();
  if (!isNative) return;

  const fs = deps?.filesystem ?? Filesystem;
  if (!fs.deleteFile) return;
  try {
    await fs.deleteFile({
      path: normalizedPath,
      directory: Directory.Data,
    });
  } catch {
    // Non-fatal cleanup
  }
}

export function clearResolvedPhotoCacheForTests(): void {
  resolvedPhotoUrlCache.clear();
}
