import { pg } from "@/global/pg";
import type { UserModel } from "@/models/UserModel";
import type { DiscordId } from "@/shared/types/Common";
import type { ServerTimer } from "@/utils/serverTimer";

/** Reads the stored Discord username of a signed-in user. */
export async function getDiscordUsername(userId: DiscordId, timer: ServerTimer): Promise<string> {
    using _ = timer.create("getDiscordUsername");

    const [user] = await pg<Pick<UserModel, "username">[]>`
        SELECT username FROM users WHERE id = ${userId}
    `;

    return user?.username ?? "Unknown";
}
