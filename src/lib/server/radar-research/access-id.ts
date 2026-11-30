/** Shared, dependency-free helpers for Google-login research tokens (dev = "g.<access id>"). */
export const ACCESS_DEV_PREFIX = "g.";
export const accessIdFromDev = (dev: string | undefined) => (dev && dev.startsWith(ACCESS_DEV_PREFIX) ? dev.slice(ACCESS_DEV_PREFIX.length) || null : null);
