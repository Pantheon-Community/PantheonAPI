import { whitelistSubmitLimiter } from "@/middleware/whitelistRateLimit";
import { sentinel } from "@/services/sentinel";
import {
    WHITELIST_CASE,
    WHITELIST_CASE_ID,
    WHITELIST_SUBMIT_PAYLOAD,
    type WhitelistCase,
    type WhitelistCaseId,
    type WhitelistSubmitPayload,
} from "@/shared/types/Whitelist";
import { submitAppeal } from "@/services/whitelistService";
import { AuthScope } from "@/types/Express/AuthScope";
import type { Endpoint } from "@/types/Express/Endpoint";
import { EndpointFlags } from "@/types/Express/EndpointFlags";
import { makeParams } from "@/utils/specUtils";

export const postWhitelistSubmit: Endpoint<
    WhitelistSubmitPayload,
    WhitelistCase,
    { id: WhitelistCaseId }
> = {
    method: "post",
    path: "/whitelist/:id/submit",
    auth: AuthScope.Session,
    description: "Submits the written appeal for one of the current user's whitelist cases.",
    returns: "The updated whitelist case.",
    source: import.meta.path,
    flags: EndpointFlags.May404 | EndpointFlags.May409 | EndpointFlags.May503,
    requestBody: WHITELIST_SUBMIT_PAYLOAD,
    responseBody: WHITELIST_CASE,
    pathParams: makeParams({ id: WHITELIST_CASE_ID }),
    queryParams: null,
    async handleRequest({ req, session, fingerprint }) {
        whitelistSubmitLimiter.consume(session.userId);

        if (fingerprint.ip) whitelistSubmitLimiter.consume(`ip:${fingerprint.ip}`);

        return await submitAppeal(sentinel, req.params.id, session.userId, req.body.reason);
    },
};
