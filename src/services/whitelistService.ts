import { NotFoundError } from "@/errors/NotFoundError";
import type { DiscordId } from "@/shared/types/Common";
import type { SteamUser } from "@/shared/types/SteamUser";
import type { SteamId64 } from "@/shared/types/SteamUser";
import type {
    WhitelistCase,
    WhitelistCaseId,
    WhitelistCaseStaff,
    WhitelistStartResponse,
} from "@/shared/types/Whitelist";
import { GeneralPermissions } from "@/shared/types/Permissions/GeneralPermissions";
import type { SentinelClient } from "./sentinelClient";

/** Same management-level permission the other admin endpoints (public events) use. */
export const WHITELIST_ADMIN_PERMISSIONS = GeneralPermissions.EditEconomyRewards;

function notFound(): NotFoundError {
    return new NotFoundError({
        title: "Whitelist Case Not Found",
        description: "This whitelist case does not exist.",
    });
}

/** Check only Steam accounts obtained from the authenticated user's Discord connections. */
export async function hasWhitelistRequirement(
    client: SentinelClient,
    connections: Pick<SteamUser, "id">[],
): Promise<boolean> {
    const ids = [...new Set(connections.map((connection) => connection.id))];
    const statuses = await Promise.all(ids.map((id) => client.requiresWhitelist(id)));

    return statuses.some(Boolean);
}

/**
 * Starts an appeal for one of the user's own Discord-linked Steam accounts.
 *
 * Names always come from trusted sources (the users table and the Discord connection), never from
 * the request.
 */
export async function startAppeal(
    client: SentinelClient,
    discord: { id: DiscordId; username: string },
    steamId: SteamId64,
    connections: Pick<SteamUser, "id" | "username">[],
): Promise<WhitelistStartResponse> {
    const connection = connections.find((x) => x.id === steamId);

    if (connection === undefined) {
        // same response as an unknown case, we do not reveal anything about other accounts
        throw new NotFoundError({
            title: "Steam Account Not Linked",
            description:
                "This Steam account is not linked to your Discord account. Link it in Discord's connection settings and sign in again.",
        });
    }

    return await client.start({
        discordId: discord.id,
        discordName: discord.username,
        steamId: connection.id,
        steamName: connection.username,
    });
}

/** Fetches a case's user view, treating cases owned by other people as nonexistent. */
export async function getOwnedCase(
    client: SentinelClient,
    id: WhitelistCaseId,
    discordId: DiscordId,
): Promise<WhitelistCase> {
    const found = await client.getUserCase(id);

    if (found.discordId !== discordId) {
        throw notFound();
    }

    return found;
}

export async function submitAppeal(
    client: SentinelClient,
    id: WhitelistCaseId,
    discordId: DiscordId,
    reason: string,
): Promise<WhitelistCase> {
    await getOwnedCase(client, id, discordId);

    return await client.submit(id, discordId, reason);
}

/** The owner always gets the user view; staff get the staff view of everyone else's cases. */
export async function getCaseForViewer(
    client: SentinelClient,
    id: WhitelistCaseId,
    viewerId: DiscordId,
    isStaff: boolean,
): Promise<WhitelistCase | WhitelistCaseStaff> {
    if (!isStaff) {
        return await getOwnedCase(client, id, viewerId);
    }

    const staffCase = await client.getStaffCase(id);

    if (staffCase.discordId === viewerId) {
        const { flagScore: _score, flagReasons: _reasons, ...userView } = staffCase;

        return userView;
    }

    return staffCase;
}
