// Public configuration of the customer app (User Backend PRD §17/§20). Only public values belong here: the API origin
// and the Supabase publishable key are safe in the browser. Server secrets never reach this app.
export const apiUrl = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

export const apiConfigured = Boolean(apiUrl);
export const authConfigured = Boolean(supabaseUrl && supabaseKey);
