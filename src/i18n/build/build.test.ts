import assert from "node:assert/strict";
import test from "node:test";

import { localizePluginXml } from "./localize.ts";
import { catalogProblems, unusedMessages } from "./problems.ts";
import { bundleValue, renderProperties } from "./properties.ts";

const catalogs = {
  en: {
    run: {
       message: "Run it" 
    },
    runDescription: {
       message: 'Runs the "thing"' 
    },
    greet: {
       message: "It's $1",
       description: "needs a name" 
    },
    settings: {
       message: "Todo" 
    }
  },
  he: {
    run: {
       message: "הרץ" 
    },
    runDescription: {
       message: "מריץ" 
    },
    greet: {
       message: "זה $1" 
    },
    settings: {
       message: "משימות" 
    }
  }
};

test("catalogs that agree have no problems; a missing, extra or reslotted message is named", () => {
  assert.deepEqual(
    catalogProblems({
     catalogs,
     defaultLocale: "en" 
  }), []
  );
  const broken = {
     en: catalogs.en,
     he: {
     run: {
     message: "x" 
  },
     greet: {
     message: "זה $2" 
  },
     extra: {
     message: "y" 
  } 
  } 
  };
  assert.deepEqual(
    catalogProblems({
     catalogs: broken,
     defaultLocale: "en" 
  }), [
    'he: missing "runDescription", which en has',
    'he: missing "settings", which en has',
    'he: "extra" is not in en, the default locale',
    'he: "greet" uses $n slots that en does not'
  ]
  );
});

test("unused messages are the ones nothing names", () => {
  assert.deepEqual(
    unusedMessages({
     catalog: catalogs.en,
     sources: ['getMessage("run")', "__MSG_greet__"] 
  }), [
    "runDescription",
    "settings"
  ]
  );
});

test("a bundle value turns slots into MessageFormat and doubles apostrophes only then", () => {
  assert.equal(bundleValue(catalogs.en.greet), "It''s {0}");
  assert.equal(bundleValue({ message: "Don't" }), "Don't");
});

test("references move into the bundle the IDE reads", () => {
  const xml = [
    "<idea-plugin>",
    '<action id="a.run" text="__MSG_run__" description="__MSG_runDescription__"/>',
    '<applicationConfigurable id="s" displayName="__MSG_settings__"/>',
    "</idea-plugin>"
  ].join("\n");
  const result = localizePluginXml({
     xml,
     catalogs,
     defaultLocale: "en",
     bundle: "messages.PluginBundle" 
  });
  assert.ok(result.xml.includes("<resource-bundle>messages.PluginBundle</resource-bundle>"));
  assert.ok(result.xml.includes('<action id="a.run">') || result.xml.includes('<action id="a.run"/>'));
  assert.ok(result.xml.includes('key="settings"'));
  const hebrew = result.files.find(({ to }) => to === "messages/PluginBundle_he.properties");
  assert.ok(hebrew?.text.includes("action.a.run.text=\\u05d4\\u05e8\\u05e5"));
  const base = result.files.find(({ to }) => to === "messages/PluginBundle.properties");
  assert.ok(base?.text.includes('action.a.run.description=Runs the "thing"'));
});

test("a reference to a message the default lacks stops the build", () => {
  assert.throws(
    () =>
      localizePluginXml({
        xml: '<idea-plugin><action id="a" text="__MSG_nope__"/></idea-plugin>',
        catalogs,
        defaultLocale: "en",
        bundle: "messages.B"
      }),
    /__MSG_nope__ is not in/u
  );
});

test("properties are sorted and ASCII-safe", () => {
  assert.equal(
    renderProperties({
     b: "é",
     a: "x" 
  }), "a=x\nb=\\u00e9\n"
  );
});
