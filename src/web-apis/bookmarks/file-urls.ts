import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const LINE_FRAGMENT = /^#L([1-9]\d*)$/u;

/** The `file:` URL of a path; a line counted from 0 becomes the fragment `#L<line from 1>`. */
export function toFileUrl({ file, line = null }: { file: string; line?: number | null }) {
  const url = pathToFileURL(file);
  url.hash = line === null ? "" : `L${line + 1}`;
  return url.href;
}

/** The path (with forward slashes, as the IDE writes them) and the line of a `file:` URL. */
export function fromFileUrl(href: string) {
  const url = URL.parse(href);
  if (url?.protocol !== "file:") {
    throw new TypeError(`"${href}" is not a file: URL: pass one such as file:///C:/project/main.ts#L12`);
  }

  const fragment = LINE_FRAGMENT.exec(url.hash);
  if (url.hash !== "" && !fragment) {
    throw new TypeError(`"${href}" has the fragment ${url.hash}: write a line as #L12, counted from 1`);
  }

  url.hash = "";
  return {
    file: fileURLToPath(url).replaceAll("\\", "/"),
    line: fragment ? Number(fragment[1]) - 1 : null
  };
}

/** The name a file or folder goes by: the last part of its path. */
export function nameOf(file: string) {
  return path.basename(file);
}
