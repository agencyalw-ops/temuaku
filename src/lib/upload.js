"use client";

// Direct upload to Supabase Storage with the signed URL issued by the backend (User Backend PRD §09). XHR is used
// instead of fetch so the editor can show progress. The request matches supabase-js uploadToSignedUrl (multipart PUT).
export function uploadToSignedUrl(url, file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.upload.onprogress = (event) => { if (event.lengthComputable) onProgress?.(Math.round((event.loaded / event.total) * 100)); };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`UPLOAD_${xhr.status}`)));
    xhr.onerror = () => reject(new Error("UPLOAD_NETWORK"));
    xhr.onabort = () => reject(new Error("UPLOAD_ABORTED"));
    const body = new FormData();
    body.append("cacheControl", "3600");
    body.append("", file);
    xhr.send(body);
  });
}

export const photoTypes = ["image/jpeg", "image/png", "image/webp"];
export const musicTypes = ["audio/mpeg", "audio/mp4", "audio/ogg"];
