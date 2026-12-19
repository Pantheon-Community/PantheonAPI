import { BadRequestError } from "@/errors/BadRequestError";
import { ConflictError } from "@/errors/ConflictError";
import { NotFoundError } from "@/errors/NotFoundError";
import { ServiceUnavailableError } from "@/errors/ServiceUnavailableError";
import type { DiscordId } from "@/shared/types/Common";
import type { SteamId64 } from "@/shared/types/SteamUser";
import type {
    WhitelistCase,
    WhitelistCaseId,
    WhitelistCaseStaff,
    WhitelistStartOutcome,
    WhitelistStartResponse,
} from "@/shared/types/Whitelist";
import { log } from "@/utils/logging";

export interface SentinelClientOptions {
    /** Base URL including the `/api` prefix. */
    baseUrl: string;

    token: string;

    timeoutMs?: number;

    /** Overridable for tests. */
    fetch?: typeof fetch;
}

export interface SentinelStartInput {
    discordId: DiscordId;
    discordName: string;
    steamId: SteamId64;
    steamName: string;
}

export interface SentinelModerator {
    moderatorId: DiscordId;
    moderatorName: string;
}

export type SentinelListStatus = "pending" | "denied" | "accepted";

export interface SentinelClient {
    requiresWhitelist(steamId: SteamId64): Promise<boolean>;
    start(input: SentinelStartInput): Promise<WhitelistStartResponse>;
    submit(id: WhitelistCaseId, discordId: DiscordId, reason: string): Promise<WhitelistCase>;
    getUserCase(id: WhitelistCaseId): Promise<WhitelistCase>;
    getStaffCase(id: WhitelistCaseId): Promise<WhitelistCaseStaff>;
    list(status: SentinelListStatus): Promise<WhitelistCaseStaff[]>;
    decide(
        id: WhitelistCaseId,
        decision: "accept" | "deny",
        moderator: SentinelModerator,
    ): Promise<WhitelistCaseStaff>;
    reopen(id: WhitelistCaseId, moderator: SentinelModerator): Promise<WhitelistCaseStaff>;
}

const DEFAULT_TIMEOUT_MS = 5000;

const START_OUTCOMES: ReadonlySet<string> = new Set<WhitelistStartOutcome>([
    "private",
    "new_account",
    "appeal",
    "existing",
    "already_whitelisted",
    "not_flagged",
    "blocked",
]);

const caseUrl = (id: WhitelistCaseId, suffix = ""): string =>
    `/whitelist/${encodeURIComponent(id)}${suffix}`;

function str(value: unknown): string {
    return typeof value === "string" ? value : "";
}

function nullableStr(value: unknown): string | null {
    return typeof value === "string" ? value : null;
}

function mapEvents(value: unknown): WhitelistCase["events"] {
    if (!Array.isArray(value)) return [];

    return value.map((raw: Record<string, unknown>) => ({
        actorId: str(raw["actorId"]) as DiscordId,
        actorName: str(raw["actorName"]),
        action: str(raw["action"]),
        detail: str(raw["detail"]),
        createdAt: str(raw["createdAt"]) as WhitelistCase["createdAt"],
    }));
}

/**
 * Copies only the known user-facing fields, so flag information can never leak to an applicant
 * even if Sentinel were to include it.
 */
/** Sentinel's single-case endpoints wrap the case as `{ case: {...} }`; list items are bare. */
function unwrapCase(raw: Record<string, unknown>): Record<string, unknown> {
    const inner = raw["case"];

    return typeof inner === "object" && inner !== null && !Array.isArray(inner)
        ? (inner as Record<string, unknown>)
        : raw;
}

export function toUserCase(input: Record<string, unknown>): WhitelistCase {
    const raw = unwrapCase(input);

    return {
        id: str(raw["id"]) as WhitelistCaseId,
        status: str(raw["status"]) as WhitelistCase["status"],
        discordId: str(raw["discordId"]) as DiscordId,
        discordName: str(raw["discordName"]),
        steamId: str(raw["steamId"]) as SteamId64,
        steamName: str(raw["steamName"]),
        reason: nullableStr(raw["reason"]),
        decidedById: nullableStr(raw["decidedById"]) as DiscordId | null,
        decidedByName: nullableStr(raw["decidedByName"]),
        decidedAt: nullableStr(raw["decidedAt"]) as WhitelistCase["decidedAt"],
        createdAt: str(raw["createdAt"]) as WhitelistCase["createdAt"],
        events: mapEvents(raw["events"]),
    };
}

export function toStaffCase(input: Record<string, unknown>): WhitelistCaseStaff {
    const raw = unwrapCase(input);
    const flagScore = Number(raw["flagScore"]);

    return {
        ...toUserCase(raw),
        flagScore: Number.isFinite(flagScore) ? flagScore : 0,
        flagReasons: Array.isArray(raw["flagReasons"])
            ? raw["flagReasons"].filter((x): x is string => typeof x === "string")
            : [],
    };
}

