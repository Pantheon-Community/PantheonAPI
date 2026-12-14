import { describe, expect, test } from "bun:test";
import {
    buildSteamJoinPage,
    buildSteamLaunchUrl,
    getSteamJoinTarget,
} from "@/utils/steamJoinTargets";

describe("Steam join targets", () => {
    test("maps each public server ID to its configured connection address", () => {
        expect(getSteamJoinTarget("101990")).toEqual({
            address: "103.193.80.51",
            port: 7777,
        });
        expect(getSteamJoinTarget("102018")).toEqual({
            address: "103.193.80.51",
            port: 7778,
        });
        expect(getSteamJoinTarget("109405")).toEqual({
            address: "103.193.80.51",
            port: 7783,
        });
        expect(getSteamJoinTarget("109403")).toEqual({
            address: "103.193.80.51",
            port: 7784,
        });
        expect(getSteamJoinTarget("109404")).toEqual({
            address: "103.193.80.51",
            port: 7785,
        });
    });

    test("does not resolve unconfigured server IDs", () => {
        expect(getSteamJoinTarget("999999")).toBeNull();
    });

    test("builds the SCP:SL Steam launch URI", () => {
        expect(buildSteamLaunchUrl({ address: "103.193.80.51", port: 7777 })).toBe(
            "steam://run/700330//+connect%20103.193.80.51:7777",
        );
    });

    test("builds a self-contained Steam handoff page for the selected server", () => {
        const page = buildSteamJoinPage({ address: "103.193.80.51", port: 7783 });

        expect(page).toContain("<!doctype html>");
        expect(page).toContain("<title>Join Pantheon via Steam</title>");
        expect(page).toContain("<code>103.193.80.51:7783</code>");
        expect(page).toContain('href="steam://run/700330//+connect%20103.193.80.51:7783"');
        expect(page).toContain(
            'window.location.href = "steam://run/700330//+connect%20103.193.80.51:7783"',
        );
        expect(page).toContain(">Open Steam</a>");
        expect(page).toContain("Servers → Direct Connect");
    });
});
