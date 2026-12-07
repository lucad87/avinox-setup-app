import type { Express } from 'express';

/**
 * Optional server overlay. The public base has no optional routes; the hosted
 * build replaces this stub with the private cloud overlay.
 */
export function registerOptionalRoutes(_app: Express): void {
    // No optional routes in the public base.
}
