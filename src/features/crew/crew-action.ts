/** What the shared crew dialogs need to know about a save. Actions refresh the page themselves. */
export type CrewActionResult = { ok: true } | { ok: false; status: number; message?: string };
