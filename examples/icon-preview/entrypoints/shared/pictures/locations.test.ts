import assert from "node:assert/strict";
import { test } from "node:test";

import { isInside, locate, LocationKind, resolvePath } from "./locations.ts";

const PROJECT = "C:/work/app";
const DOCUMENT = "C:/work/app/src/ui/panel.ts";

function place({
  value,
  isOutsideAllowed = false,
  projectRoot = PROJECT
}: {
  value: string;
  isOutsideAllowed?: boolean;
  projectRoot?: string | null;
}) {
  return locate({
    value,
    documentPath: DOCUMENT,
    projectRoot,
    isOutsideAllowed
  });
}

test("paths resolve dots and parents, on a drive or from a POSIX root", () => {
  assert.equal(
    resolvePath({
      base: "C:/work/app/src",
      relative: "../../assets/a.svg"
    }),
    "C:/work/app/assets/a.svg"
  );
  assert.equal(
    resolvePath({
      base: "/home/me/app",
      relative: "/etc/x.svg"
    }),
    "/etc/x.svg"
  );
  assert.equal(
    resolvePath({
      base: "C:\\work",
      relative: "a\\b.svg"
    }),
    "C:/work/a/b.svg"
  );
});

test("a relative path is tried beside the file first, then from the project root", () => {
  assert.deepEqual(place({ value: "icons/a.svg" }), {
    kind: LocationKind.FILE,
    candidates: ["C:/work/app/src/ui/icons/a.svg", "C:/work/app/icons/a.svg"]
  });
  assert.deepEqual(place({ value: "../../../assets/a.png" }), {
    kind: LocationKind.FILE,
    candidates: ["C:/work/app/assets/a.png"]
  });
});

test("an absolute path and a file URL are read only inside the project, unless the user allows more", () => {
  assert.deepEqual(place({ value: "C:/work/app/x.svg" }), {
    kind: LocationKind.FILE,
    candidates: ["C:/work/app/x.svg"]
  });
  assert.equal(place({ value: "C:/other/x.svg" }).kind, LocationKind.DENIED);
  assert.equal(place({ value: "../../../../other/x.svg" }).kind, LocationKind.DENIED);
  assert.equal(place({ value: "file:///C:/other/x.svg" }).kind, LocationKind.DENIED);
  assert.deepEqual(
    place({
      value: "file:///C:/other/x.svg",
      isOutsideAllowed: true
    }),
    {
      kind: LocationKind.FILE,
      candidates: ["C:/other/x.svg"]
    }
  );
  assert.equal(
    place({
      value: "x.svg",
      projectRoot: null
    }).kind,
    LocationKind.DENIED
  );
});

test("only http and https are remote, and every other scheme is refused", () => {
  assert.deepEqual(place({ value: "https://example.com/a.svg" }), {
    kind: LocationKind.REMOTE,
    url: "https://example.com/a.svg"
  });
  assert.equal(place({ value: "ftp://example.com/a.svg" }).kind, LocationKind.DENIED);
  assert.equal(place({ value: "data:image/svg+xml,<svg/>" }).kind, LocationKind.DENIED);
});

test("a folder holds itself and what is under it, and not a sibling that shares its name's start", () => {
  assert.ok(
    isInside({
      folder: "C:/work/app",
      file: "C:/work/app/a.svg"
    })
  );
  assert.ok(
    isInside({
      folder: "C:/work/app/",
      file: "C:/work/APP/a.svg"
    })
  );
  assert.ok(
    !isInside({
      folder: "C:/work/app",
      file: "C:/work/app2/a.svg"
    })
  );
});
