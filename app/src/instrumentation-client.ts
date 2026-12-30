import { initBotId } from "botid/client/core";
import { COMPARE_API_PATH } from "@/lib/compare";

// Every route that calls checkBotId() must be listed here. Without the headers
// this adds, BotID treats all of a route's visitors as bots.
initBotId({ protect: [{ path: COMPARE_API_PATH, method: "POST" }] });
