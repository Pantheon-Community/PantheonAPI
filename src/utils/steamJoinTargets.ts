export interface SteamJoinTarget {
    address: string;
    port: number;
}

const steamJoinTargets: Record<string, SteamJoinTarget> = {
    "101990": { address: "103.193.80.51", port: 7777 },
    "102018": { address: "103.193.80.51", port: 7778 },
    "109405": { address: "103.193.80.51", port: 7783 },
    "109403": { address: "103.193.80.51", port: 7784 },
    "109404": { address: "103.193.80.51", port: 7785 },
};

export function getSteamJoinTarget(serverId: string): SteamJoinTarget | null {
    return Object.hasOwn(steamJoinTargets, serverId) ? (steamJoinTargets[serverId] ?? null) : null;
}

export function buildSteamLaunchUrl(target: SteamJoinTarget): string {
    return `steam://run/700330//+connect%20${target.address}:${target.port}`;
}
