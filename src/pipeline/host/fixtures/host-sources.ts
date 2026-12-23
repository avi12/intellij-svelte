import { globSync, readFileSync } from "node:fs";

/** The root of the repository. */
export const REPOSITORY = new URL("../../../../", import.meta.url);

const HOST_SOURCES = new URL("host/src/", REPOSITORY);
const HOST_FOLDER = "com/avi12/intellijsvelte/";
// A whole line of one: a glob in a string holds `/*` and `*/` too
const COMMENT_LINE = /^\s*(?:\/\/|\/?\*).*$/gmu;

/** One Kotlin file of the host. */
export interface KotlinFile {
  /** Its path below the host's package, whatever source folder it is in: `run/before/HostBeforeRunProvider.kt`. */
  readonly file: string;

  /** The source folder a build picks it from: `main`, `json`, `jcef`. */
  readonly sourceSet: string;
  readonly kotlin: string;
}

/** A source without the lines that are comments. */
export function withoutComments(source: string) {
  return source.replaceAll(COMMENT_LINE, "");
}

/** Every Kotlin file of the host but its tests, whatever build uses it. */
export function readHostSources() {
  return globSync("**/*.kt", { cwd: HOST_SOURCES })
    .map(path => path.replaceAll("\\", "/"))
    .filter(path => !path.startsWith("test/"))
    .map(path => {
      const source: KotlinFile = {
        file: path.slice(path.indexOf(HOST_FOLDER) + HOST_FOLDER.length),
        sourceSet: path.slice(0, path.indexOf("/")),
        kotlin: readFileSync(new URL(path, HOST_SOURCES), "utf8").replaceAll("\r\n", "\n")
      };
      return source;
    });
}
