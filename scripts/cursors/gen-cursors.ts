import { writeFileSync } from "node:fs";

import { CURSOR_FILE, cursorTable } from "./table.ts";

// Writes the drawings of the CSS cursors AWT has nothing like, for the host to make cursors of:
//   bun run gen:cursors

writeFileSync(CURSOR_FILE, cursorTable());
