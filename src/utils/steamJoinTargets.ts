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

export function buildSteamJoinPage(target: SteamJoinTarget): string {
    const address = `${target.address}:${target.port}`;
    const launchUrl = buildSteamLaunchUrl(target);

    return `<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#101827">
    <title>Join Pantheon via Steam</title>
    <style>
        :root {
            color-scheme: dark;
            font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
            background: #101827;
            color: #e8eef8;
        }

        * { box-sizing: border-box; }

        body {
            min-height: 100vh;
            margin: 0;
            display: grid;
            place-items: center;
            padding: 24px;
            background: radial-gradient(ellipse at 50% 45%, #1a2b43 0%, #101827 68%);
        }

        main {
            width: min(100%, 520px);
            padding: 30px;
            border: 1px solid #34445b;
            border-radius: 12px;
            background: #1e293b;
            box-shadow: 0 24px 70px rgb(0 0 0 / 28%);
        }

        .eyebrow {
            margin: 0 0 10px;
            color: #38bdf8;
            font-size: 12px;
            font-weight: 700;
            letter-spacing: .12em;
            text-transform: uppercase;
        }

        h1 { margin: 0 0 12px; font-size: 24px; }
        p { color: #c4cfdf; line-height: 1.6; }

        code {
            padding: 3px 7px;
            border-radius: 5px;
            background: #111827;
            color: #7dd3fc;
            white-space: nowrap;
        }

        .launch {
            display: inline-block;
            margin: 8px 0;
            padding: 12px 18px;
            border-radius: 7px;
            background: #22b8e6;
            color: #071521;
            font-weight: 700;
            text-decoration: none;
        }

        .launch:hover { background: #67d5f5; }
        .hint { margin: 14px 0 0; font-size: 14px; }

        @media (max-width: 480px) {
            main { padding: 23px; }
            h1 { font-size: 21px; }
        }
    </style>
</head>
<body>
    <main>
        <p class="eyebrow">Pantheon Community</p>
        <h1>Join via Steam</h1>
        <p>Opening SCP: Secret Laboratory and connecting to <code>${address}</code>.</p>
        <p>If Steam does not open automatically, use the button below.</p>
        <a class="launch" href="${launchUrl}">Open Steam</a>
        <p class="hint">If the game is already open or stops at the main menu, paste <code>${address}</code> into <strong>Servers → Direct Connect</strong>.</p>
    </main>
    <script>
        window.addEventListener("load", () => {
            window.location.href = ${JSON.stringify(launchUrl)};
        });
    </script>
</body>
</html>`;
}
