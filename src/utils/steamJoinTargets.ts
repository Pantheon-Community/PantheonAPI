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
    <meta name="theme-color" content="#050a14">
    <title>Join Pantheon via Steam</title>
    <style>
        :root {
            color-scheme: dark;
            --bg: #050a14;
            --panel: #0d1728;
            --edge: #16233c;
            --fg: #eef4fb;
            --fg-dim: #a6b6cc;
            --accent: #2969ff;
            --accent-bright: #6ab8ff;
            font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
            background: var(--bg);
            color: var(--fg);
        }

        * { box-sizing: border-box; }

        body {
            min-height: 100vh;
            margin: 0;
            display: grid;
            place-items: center;
            padding: 24px 16px;
            background:
                radial-gradient(ellipse at 50% 42%, rgb(41 105 255 / 13%), transparent 48%),
                linear-gradient(180deg, #080e1a 0%, var(--bg) 72%);
        }

        main {
            width: min(100%, 520px);
            padding: 30px;
            border: 1px solid var(--edge);
            border-top: 2px solid var(--accent);
            background: linear-gradient(145deg, #101c30 0%, var(--panel) 62%);
            box-shadow: 0 24px 70px rgb(0 0 0 / 38%), 0 0 45px rgb(41 105 255 / 8%);
            clip-path: polygon(
                18px 0,
                100% 0,
                100% calc(100% - 18px),
                calc(100% - 18px) 100%,
                0 100%,
                0 18px
            );
        }

        .eyebrow {
            margin: 0 0 18px;
            color: var(--fg);
            font-family: "Arial Narrow", "Roboto Condensed", system-ui, sans-serif;
            font-size: 13px;
            font-weight: 700;
            letter-spacing: .16em;
            text-transform: uppercase;
        }

        .eyebrow span { color: var(--accent-bright); }

        h1 {
            margin: 0 0 14px;
            font-family: "Arial Narrow", "Roboto Condensed", system-ui, sans-serif;
            font-size: clamp(27px, 7vw, 36px);
            font-weight: 700;
            letter-spacing: .015em;
            line-height: 1.15;
        }

        h1 span { color: var(--accent); }
        p { color: var(--fg-dim); line-height: 1.65; }

        code {
            padding: 3px 7px;
            border: 1px solid var(--edge);
            background: #070d18;
            color: var(--accent-bright);
            font-size: .95em;
            white-space: nowrap;
        }

        .launch {
            display: inline-block;
            margin: 10px 0 4px;
            padding: 13px 23px;
            background: var(--accent);
            color: #fff;
            font-family: "Arial Narrow", "Roboto Condensed", system-ui, sans-serif;
            font-weight: 700;
            letter-spacing: .06em;
            text-decoration: none;
            text-transform: uppercase;
            transition: background .15s ease, transform .15s ease;
            clip-path: polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px);
        }

        .launch:hover {
            background: var(--accent-bright);
            color: var(--bg);
            transform: translateY(-1px);
        }

        .hint {
            margin: 16px 0 0;
            padding-top: 14px;
            border-top: 1px solid var(--edge);
            font-size: 14px;
        }

        @media (max-width: 480px) {
            main { padding: 25px 22px; }
        }

        @media (prefers-reduced-motion: reduce) {
            .launch { transition: none; }
        }
    </style>
</head>
<body>
    <main>
        <p class="eyebrow">Pantheon <span>Community</span></p>
        <h1>Join via <span>Steam</span></h1>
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
