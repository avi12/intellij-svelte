// Every staged file is read by avi12-lint itself (`--staged`), so the command takes no file list
const EVERY_FILE = "*";

export default { [EVERY_FILE]: () => "avi12-lint --fix --staged" };
