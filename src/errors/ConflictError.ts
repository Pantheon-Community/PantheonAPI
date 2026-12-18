import type { OAS } from "@/shared/global/OAS";
import { SITE_ERROR_OBJECT } from "@/shared/types/SiteErrorObject";
import { SiteError } from "./SiteError";

/**
 * Error thrown when a request conflicts with the current state of a resource.
 *
 * {@link https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/409 MDN Reference}
 */
export class ConflictError extends SiteError {
    protected override statusCode = 409; // conflict
}

export const CONFLICT_ERROR = {
    description:
        "The request conflicts with the current state of the resource, for example a case that was already decided.\n\n[MDN Reference](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/409)",
    content: { "application/json": { schema: SITE_ERROR_OBJECT } },
} as const satisfies OAS.Response;
