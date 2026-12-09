import assert from "node:assert/strict";
import { test } from "node:test";

import { parseXml } from "./parse.ts";
import { defineXmlSchema } from "./schema.ts";

const config = defineXmlSchema({
  root: "servers",
  elements: {
    servers: {
      children: ["server"],
      documentation: "All servers"
    },
    server: {
      attributes: {
        port: {
          isRequired: true
        },
        mode: {
          values: ["http", "https"],
          documentation: "The protocol"
        }
      }
    }
  }
});

function documentOf(text: string) {
  return {
    path: "/a.xml",
    languageId: "xml",
    text,
    version: 1
  };
}

/** The document with the caret where `|` is. */
function caretIn(marked: string) {
  return {
    ...documentOf(marked.replace("|", "")),
    offset: marked.indexOf("|")
  };
}

function labels(marked: string) {
  return config.complete(caretIn(marked)).map(({ label }) => label);
}

test("elements know their attributes, text and place", () => {
  const { documentElement, errors } = parseXml(
    '<?xml version="1.0"?><!-- x --><a b="1 &amp; 2"><c>t<![CDATA[<]]></c></a>'
  );
  assert.deepEqual(errors, []);
  assert.equal(documentElement?.getAttribute("b"), "1 & 2");
  assert.equal(documentElement.getElementsByTagName("c")[0]?.textContent, "t<");
});

test("diagnostics report what is malformed or against the schema", () => {
  const text = '<servers><server mode="ftp" extra="1"></server><other/></servers>';
  const messages = config.diagnose(documentOf(text)).map(({ message }) => message);
  assert.deepEqual(messages, [
    "<server> needs the attribute port",
    "mode is one of http, https",
    "<server> has no attribute extra",
    "<servers> cannot contain <other>"
  ]);
  assert.match(config.diagnose(documentOf("<servers>"))[0]?.message ?? "", /not closed/u);
});

test("completion offers elements, attributes and values", () => {
  assert.deepEqual(labels("<|"), ["servers"]);
  assert.deepEqual(labels("<servers>\n  <ser|"), ["server"]);
  assert.deepEqual(labels('<servers><server port="1"/><|</servers>'), ["server"]);
  assert.deepEqual(labels('<servers><server port="1" |/></servers>'), ["mode"]);
  assert.deepEqual(labels('<servers><server mode="|"/></servers>'), ["http", "https"]);
});

test("hover shows documentation of an element or attribute name", () => {
  assert.equal(config.hover(caretIn("<serv|ers/>"))?.html, "All servers");
  assert.equal(config.hover(caretIn('<servers><server mo|de="http"/></servers>'))?.html, "The protocol");
});
