import { sentinel } from "@/services/sentinel";
import { getUserPermissions } from "@/services/getUserPermissions";
import { getCaseForViewer } from "@/services/whitelistService";
import { GeneralPermissions } from "@/shared/types/Permissions/GeneralPermissions";
import {
    WHITELIST_CASE,
    WHITELIST_CASE_ID,
    WHITELIST_CASE_STAFF,
    type WhitelistCase,
    type WhitelistCaseId,
    type WhitelistCaseStaff,
} from "@/shared/types/Whitelist";
import { hasPermission } from "@/shared/utils/permissions";
import { AuthScope } from "@/types/Express/AuthScope";
import type { Endpoint } from "@/types/Express/Endpoint";
import { EndpointFlags } from "@/types/Express/EndpointFlags";
import { makeParams } from "@/utils/specUtils";

export const getWhitelistCase: Endpoint<
    void,
    WhitelistCase | WhitelistCaseStaff,
    { id: WhitelistCaseId }
> = {
    method: "get",
    path: "/whitelist/:id",
    auth: AuthScope.Session,
    description:
        "Gets a whitelist case. Applicants see their own cases (without any flag information), users with the Manage Whitelist permission see the staff view of any case.",
    returns: "The whitelist case. Staff view includes `flagScore` and `flagReasons`.",
    source: import.meta.path,
    flags: EndpointFlags.May404 | EndpointFlags.May503,
    requestBody: null,
    responseBody: {
        schema: { oneOf: [WHITELIST_CASE.schema, WHITELIST_CASE_STAFF.schema] },
        validate: () => {},
    },
    pathParams: makeParams({ id: WHITELIST_CASE_ID }),
    queryParams: null,
    async handleRequest({ req, timer, session }) {
        const perms = await getUserPermissions(session.userId, timer);

        const isStaff = hasPermission(perms, {
            generalPermissions: GeneralPermissions.ManageWhitelist,
        });

        return await getCaseForViewer(sentinel, req.params.id, session.userId, isStaff);
    },
};