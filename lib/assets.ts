/**
 * Resolves files in /public. `NEXT_PUBLIC_ASSET_BASE` lets the app live under a
 * sub-path or a separate host without touching any component.
 */
const BASE = (process.env.NEXT_PUBLIC_ASSET_BASE ?? "/").replace(/\/?$/, "/");
/** True when the page is hosted in a frame that forbids printing, downloads and pop-ups. */
export const EMBEDDED = process.env.NEXT_PUBLIC_EMBEDDED === "1";

export const asset = (path: string) => `${BASE}${path.replace(/^\//, "")}`;
