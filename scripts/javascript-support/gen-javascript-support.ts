import { writeFileSync } from "node:fs";

import { PAGE_FILE, supportPage } from "./page.ts";

// `bun run gen:javascript-support`: the page `docs/javascript-support.md`, from the tables that the tests run.
writeFileSync(PAGE_FILE, supportPage());
