import { ForbiddenError } from "@/errors/ForbiddenError";
import { getUserPermissions } from "@/services/getUserPermissions";
import type { UserToken } from "@/shared/types/Common";
import { hasPermission } from "@/shared/utils/permissions";
import type { PermissionAuthEndpoint } from "@/types/Express/Endpoint";
import { getFingerprint } from "@/utils/getFingerprint";
import type { ServerTimer } from "@/utils/serverTimer";
import type { Request, Response } from "express";
import { getCurrentSession } from "../getCurrentSession";
import { getTokenRequired } from "../getToken";
import { handleEndpointError } from "./handleEndpointError";
import { registerBaseEndpoint } from "./registerBaseEndpoint";

export function registerPermissionAuthEndpoint(endpoint: PermissionAuthEndpoint): void {
    registerBaseEndpoint(endpoint, handler.bind(endpoint));
}

async function handler(
    this: PermissionAuthEndpoint,
    req: Request,
    res: Response,
    timer: ServerTimer,
): Promise<unknown> {
    const token = getTokenRequired<UserToken>(req);

    const fingerprint = getFingerprint(req);

    const session = await getCurrentSession(token, fingerprint, timer);

    const perms = await getUserPermissions(session.userId, timer);

    if (!hasPermission(perms, this.permissions)) {
        throw new ForbiddenError({
            title: "Missing Permissions",
            description: "You do not have the required permissions to do this action.",
            requiredPermissions: this.permissions,
        });
    }

    try {
        return await this.handleRequest({ req, res, timer, fingerprint, session, perms });
    } catch (error) {
        throw await handleEndpointError(req, error, session.userId);
    }
}
