// Midtrans Snap as a popup on this site (Snap.js). The backend sends the public client key and environment with the
// payable attempt; only the two official Snap.js URLs below are ever loaded. Without that data, or if Snap.js cannot
// load, the caller falls back to the Snap page (redirect). The popup never decides payment: the order page always
// asks the backend, which checks Midtrans.
const scripts = {
  sandbox: "https://app.sandbox.midtrans.com/snap/snap.js",
  production: "https://app.midtrans.com/snap/snap.js",
};

let loading = null;

function loadSnap({ environment, clientKey }) {
  const src = scripts[environment];
  if (!src || typeof clientKey !== "string" || !/^(SB-)?Mid-client-[^\s"'`]+$/.test(clientKey)) return Promise.reject(new Error("snap config"));
  if (loading?.src === src) return loading.promise;
  const promise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.dataset.clientKey = clientKey;
    script.async = true;
    script.onload = () => (window.snap?.pay ? resolve(window.snap) : reject(new Error("snap missing")));
    script.onerror = () => {
      script.remove();
      loading = null;
      reject(new Error("snap load"));
    };
    document.head.append(script);
  });
  loading = { src, promise };
  return promise;
}

// Resolves when the popup is done: "success" | "pending" | "error" | "closed". Rejects when the popup cannot open.
export async function openSnapPopup(attempt) {
  const snap = await loadSnap(attempt.snap ?? {});
  return new Promise((resolve, reject) => {
    try {
      snap.pay(attempt.token, {
        onSuccess: () => resolve("success"),
        onPending: () => resolve("pending"),
        onError: () => resolve("error"),
        onClose: () => resolve("closed"),
      });
    } catch (error) {
      reject(error);
    }
  });
}
