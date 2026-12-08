import assert from "node:assert/strict";
import { test } from "node:test";

import { defineGrammar } from "#src/grammar/define-grammar.js";
import { repeat, seq } from "#src/grammar/rules.js";
import type { Grammar } from "#src/grammar/schema.js";
import { ContributionKind } from "#src/pipeline/descriptor/dev/dev-contributions.js";
import { splitForDevelopment } from "#src/pipeline/descriptor/dev/dev-descriptor.js";
import { resourceDigests } from "#src/pipeline/descriptor/dev/dev-resources.js";

import { languagesSchema } from "./language.ts";
import { planLanguages } from "./plan.ts";

const TABLES = "src/main/resources/grammars/toy.json";

function grammar(keyword: string) {
  return defineGrammar({
    tokens: {
      name: /[a-z]+/
    },
    rules: {
      file: ref => repeat(ref.set),
      set: ref => seq(keyword, ref.name)
    }
  });
}

/** What a build writes for one language, with or without a grammar of its own. */
function plan(parsed?: Grammar) {
  const planned = planLanguages({
    languages: languagesSchema.parse([
      {
        id: "Toy",
        fileExtensions: ["toy"],
        grammar: parsed
      }
    ]),
    root: import.meta.dirname
  });
  const texts = new Map(planned.files.flatMap(file => ("text" in file ? [[file.to, file.text] as const] : [])));
  const { contributions } = splitForDevelopment({
    pluginXml: `<idea-plugin>\n${planned.lines.join("\n")}\n</idea-plugin>`,
    facts: {
      pointOf: () => undefined,
      topicOf: () => undefined
    }
  });
  return {
    ...planned,
    texts,
    registered: contributions.filter(({ kind }) => kind === ContributionKind.EXTENSION).map(({ xml }) => xml.trim())
  };
}

function tablesDigest(planned: ReturnType<typeof plan>) {
  return resourceDigests(planned.files).get("grammars/toy.json");
}

function fileTypeOf(planned: ReturnType<typeof plan>) {
  return planned.registered.find(xml => xml.startsWith("<fileType"));
}

function changedFiles({ before, after }: { before: ReturnType<typeof plan>; after: ReturnType<typeof plan> }) {
  const names = new Set([...before.texts.keys(), ...after.texts.keys()]);
  return [...names].filter(name => before.texts.get(name) !== after.texts.get(name)).toSorted();
}

test("a grammar adds tables, the classes that read them and their registrations, and no TextMate bundle", () => {
  const { texts, registered } = plan(grammar("set"));
  const generated = "src/main/kotlin/com/avi12/intellijsvelte/generated";
  assert.match(texts.get(`${generated}/ToyGrammar.kt`) ?? "", /class ToyParserDefinition : GrammarParserDefinition/u);
  assert.match(texts.get(`${generated}/ToyParsedFileType.kt`) ?? "", /LanguageFileType\(ToyLanguage\) \{/u);
  assert.ok(texts.has(TABLES));
  assert.ok(![...texts.keys()].some(name => name.startsWith("app/textmate/")));
  assert.ok(registered.some(xml => xml.startsWith("<lang.parserDefinition")));
});

test("dev: an edit of the grammar changes its tables alone, so it applies as data", () => {
  const before = plan(grammar("set"));
  const after = plan(grammar("let"));
  assert.deepEqual(
    changedFiles({
      before,
      after
    }),
    [TABLES]
  );
  assert.deepEqual(after.registered, before.registered);
  assert.deepEqual(after.lines, before.lines);
  assert.notEqual(tablesDigest(after), tablesDigest(before));
});

test("dev: adding or removing a grammar swaps classes and registrations, on the same compile classpath", () => {
  const without = plan();
  const withGrammar = plan(grammar("set"));
  assert.deepEqual(withGrammar.bundledPlugins, without.bundledPlugins);
  // The file type is another class, so the running host disposes the old one and registers the new
  assert.notEqual(fileTypeOf(withGrammar), fileTypeOf(without));
  assert.ok(!without.registered.some(xml => xml.startsWith("<lang.parserDefinition")));
  assert.ok(!resourceDigests(without.files).has("grammars/toy.json"));
});

test("dev: safe delete and in-place rename come and go with the grammar, and its edits keep them", () => {
  function refactorings({ registered }: ReturnType<typeof plan>) {
    return registered.filter(xml => xml.startsWith("<lang.refactoringSupport"));
  }

  const before = refactorings(plan(grammar("set")));
  assert.equal(before.length, 1);
  assert.deepEqual(refactorings(plan(grammar("let"))), before);
  assert.deepEqual(refactorings(plan()), []);
});

test("dev: the code style page comes and goes with the grammar, and its edits keep it", () => {
  function pages({ registered }: ReturnType<typeof plan>) {
    return registered.filter(xml => xml.startsWith("<langCodeStyleSettingsProvider"));
  }

  const before = pages(plan(grammar("set")));
  assert.equal(before.length, 1);
  assert.deepEqual(pages(plan(grammar("let"))), before);
  assert.deepEqual(pages(plan()), []);
});

test("a language has a grammar or a TextMate grammar, not both", () => {
  const parsed = languagesSchema.safeParse([
    {
      id: "Toy",
      fileExtensions: ["toy"],
      grammar: grammar("set"),
      textMateGrammar: "toy.tmLanguage.json"
    }
  ]);
  assert.match(parsed.error?.message ?? "", /either grammar .* or textMateGrammar/u);
});
