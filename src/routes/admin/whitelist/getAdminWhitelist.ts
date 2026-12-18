import { sentinel } from "@/services/sentinel";
import { GeneralPermissions } from "@/shared/types/Permissions/GeneralPermissions";
import {
    WHITELIST_ADMIN_LIST_QUERY,
    WHITELIST_CASE_STAFF,
    type WhitelistAdminListQuery,
    type WhitelistCaseStaff,
} from "@/shared/types/Whitelist";
import { AuthScope } from "@/types/Express/AuthScope";
import type { Endpoint } from "@/types/Express/Endpoint";
import { EndpointFlags } from "@/types/Express/EndpointFlags";
import { makeArray } from "@/utils/specUtils";

export const getAdminWhitelist: Endpoint<void, WhitelistCaseStaff[], void, WhitelistAdminListQuery> =
    {
        method: "get",
        path: "/admin/whitelist",
        auth: AuthScope.Permission,
        description:
            "Lists whitelist cases for review. `denied` includes both denied and auto-denied cases.",
        returns: "Whitelist cases in the staff view.",
        source: import.meta.path,
        tag: "whitelist",
        flags: EndpointFlags.May503,
        requestBody: null,
        responseBody: makeArray(WHITELIST_CASE_STAFF),
        pathParams: null,
        queryParams: WHITELIST_ADMIN_LIST_QUERY,
        permissions: { generalPermissions: GeneralPermissions.ManageWhitelist },
        async handleRequest({ req }) {
            return await sentinel.list(req.query.status ?? "pending");
        },
    };