function errorDescription(body: unknown): string | undefined {
    if (typeof body !== "object" || body === null) return undefined;

    const { error, message } = body as Record<string, unknown>;

    if (typeof message === "string") return message;
    if (typeof error === "string") return error;

    return undefined;
}

function unavailable(cause?: unknown): ServiceUnavailableError {
    return new ServiceUnavailableError(
        {
            title: "Whitelist Service Unavailable",
            description: "The whitelist service is currently unavailable, please try again later.",
        },
        { cause },
    );
}

/** Translates a non-OK Sentinel response into the matching site error. */
export function mapSentinelError(status: number, body: unknown): Error {
    const detail = errorDescription(body);

    switch (status) {
        case 400:
        case 422:
            return new BadRequestError({
                title: "Invalid Whitelist Request",
                description: detail ?? "The whitelist service rejected this request.",
            });
        case 404:
            return new NotFoundError({
                title: "Whitelist Case Not Found",
                description: "This whitelist case does not exist.",
            });
        case 409:
            return new ConflictError({
                title: "Whitelist Case Conflict",
                description:
                    detail ?? "This whitelist case is not in a state that allows this action.",
            });
        default:
            // includes Sentinel 401/403, which means our own credentials are misconfigured
            log(`Sentinel returned unexpected status ${status}`);

            return unavailable();
    }
}

export function createSentinelClient(options: SentinelClientOptions): SentinelClient {
    const baseUrl = options.baseUrl.replace(/\/+$/, "");
    const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    const configured = baseUrl.length > 0 && options.token.length > 0 && URL.canParse(baseUrl);

    async function request(method: "get" | "post", path: string, body?: unknown): Promise<unknown> {
        if (!configured) {
            throw new ServiceUnavailableError({
                title: "Whitelist Service Unavailable",
                description: "Whitelist service not configured.",
            });
        }

        const doFetch = options.fetch ?? fetch;

        let response: Response;

        try {
            response = await doFetch(`${baseUrl}${path}`, {
                method,
                headers: {
                    Authorization: options.token,
                    "Server-Key": "pantheon-api",
                    ...(body === undefined ? {} : { "Content-Type": "application/json" }),
                },
                body: body === undefined ? undefined : JSON.stringify(body),
                signal: AbortSignal.timeout(timeoutMs),
            });
        } catch (error) {
            log(`Sentinel request failed: ${method} ${path}`);

            throw unavailable(error);
        }

        let parsed: unknown = null;

        try {
            parsed = await response.json();
        } catch {
            // empty or non-JSON body
        }

        if (!response.ok) {
            throw mapSentinelError(response.status, parsed);
        }

        if (typeof parsed !== "object" || parsed === null) {
            throw unavailable();
        }

        return parsed;
    }

    return {
        async requiresWhitelist(steamId) {
            const raw = await request(
                "get",
                `/whitelist/status?steamId=${encodeURIComponent(steamId)}`,
            );

            if (
                typeof raw !== "object" ||
                raw === null ||
                !("requiresWhitelist" in raw) ||
                typeof raw.requiresWhitelist !== "boolean"
            ) {
                throw unavailable();
            }

            return raw.requiresWhitelist;
        },

        async start(input) {
            const raw = (await request("post", "/whitelist/start", input)) as Record<
                string,
                unknown
            >;

            const outcome = raw["outcome"] as WhitelistStartOutcome;

            if (!START_OUTCOMES.has(outcome)) {
                throw unavailable();
            }

            const output: WhitelistStartResponse = { outcome };

            if (typeof raw["caseId"] === "string") output.caseId = raw["caseId"] as WhitelistCaseId;
            if (typeof raw["status"] === "string") {
                output.status = raw["status"] as WhitelistCase["status"];
            }

            return output;
        },

        async submit(id, discordId, reason) {
            const raw = await request("post", caseUrl(id, "/submit"), { discordId, reason });

            return toUserCase(raw as Record<string, unknown>);
        },

        async getUserCase(id) {
            const raw = await request("get", `${caseUrl(id)}?view=user`);

            return toUserCase(raw as Record<string, unknown>);
        },

        async getStaffCase(id) {
            const raw = await request("get", `${caseUrl(id)}?view=staff`);

            return toStaffCase(raw as Record<string, unknown>);
        },

        async list(status) {
            const raw = await request("get", `/whitelist?status=${status}`);

            const items = Array.isArray(raw)
                ? raw
                : ((raw as Record<string, unknown>)["cases"] ?? []);

            if (!Array.isArray(items)) throw unavailable();

            return items.map((x) => toStaffCase(x as Record<string, unknown>));
        },

        async decide(id, decision, moderator) {
            const raw = await request("post", caseUrl(id, "/decide"), { decision, ...moderator });

            return toStaffCase(raw as Record<string, unknown>);
        },

        async reopen(id, moderator) {
            const raw = await request("post", caseUrl(id, "/reopen"), moderator);

            return toStaffCase(raw as Record<string, unknown>);
        },
    };
}
