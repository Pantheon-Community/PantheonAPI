import { getDiscordUsername } from "@/services/getDiscordUsername";
import { sentinel } from "@/services/sentinel";
import { GeneralPermissions } from "@/shared/types/Permissions/GeneralPermissions";
import {
    WHITELIST_CASE_ID,
    WHITELIST_CASE_STAFF,
    WHITELIST_DECIDE_PAYLOAD,
    type WhitelistCaseId,
    type WhitelistCaseStaff,
    type WhitelistDecidePayload,
} from "@/shared/types/Whitelist";
import { AuthScope } from "@/types/Express/AuthScope";
import type { Endpoint } from "@/types/Express/Endpoint";
import { EndpointFlags } from "@/types/Express/EndpointFlags";
import { makeParams } from "@/utils/specUtils";

export const postAdminWhitelistDecide: Endpoint<
    WhitelistDecidePayload,
    WhitelistCaseStaff,
    { id: WhitelistCaseId }
> = {
    method: "post",
    path: "/admin/whitelist/:id/decide",
    auth: AuthScope.Permission,
    description:
        "Accepts or denies a pending whitelist case. The moderator is the signed-in user.",
    returns: "The decided whitelist case.",
    source: import.meta.path,
    tag: "whitelist",
    flags: EndpointFlags.May404 | EndpointFlags.May409 | EndpointFlags.May503,
    requestBody: WHITELIST_DECIDE_PAYLOAD,
    responseBody: WHITELIST_CASE_STAFF,
    pathParams: makeParams({ id: WHITELIST_CASE_ID }),
    queryParams: null,
    permissions: { generalPermissions: GeneralPermissions.ManageWhitelist },
    async handleRequest({ req, timer, session }) {
        const moderatorName = await getDiscordUsername(session.userId, timer);

        return await sentinel.decide(req.params.id, req.body.decision, {
            moderatorId: session.userId,
            moderatorName,
        });
    },
};