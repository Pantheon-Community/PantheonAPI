import { pg } from "@/global/pg";
import type { RoleModel } from "@/models/RoleModel";
import type { DiscordId } from "@/shared/types/Common";
import { GeneralPermissions } from "@/shared/types/Permissions/GeneralPermissions";
import { UserPermissions } from "@/shared/types/Permissions/UserPermissions";
import type { RoleLevel } from "@/shared/types/Role";
import type { FlattenedPermissions } from "@/shared/utils/permissions";
import type { ServerTimer } from "@/utils/serverTimer";

/** Combines the permissions of every role the given user has. */
export async function getUserPermissions(
    userId: DiscordId,
    timer: ServerTimer,
): Promise<FlattenedPermissions> {
    using _ = timer.create("getPermissions");

    const roles = await pg<Pick<RoleModel, "level" | "p_general" | "p_user">[]>`
            SELECT roles.level, roles.p_general, roles.p_user
            FROM roles
            JOIN user_roles
            ON roles.id = user_roles.role_id
            WHERE user_roles.user_id = ${userId}
        `;

    let highestLevel: number = Number.MIN_SAFE_INTEGER;

    let generalPermissions = GeneralPermissions.None;
    let userPermissions = UserPermissions.None;

    for (const { level, p_general, p_user } of roles) {
        highestLevel = Math.max(level, highestLevel);

        generalPermissions |= p_general;
        userPermissions |= p_user;
    }

    return {
        highestRoleLevel: highestLevel as RoleLevel,
        generalPermissions,
        userPermissions,
    };
}
