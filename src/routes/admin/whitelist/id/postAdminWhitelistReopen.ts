import { getDiscordUsername } from "@/services/getDiscordUsername";
import { sentinel } from "@/services/sentinel";
import { GeneralPermissions } from "@/shared/types/Permissions/GeneralPermissions";
import {
    WHITELIST_CASE_ID,
    WHITELIST_CASE_STAFF,
    type WhitelistCaseId,
    type WhitelistCaseStaff,
} from "@/shared/types/Whitelist";
import { AuthScope } from "@/types/Express/AuthScope";
import type { Endpoint } from "@/types/Express/Endpoint";
import { EndpointFlags } from "@/types/Express/EndpointFlags";
import { makeParams } from "@/utils/specUtils";

export const postAdminWhitelistReopen: Endpoint<void, WhitelistCaseStaff, { id: WhitelistCaseId }> =
    {
        method: "post",
        path: "/admin/whitelist/:id/reopen",
        auth: AuthScope.Permission,
        description: "Reopens a decided whitelist case so it can be reviewed again.",
        returns: "The reopened whitelist case.",
        source: import.meta.path,
        tag: "whitelist",
        flags: EndpointFlags.May404 | EndpointFlags.May409 | EndpointFlags.May503,
        requestBody: null,
        responseBody: WHITELIST_CASE_STAFF,
        pathParams: makeParams({ id: WHITELIST_CASE_ID }),
        queryParams: null,
        permissions: { generalPermissions: GeneralPermissions.ManageWhitelist },
        async handleRequest({ req, timer, session }) {
            const moderatorName = await getDiscordUsername(session.userId, timer);

            return await sentinel.reopen(req.params.id, {
                moderatorId: session.userId,
                moderatorName,
            });
        },
    };