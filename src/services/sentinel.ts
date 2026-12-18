import { config } from "@/global/config";
import { createSentinelClient } from "./sentinelClient";

export const sentinel = createSentinelClient({
    baseUrl: config.sentinel.url,
    token: config.sentinel.token,
});
