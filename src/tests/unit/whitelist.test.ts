import { expect, test } from "bun:test";
import { ConflictError } from "@/errors/ConflictError";
import { NotFoundError } from "@/errors/NotFoundError";
import { ServiceUnavailableError } from "@/errors/ServiceUnavailableError";
import { createRateLimiter, TooManyRequestsError } from "@/middleware/whitelistRateLimit";
import {
    createSentinelClient,
    toStaffCase,
    toUserCase,
    type SentinelClient,
} from "@/services/sentinelClient";
import {
    getCaseForViewer,
    hasWhitelistRequirement,
    startAppeal,
    submitAppeal,
} from "@/services/whitelistService";
import type { DiscordId } from "@/shared/types/Common";
import type { SteamId64 } from "@/shared/types/SteamUser";
import type { WhitelistCaseId } from "@/shared/types/Whitelist";
import { WHITELIST_SUBMIT_PAYLOAD } from "@/shared/types/Whitelist";

const ME = "111" as DiscordId;
const OTHER = "222" as DiscordId;
const CASE = "abc" as WhitelistCaseId;

const rawCase = (discordId: string): Record<string, unknown> => ({
    id: "abc",
    status: "pending",
    discordId,
    discordName: "n",
    steamId: "765",
    steamName: "s",
    reason: null,
    decidedById: null,
    decidedByName: null,
    decidedAt: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    events: [],
    flagScore: 9,
    flagReasons: ["secret"],
});

function clientWith(handler: (url: string, init: RequestInit) => Response | Promise<Response>): {
    client: SentinelClient;
    calls: { url: string; init: RequestInit }[];
} {
    const calls: { url: string; init: RequestInit }[] = [];

    const client = createSentinelClient({
        baseUrl: "http://sentinel.invalid/api/",
        token: "tok",
        fetch: (async (url: string, init: RequestInit) => {
            calls.push({ url, init });
            return await handler(url, init);
        }) as unknown as typeof fetch,
    });

    return { client, calls };
}

test("sentinel client sends auth headers and strips flag data from the user view", async () => {
    const { client, calls } = clientWith(() => Response.json(rawCase("111")));

    const result = await client.getUserCase(CASE);

    expect(calls[0]!.url).toBe("http://sentinel.invalid/api/whitelist/abc?view=user");
    expect(calls[0]!.init.headers).toMatchObject({
        Authorization: "tok",
        "Server-Key": "pantheon-api",
    });
    expect("flagScore" in result).toBe(false);
    expect(JSON.stringify(result)).not.toContain("secret");
});

test("an unconfigured client responds with 503 without calling out", async () => {
    let called = false;
    const client = createSentinelClient({
        baseUrl: "",
        token: "",
        fetch: (() => {
            called = true;
            return Promise.resolve(Response.json({}));
        }) as unknown as typeof fetch,
    });

    await expect(client.getUserCase(CASE)).rejects.toThrow(ServiceUnavailableError);
    expect(called).toBe(false);
});

test("status checks all distinct linked accounts and validates Sentinel responses", async () => {
    const { client, calls } = clientWith((url) =>
        Response.json({ requiresWhitelist: url.endsWith("76561198000000002") }),
    );
    const first = "76561198000000001" as SteamId64;
    const second = "76561198000000002" as SteamId64;
    expect(
        await hasWhitelistRequirement(client, [{ id: first }, { id: second }, { id: first }]),
    ).toBe(true);
    expect(calls.map((call) => call.url)).toEqual([
        `http://sentinel.invalid/api/whitelist/status?steamId=${first}`,
        `http://sentinel.invalid/api/whitelist/status?steamId=${second}`,
    ]);
    expect(await hasWhitelistRequirement(client, [])).toBe(false);
    const invalid = clientWith(() => Response.json({ requiresWhitelist: "true" })).client;
    await expect(hasWhitelistRequirement(invalid, [{ id: first }])).rejects.toThrow(
        ServiceUnavailableError,
    );
});

test("sentinel errors map to site errors", async () => {
    const status = (code: number): SentinelClient =>
        clientWith(() => Response.json({}, { status: code })).client;

    await expect(status(409).reopen(CASE, { moderatorId: ME, moderatorName: "m" })).rejects.toThrow(
        ConflictError,
    );
    await expect(status(404).getUserCase(CASE)).rejects.toThrow(NotFoundError);
    await expect(status(500).getUserCase(CASE)).rejects.toThrow(ServiceUnavailableError);
    await expect(status(401).getUserCase(CASE)).rejects.toThrow(ServiceUnavailableError);

    const down = clientWith(() => {
        throw new Error("ECONNREFUSED");
    }).client;

    await expect(down.getUserCase(CASE)).rejects.toThrow(ServiceUnavailableError);
});

test("start only accepts the user's own Steam connections and uses trusted names", async () => {
    const { client, calls } = clientWith(() => Response.json({ outcome: "appeal", caseId: "abc" }));

    const connections = [{ id: "765" as SteamId64, username: "RealSteamName" }];

    await expect(
        startAppeal(client, { id: ME, username: "me" }, "999" as SteamId64, connections),
    ).rejects.toThrow(NotFoundError);

    await startAppeal(client, { id: ME, username: "me" }, "765" as SteamId64, connections);

    expect(JSON.parse(calls[0]!.init.body as string)).toEqual({
        discordId: ME,
        discordName: "me",
        steamId: "765",
        steamName: "RealSteamName",
    });
});

test("submit and view hide cases owned by other people", async () => {
    const { client, calls } = clientWith(() => Response.json(rawCase(OTHER)));

    await expect(submitAppeal(client, CASE, ME, "x".repeat(60))).rejects.toThrow(NotFoundError);
    await expect(getCaseForViewer(client, CASE, ME, false)).rejects.toThrow(NotFoundError);
    expect(calls.every((x) => !x.url.includes("/submit"))).toBe(true);

    const staff = await getCaseForViewer(client, CASE, ME, true);
    expect((staff as { flagScore?: number }).flagScore).toBe(9);
});

test("staff who own the case still get the user view of it", async () => {
    const { client } = clientWith(() => Response.json(rawCase(ME)));

    const view = await getCaseForViewer(client, CASE, ME, true);

    expect("flagReasons" in view).toBe(false);
});

test("appeal reason must be 50-1500 characters", () => {
    const validate =
        (reason: string): (() => void) =>
        () => {
            WHITELIST_SUBMIT_PAYLOAD.validate({ reason });
        };

    expect(validate("x".repeat(49))).toThrow();
    expect(validate("x".repeat(50))).not.toThrow();
    expect(validate("x".repeat(1501))).toThrow();
});

test("rate limiter blocks after the limit and resets after the window", () => {
    let time = 0;
    const limiter = createRateLimiter(2, 1000, () => time);

    limiter.consume("a");
    limiter.consume("a");
    expect(() => limiter.consume("a")).toThrow(TooManyRequestsError);
    limiter.consume("b");

    time = 1001;
    limiter.consume("a");
});

test("case mappers unwrap Sentinel's { case } envelope", () => {
    const inner = {
        id: "abc",
        status: "pending",
        discordId: "1",
        discordName: "User",
        steamId: "76561198000000000",
        steamName: "Steam",
        flagScore: 7,
        flagReasons: ["x"],
        events: [],
        createdAt: "2026-01-01T00:00:00.000Z",
    };

    expect(toUserCase({ case: inner }).id).toBe(CASE);
    expect(toUserCase({ case: inner })).not.toHaveProperty("flagScore");
    expect(toStaffCase({ case: inner }).flagScore).toBe(7);
    expect(toStaffCase(inner).id).toBe(CASE);
});
