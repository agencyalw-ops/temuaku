"use client";

// Text inputs for manifest fields, shared by the invitation editor (after purchase) and "Coba edit" (before purchase),
// so both forms accept exactly the same values (User Backend PRD §08).

export const prettify = (key) => key.replace(/[_-]+/g, " ").replace(/^\w/, (letter) => letter.toUpperCase());
export const labelOf = (field) => (field.label && field.label !== field.key ? field.label : prettify(field.key));
export const mediaFieldTypes = ["image", "images", "audio"];

const jakartaOffset = 7 * 3600 * 1000;
export function toLocalInput(value) {
  const time = Date.parse(value ?? "");
  return Number.isFinite(time) ? new Date(time + jakartaOffset).toISOString().slice(0, 16) : "";
}

export function locationParts(value) {
  if (!value) return { venue: "", address: "" };
  if (typeof value === "string") return { venue: value, address: "" };
  return { venue: value.venue ?? value.label ?? "", address: value.address ?? "" };
}

export function FieldInput({ field, value, onChange, error }) {
  const key = field.key;
  const common = { "aria-invalid": Boolean(error), "aria-describedby": error ? `${key}-error` : undefined };
  const label = <>{labelOf(field)}{field.required && " *"}</>;
  const message = error && <span id={`${key}-error`} className="field-error">{error}</span>;
  if (field.type === "location") {
    const parts = locationParts(value);
    const update = (patch) => {
      const next = { ...parts, ...patch };
      onChange(next.venue.trim() ? { venue: next.venue, ...(next.address.trim() && { address: next.address }) } : "");
    };
    return (
      <fieldset className="editor-fields">
        <legend className="editor-field">{label}</legend>
        <label className="editor-field">Nama tempat<input value={parts.venue} maxLength={150} onChange={(event) => update({ venue: event.target.value })} {...common} /></label>
        <label className="editor-field">Alamat<input value={parts.address} maxLength={300} onChange={(event) => update({ address: event.target.value })} /></label>
        {message}
      </fieldset>
    );
  }
  if (field.type === "boolean") {
    return (
      <label className="editor-field editor-field--check">
        <input type="checkbox" checked={value === true} onChange={(event) => onChange(event.target.checked)} {...common} />{label}{message}
      </label>
    );
  }
  if (field.type === "textarea") {
    return <label className="editor-field">{label}<textarea rows={5} maxLength={field.maxLength ?? 2000} value={value ?? ""} onChange={(event) => onChange(event.target.value)} {...common} />{message}</label>;
  }
  if (field.type === "datetime") {
    return (
      <label className="editor-field">{label}
        <input type="datetime-local" value={toLocalInput(value)} onChange={(event) => onChange(event.target.value ? `${event.target.value}:00+07:00` : "")} {...common} />
        <small className="field-hint">Waktu Indonesia Barat (WIB)</small>{message}
      </label>
    );
  }
  return (
    <label className="editor-field">{label}
      <input type={field.type === "date" ? "date" : "text"} value={typeof value === "string" ? value : ""} maxLength={field.type === "text" ? field.maxLength ?? 2000 : undefined}
        onChange={(event) => onChange(event.target.value)} {...common} />{message}
    </label>
  );
}
