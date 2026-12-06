// Registration checks done in the form, before Supabase Auth is called. The backend validates the phone number again
// when it stores it (profiles.phone accepts only the normalized +628… form).

// Indonesian mobile numbers: 08…, 628… or +628…, 10–13 digits in the 08… form. Spaces, dots, dashes and brackets are
// ignored. Returns the number as +628… or null.
export function normalizePhone(value) {
  const compact = String(value ?? "").replace(/[\s.\-()]/g, "");
  if (!/^\+?\d+$/.test(compact)) return null;
  let national;
  if (compact.startsWith("+62")) national = compact.slice(3);
  else if (compact.startsWith("62")) national = compact.slice(2);
  else if (compact.startsWith("0")) national = compact.slice(1);
  else return null;
  if (national.startsWith("0")) national = national.slice(1); // "+62 0812…"
  return /^8[1-9]\d{7,10}$/.test(national) ? `+62${national}` : null;
}

// Shown as 0812-3456-7890.
export function formatPhone(phone) {
  if (!phone?.startsWith("+62")) return phone ?? "";
  const local = `0${phone.slice(3)}`;
  return [local.slice(0, 4), local.slice(4, 8), local.slice(8)].filter(Boolean).join("-");
}

const localPart = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/i;
const label = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;

// Throwaway inboxes: an account is the customer's way to reach their orders and invitations later.
const disposable = new Set([
  "mailinator.com", "guerrillamail.com", "guerrillamail.net", "guerrillamail.org", "guerrillamailblock.com", "sharklasers.com",
  "grr.la", "10minutemail.com", "10minutemail.net", "20minutemail.com", "temp-mail.org", "temp-mail.io", "tempmail.com",
  "tempmail.net", "tempmailo.com", "tempail.com", "tempr.email", "yopmail.com", "yopmail.net", "yopmail.fr", "trashmail.com",
  "trashmail.de", "getnada.com", "nada.email", "dispostable.com", "maildrop.cc", "throwawaymail.com", "fakeinbox.com",
  "mailnesia.com", "mintemail.com", "emailondeck.com", "moakt.com", "mohmal.com", "mytemp.email", "spamgourmet.com",
  "getairmail.com", "mailcatch.com", "burnermail.io", "discard.email", "inboxkitten.com", "minuteinbox.com", "emailfake.com",
  "fakemail.net", "tmpmail.org", "tmpmail.net", "tmail.ws", "33mail.com", "spambox.us", "mail.tm", "mail.gw", "dropmail.me",
  "1secmail.com", "1secmail.org", "1secmail.net", "harakirimail.com", "mailpoof.com", "linshiyouxiang.net", "byom.de",
]);

// Large providers whose misspellings are worth a hint (gmial.com → gmail.com).
const popular = [
  "gmail.com", "yahoo.com", "yahoo.co.id", "hotmail.com", "outlook.com", "outlook.co.id", "icloud.com", "ymail.com",
  "rocketmail.com", "protonmail.com", "live.com",
];
const tldTypos = { con: "com", cmo: "com", ocm: "com", vom: "com", xom: "com", comm: "com", coom: "com", cpm: "com", om: "com" };

// Edit distance where swapping two neighbouring letters (gmial) counts as one edit.
function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

// Real providers close to a popular name (mail.com ~ gmail.com): never "corrected".
const known = new Set([...popular, "mail.com", "email.com", "gmx.com", "aol.com", "me.com", "msn.com", "zoho.com", "proton.me",
  "yandex.com", "hotmail.co.id", "live.co.id", "yahoo.co.uk", "googlemail.com"]);

function suggestDomain(domain) {
  if (known.has(domain)) return null;
  // Short names differ by one edit from many real domains: allow two edits only for longer ones.
  const allowed = domain.length >= 11 ? 2 : 1;
  let best = null;
  for (const candidate of popular) {
    const gap = distance(domain, candidate);
    if (gap <= allowed && (!best || gap < best.gap)) best = { candidate, gap };
  }
  if (best) return best.candidate;
  const parts = domain.split(".");
  const fixed = tldTypos[parts.at(-1)];
  return fixed ? [...parts.slice(0, -1), fixed].join(".") : null;
}

// { error } when the address cannot be used, { suggestion } when it looks misspelled, {} otherwise. Disposable and
// misspelled domains are only checked when registering (strict).
export function checkEmail(value, { strict = false } = {}) {
  const email = String(value ?? "").trim();
  const invalid = { error: "Masukkan alamat email yang valid, contoh nama@gmail.com." };
  if (!email || email.length > 254 || /\s/.test(email)) return invalid;
  const at = email.lastIndexOf("@");
  const local = email.slice(0, at);
  const domain = email.slice(at + 1).toLowerCase();
  if (at < 1 || local.length > 64 || !localPart.test(local)) return invalid;
  const labels = domain.split(".");
  if (labels.length < 2 || !labels.every((part) => label.test(part)) || !/^[a-z]{2,}$/.test(labels.at(-1))) return invalid;
  if (!strict) return {};
  if (disposable.has(domain) || labels.length > 2 && disposable.has(labels.slice(-2).join("."))) {
    return { error: "Email sekali pakai tidak dapat digunakan. Gunakan email pribadi atau kantor Anda." };
  }
  const fixed = suggestDomain(domain);
  return fixed ? { suggestion: `${local}@${fixed}` } : {};
}
