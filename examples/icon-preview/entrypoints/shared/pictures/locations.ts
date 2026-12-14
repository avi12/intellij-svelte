import { fileURLToPath } from "node:url";

// Where an image a string names is, and whether the plugin may touch it. Pure: nothing here reads the disk or the
// network, so what the plugin refuses to open is decided in one place that a test can reach.

export const LocationKind = {
  FILE: "file",
  REMOTE: "remote",
  DENIED: "denied"
} as const;

export type Location =
  | {
      kind: typeof LocationKind.FILE;
      candidates: readonly string[];
    }
  | {
      kind: typeof LocationKind.REMOTE;
      url: string;
    }
  | {
      kind: typeof LocationKind.DENIED;
      reason: string;
    };

const DRIVE = /^(?<drive>[A-Za-z]:)(?:[/\\].*)?$/u;
const URL_SCHEME = /^[a-z][a-z\d+.-]+:/iu;
const REMOTE = /^https?:\/\//iu;
const FILE_URL = /^file:/iu;
const DRIVE_FILE_URL = /^file:\/\/\/[a-z]:/iu;
const LAST_SEGMENT = /\/[^/]*$/u;

function slashes(text: string) {
  return text.replaceAll("\\", "/");
}

function isAbsolutePath(path: string) {
  return path.startsWith("/") || path.startsWith("\\") || DRIVE.test(path);
}

/** The root of a path (`C:/`, `/` or nothing) apart from its segments, so Windows and POSIX paths read alike. */
function split(file: string) {
  const text = slashes(file);
  const drive = DRIVE.exec(text)?.groups?.["drive"] ?? "";
  const body = text.slice(drive.length);
  return {
    root: `${drive}${body.startsWith("/") ? "/" : ""}`,
    segments: body.split("/").filter(segment => segment !== "" && segment !== ".")
  };
}

/**
 * Joins `relative` onto `base` and resolves `.` and `..`, in forward slashes, for a Windows or a POSIX path alike.
 *
 * @param options - An absolute base and a path relative to it, or an absolute one that replaces it.
 * @returns The absolute path.
 */
export function resolvePath({ base, relative }: { base: string; relative: string }) {
  const { root, segments } = split(isAbsolutePath(relative) ? relative : `${slashes(base)}/${relative}`);
  const resolved: string[] = [];
  for (const segment of segments) {
    if (segment === "..") {
      resolved.pop();
    } else {
      resolved.push(segment);
    }
  }

  return `${root}${resolved.join("/")}`;
}

/** Whether `file` is `folder` itself or inside it. */
export function isInside({ folder, file }: { folder: string; file: string }) {
  const root = resolvePath({
    base: folder,
    relative: "."
  }).toLowerCase();
  const target = file.toLowerCase();
  return target === root || target.startsWith(root.endsWith("/") ? root : `${root}/`);
}

function readFileUrl(value: string) {
  try {
    // A drive letter is read as one on every platform: the IDE can hand over a Windows URL to a plugin running elsewhere.
    return slashes(fileURLToPath(value, { windows: DRIVE_FILE_URL.test(value) }));
  } catch {
    return null;
  }
}

/**
 * What a string value points at. A relative path is tried beside the file that holds it, then from the project's
 * root, as the IDE resolves one; a local file outside the project is denied unless the user allowed it.
 *
 * @param options - The value, the file it is in, the project's root and whether files outside it may be read.
 * @returns The place, or what refused it.
 */
export function locate({
  value,
  documentPath,
  projectRoot,
  isOutsideAllowed
}: {
  value: string;
  documentPath: string;
  projectRoot: string | null;
  isOutsideAllowed: boolean;
}) {
  if (REMOTE.test(value)) {
    return {
      kind: LocationKind.REMOTE,
      url: value
    };
  }

  const isFileUrl = FILE_URL.test(value);
  const isOtherScheme = URL_SCHEME.test(value) && !DRIVE.test(value) && !isFileUrl;
  if (isOtherScheme) {
    return {
      kind: LocationKind.DENIED,
      reason: "only http, https and file locations are read"
    };
  }

  const path = isFileUrl ? readFileUrl(value) : value;
  if (path === null) {
    return {
      kind: LocationKind.DENIED,
      reason: "not a valid file URL"
    };
  }

  const folder = slashes(documentPath).replace(LAST_SEGMENT, "") || "/";
  const candidates = [
    resolvePath({
      base: folder,
      relative: path
    })
  ];
  const isRelativeToProject = projectRoot !== null && !isAbsolutePath(path);
  if (isRelativeToProject) {
    candidates.push(
      resolvePath({
        base: projectRoot,
        relative: path
      })
    );
  }

  const allowed = candidates.filter(
    candidate =>
      isOutsideAllowed ||
      (projectRoot !== null &&
        isInside({
          folder: projectRoot,
          file: candidate
        }))
  );
  if (allowed.length === 0) {
    return {
      kind: LocationKind.DENIED,
      reason: "a file outside the project; allow it in Settings > Icon preview"
    };
  }

  return {
    kind: LocationKind.FILE,
    candidates: allowed
  };
}
