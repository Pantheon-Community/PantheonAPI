import { NotFoundError } from "@/errors/NotFoundError";
import { validateStringFormatted } from "@/shared/spec/validators/string";
import type { SpecObject } from "@/shared/types/Util";
import { AuthScope } from "@/types/Express/AuthScope";
import type { Endpoint } from "@/types/Express/Endpoint";
import { EndpointFlags } from "@/types/Express/EndpointFlags";
import { makeParams } from "@/utils/specUtils";
import { buildSteamLaunchUrl, getSteamJoinTarget } from "@/utils/steamJoinTargets";

const STEAM_SERVER_ID = {
    schema: {
        type: "string",
        description: "A configured Pantheon SCP:SL server ID.",
        example: "101990",
        minLength: 6,
        maxLength: 6,
        pattern: "^[0-9]{6}$",
    },
    validate(input: unknown): void {
        validateStringFormatted(input, 6, 6, /^\d{6}$/);
    },
} satisfies SpecObject;

export const getSteamJoin: Endpoint<void, string, { serverId: string }> = {
    method: "get",
    path: "/join/:serverId",
    auth: AuthScope.None,
    description: "Redirects to Steam to launch SCP:SL and connect to a configured Pantheon server.",
    returns: "Redirects to the Steam client with the selected SCP:SL server connection argument.",
    source: import.meta.path,
    flags: EndpointFlags.Redirect | EndpointFlags.May404,
    requestBody: null,
    responseBody: null,
    pathParams: makeParams({ serverId: STEAM_SERVER_ID }),
    queryParams: null,
    handleRequest({ req }) {
        const target = getSteamJoinTarget(req.params.serverId);
        if (!target) {
            throw new NotFoundError({
                title: "Steam Join Server Not Found",
                description: "No Pantheon SCP:SL server is configured for this server ID.",
            });
        }

        return buildSteamLaunchUrl(target);
    },
};
