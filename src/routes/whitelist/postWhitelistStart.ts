import { whitelistStartLimiter } from "@/middleware/whitelistRateLimit";
import { getDiscordUsername } from "@/services/getDiscordUsername";
import { sentinel } from "@/services/sentinel";
import { steamConnectionService } from "@/services/steamConnectionService";
import {
    WHITELIST_START_PAYLOAD,
    WHITELIST_START_RESPONSE,
    type WhitelistStartPayload,
    type WhitelistStartResponse,
} from "@/shared/types/Whitelist";
import { startAppeal } from "@/services/whitelistService";
import { AuthScope } from "@/types/Express/AuthScope";
import type { Endpoint } from "@/types/Express/Endpoint";
import { EndpointFlags } from "@/types/Express/EndpointFlags";

export const postWhitelistStart: Endpoint<WhitelistStartPayload, WhitelistStartResponse> = {
    method: "post",
    path: "/whitelist/start",
    auth: AuthScope.Session,
    description:
        "Starts (or resumes) a whitelist appeal for one of the current user's Discord-linked Steam accounts.",
    returns: "The outcome of starting the appeal and, if applicable, the case to continue with.",
    source: import.meta.path,
    flags:
        EndpointFlags.MakesSecondaryRequests |
        EndpointFlags.May404 |
        EndpointFlags.May503,
    requestBody: WHITELIST_START_PAYLOAD,
    responseBody: WHITELIST_START_RESPONSE,
    pathParams: null,
    queryParams: null,
    async handleRequest({ req, timer, session, fingerprint }) {
        whitelistStartLimiter.consume(session.userId);

        if (fingerprint.ip) whitelistStartLimiter.consume(`ip:${fingerprint.ip}`);

        const [username, connections] = await Promise.all([
            getDiscordUsername(session.userId, timer),
            steamConnectionService(session.accessToken, timer),
        ]);

        return await startAppeal(
            sentinel,
            { id: session.userId, username },
            req.body.steamId,
            connections,
        );
    },
};