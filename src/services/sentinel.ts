import { config } from "@/global/config";
import { log } from "@/utils/logging";
import { createSentinelClient } from "./sentinelClient";

if (config.sentinel.url === "" || config.sentinel.token === "") {
    log(
        "WARNING: SENTINEL_URL and/or SENTINEL_TOKEN are not set; whitelist endpoints will respond with 503.",
    );
}

export const sentinel = createSentinelClient({
    baseUrl: config.sentinel.url,
    token: config.sentinel.token,
});
