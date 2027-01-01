import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { makeId } from "./auth.js";
const ALLOWED_MIMES = {
    "image/jpeg": { kind: "image", maxBytes: 5 * 1024 * 1024, ext: "jpg" },
    "image/png": { kind: "image", maxBytes: 5 * 1024 * 1024, ext: "png" },
    "image/webp": { kind: "image", maxBytes: 5 * 1024 * 1024, ext: "webp" },
    "video/mp4": { kind: "video", maxBytes: 25 * 1024 * 1024, ext: "mp4" },
    "video/webm": { kind: "video", maxBytes: 25 * 1024 * 1024, ext: "webm" },
};
export function verifyMagicBytes(mime, buf) {
    if (buf.length < 12)
        return false;
    if (mime === "image/jpeg")
        return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    if (mime === "image/png")
        return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    if (mime === "image/webp")
        return buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP";
    if (mime === "video/mp4")
        return buf.subarray(4, 8).toString("ascii") === "ftyp";
    if (mime === "video/webm")
        return buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3;
    return false;
}
export function getMediaStorageDir() {
    const dir = process.env.INKCARE_STORAGE_DIR || join(process.cwd(), ".storage", "media");
    mkdirSync(dir, { recursive: true });
    return dir;
}
export function saveValidatedMedia(input) {
    const spec = ALLOWED_MIMES[input.mimeType];
    if (!spec) {
        throw new Error("UNSUPPORTED_MEDIA_TYPE");
    }
    const cleanB64 = input.base64Data.replace(/^data:[^;]+;base64,/, "").trim();
    const buf = Buffer.from(cleanB64, "base64");
    if (buf.length === 0 || buf.length > spec.maxBytes) {
        throw new Error("FILE_TOO_LARGE");
    }
    if (!verifyMagicBytes(input.mimeType, buf)) {
        throw new Error("INVALID_FILE_SIGNATURE");
    }
    const id = makeId("med");
    const storageDir = getMediaStorageDir();
    const fileName = `${id}.${spec.ext}`;
    const storagePath = join(storageDir, fileName);
    writeFileSync(storagePath, buf, { mode: 0o600 });
    const safeName = input.originalName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100) || fileName;
    return { id, kind: spec.kind, byteSize: buf.length, storagePath, safeName };
}
export function readStoredMedia(storagePath) {
    if (!existsSync(storagePath))
        return null;
    return readFileSync(storagePath);
}
