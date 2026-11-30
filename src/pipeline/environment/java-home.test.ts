import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { gradleJavaHome, javaRelease } from "./java-home.ts";

function installJava({ home, release }: { home: string; release: string }) {
  mkdirSync(home, { recursive: true });
  writeFileSync(path.join(home, "release"), `IMPLEMENTOR="JetBrains s.r.o."\nJAVA_VERSION="${release}"\n`);
  return home;
}

function withFolder(run: (root: string) => void) {
  const root = mkdtempSync(path.join(tmpdir(), "java-home-"));
  try {
    run(root);
  } finally {
    rmSync(root, {
      recursive: true,
      force: true
    });
  }
}

test("a Java's release is read from its release file, and a folder without one holds none", () => {
  withFolder(root => {
    assert.equal(
      javaRelease(
        installJava({
          home: path.join(root, "jdk"),
          release: "25.0.4.1"
        })
      ),
      25
    );
    assert.equal(javaRelease(path.join(root, "empty")), undefined);
  });
});

test("Gradle runs on JAVA_HOME when it is new enough, else on the Java the IDE ships", () => {
  withFolder(root => {
    const ideHome = path.join(root, "WebStorm");
    const bundled = installJava({
      home: path.join(ideHome, "jbr"),
      release: "25.0.4"
    });
    const modern = installJava({
      home: path.join(root, "jdk-21"),
      release: "21.0.9"
    });
    const old = installJava({
      home: path.join(root, "jdk-11"),
      release: "11.0.33"
    });

    assert.equal(
      gradleJavaHome({
        javaHome: modern,
        ideHome
      }),
      undefined
    );
    assert.equal(
      gradleJavaHome({
        javaHome: old,
        ideHome
      }),
      bundled
    );
    assert.equal(
      gradleJavaHome({
        javaHome: undefined,
        ideHome
      }),
      bundled
    );
    assert.equal(
      gradleJavaHome({
        javaHome: old,
        ideHome: undefined
      }),
      undefined
    );
  });
});

test("a macOS IDE's Java is found inside its bundle", () => {
  withFolder(root => {
    const ideHome = path.join(root, "WebStorm.app");
    const bundled = installJava({
      home: path.join(ideHome, "Contents", "jbr", "Contents", "Home"),
      release: "21.0.9"
    });
    assert.equal(
      gradleJavaHome({
        javaHome: undefined,
        ideHome
      }),
      bundled
    );
  });
});
