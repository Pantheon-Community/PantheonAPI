import { whitelistStatusLimiter } from "@/middleware/whitelistRateLimit";
import { fetchMeSteamConnections } from "@/other/discord/main/fetchMeSteamConnections";
import { sentinel } from "@/services/sentinel";
import { hasWhitelistRequirement } from "@/services/whitelistService";
import { validateObject } from "@/shared/spec/validators/object";
import type { SpecObjectFor } from "@/shared/types/Util";
import { AuthScope } from "@/types/Express/AuthScope";
import type { Endpoint } from "@/types/Express/Endpoint";
import { EndpointFlags } from "@/types/Express/EndpointFlags";

interface WhitelistStatus {
    requiresWhitelist: boolean;
}

const WHITELIST_STATUS = {
    schema: {
        type: "object",
        properties: { requiresWhitelist: { type: "boolean" } },
        required: ["requiresWhitelist"],
        additionalProperties: false,
    },
    validate(input: unknown) {
        validateObject(input, this);
    },
    subValidators: {
        requiresWhitelist(input: unknown) {
            if (typeof input !== "boolean") throw new Error("Expected boolean");
        },
    },
} as const satisfies SpecObjectFor<WhitelistStatus>;

export const getWhitelistStatus: Endpoint<void, WhitelistStatus> = {
    method: "get",
    path: "/whitelist/status",
    auth: AuthScope.Session,
    description: "Checks the signed-in user's linked Steam accounts for a recorded Sentinel flag.",
    returns: "Whether any linked account requires a Sentinel whitelist.",
    source: import.meta.path,
    flags: EndpointFlags.MakesSecondaryRequests | EndpointFlags.May503,
    requestBody: null,
    responseBody: WHITELIST_STATUS,
    pathParams: null,
    queryParams: null,
    async handleRequest({ session, timer, res }) {
        res.setHeader("Cache-Control", "no-store");
        whitelistStatusLimiter.consume(session.userId);
        const connections = await fetchMeSteamConnections(session.accessToken, timer);

        return { requiresWhitelist: await hasWhitelistRequirement(sentinel, connections) };
    },
};
