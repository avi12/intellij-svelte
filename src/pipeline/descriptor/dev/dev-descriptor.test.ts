import assert from "node:assert/strict";
import { test } from "node:test";

import type { ExtensionPoint, ListenerTopic } from "#src/metadata/model.js";
import { DEV_SURFACE_OPENER_CLASS, OPTIONAL_DESCRIPTOR } from "#src/pipeline/host/host-contract.js";

import { ContributionKind } from "./dev-contributions.ts";
import { dependenciesOf, identityOf, splitForDevelopment, withOptionalDependencies } from "./dev-descriptor.ts";

function point({ name, isDynamic = true, beanClass }: { name: string; isDynamic?: boolean; beanClass?: string }) {
  const described: ExtensionPoint = {
    name,
    area: "application",
    isDynamic,
    declaringPlugin: "com.intellij",
    kind: beanClass === undefined ? "interface" : "bean",
    ...(beanClass !== undefined && {
      beanClass
    }),
    attributes: [],
    apiStatus: [],
    uses: 0
  };
  return described;
}

const POINTS = new Map(
  [
    point({
      name: "com.intellij.toolWindow",
      beanClass: "com.intellij.openapi.wm.ToolWindowEP"
    }),
    point({
      name: "com.intellij.themeProvider",
      beanClass: "com.intellij.ide.ui.UIThemeProvider"
    }),
    point({ name: "com.intellij.postStartupActivity" }),
    point({
      name: "com.intellij.fileType",
      beanClass: "com.intellij.openapi.fileTypes.impl.FileTypeBean"
    }),
    point({
      name: "com.intellij.lang.parserDefinition",
      isDynamic: false,
      beanClass: "com.intellij.lang.LanguageExtensionPoint"
    })
  ].map(described => [described.name, described])
);

const TOPIC: ListenerTopic = {
  listenerInterface: "x.Listener",
  topicClass: "x.Listener",
  topicField: "TOPIC",
  area: "application",
  uses: 0
};

const FULL = `<idea-plugin url="https://example.com">
  <id>com.example</id>
  <description>&lt;p&gt;Two
lines&lt;/p&gt;</description>
  <depends>com.intellij.modules.platform</depends>
  <extensions defaultExtensionNs="com.intellij">
    <toolWindow id="Hello" anchor="right" factoryClass="x.HostToolWindowFactory"/>
    <themeProvider id="Dark" path="/themes/dark.theme.json"/>
    <lang.parserDefinition language="Foo" implementationClass="x.FooParser"/>
    <postStartupActivity implementation="${DEV_SURFACE_OPENER_CLASS}"/>
  </extensions>
  <extensions>
    <com.intellij.fileType name="Foo" extensions="foo"/>
  </extensions>
  <applicationListeners>
    <listener topic="x.Listener" class="x.ListenerImpl"/>
  </applicationListeners>
  <actions>
    <action id="Greet" class="x.HostAction" text="Greet &gt; all">
      <add-to-group group-id="ToolsMenu" anchor="last"/>
    </action>
  </actions>
</idea-plugin>
`;

const split = splitForDevelopment({
  pluginXml: FULL,
  facts: {
    pointOf: name => POINTS.get(name),
    topicOf: listener => (listener === "x.Listener" ? TOPIC : undefined)
  }
});

test("the jar keeps identity, themes, points that are not dynamic and the dev opener, and nothing else", () => {
  assert.equal(
    split.pluginXml,
    `<idea-plugin url="https://example.com">
  <id>com.example</id>
  <description>&lt;p&gt;Two
lines&lt;/p&gt;</description>
  <depends>com.intellij.modules.platform</depends>
  <extensions defaultExtensionNs="com.intellij">
    <themeProvider id="Dark" path="/themes/dark.theme.json"/>
    <lang.parserDefinition language="Foo" implementationClass="x.FooParser"/>
    <postStartupActivity implementation="${DEV_SURFACE_OPENER_CLASS}"/>
  </extensions>
</idea-plugin>
`
  );
});

test("every element the host registers itself is listed with its point, area and bean", () => {
  const owned = split.contributions.filter(({ isStatic }) => !isStatic);
  assert.deepEqual(
    owned.map(({ kind, point: name, beanClass }) => [kind, name, beanClass]),
    [
      [ContributionKind.EXTENSION, "com.intellij.toolWindow", "com.intellij.openapi.wm.ToolWindowEP"],
      [ContributionKind.EXTENSION, "com.intellij.fileType", "com.intellij.openapi.fileTypes.impl.FileTypeBean"],
      [ContributionKind.APPLICATION_LISTENER, undefined, undefined],
      [ContributionKind.ACTION, undefined, undefined]
    ]
  );
  assert.equal(
    owned.at(-1)?.xml,
    `<action id="Greet" class="x.HostAction" text="Greet &gt; all">
      <add-to-group group-id="ToolsMenu" anchor="last"/>
    </action>`
  );
});

test("the static extensions are listed too, so a later change of one can still be registered", () => {
  assert.deepEqual(
    split.contributions.filter(({ isStatic }) => isStatic).map(({ point: name }) => name),
    ["com.intellij.themeProvider", "com.intellij.lang.parserDefinition", "com.intellij.postStartupActivity"]
  );
});

test("an extension of a point the IDE does not have stays in the jar, where the IDE reports it", () => {
  const unknown = splitForDevelopment({
    pluginXml: `<idea-plugin>
  <extensions defaultExtensionNs="com.other">
    <thing id="a"/>
  </extensions>
</idea-plugin>
`,
    facts: {
      pointOf: () => undefined,
      topicOf: () => undefined
    }
  });
  assert.match(unknown.pluginXml, /<thing id="a"\/>/u);
  assert.equal(unknown.contributions[0]?.isStatic, true);
});

test("the jar depends optionally on each plugin with points, but not on the platform or a dependency", () => {
  const pluginXml = withOptionalDependencies({
    pluginXml: "<idea-plugin>\n  <depends>JavaScript</depends>\n</idea-plugin>\n",
    plugins: ["com.intellij", "JavaScript", "intellij.javascript.eslint", "com.intellij.css", "com.intellij.css"]
  });
  assert.equal(
    pluginXml,
    `<idea-plugin>
  <depends>JavaScript</depends>
  <depends optional="true" config-file="${OPTIONAL_DESCRIPTOR}">com.intellij.css</depends>
  <depends optional="true" config-file="${OPTIONAL_DESCRIPTOR}">com.intellij.modules.jcef</depends>
  <depends optional="true" config-file="${OPTIONAL_DESCRIPTOR}">com.intellij.modules.vcs</depends>
  <depends optional="true" config-file="${OPTIONAL_DESCRIPTOR}">com.intellij.platform.testRunner</depends>
  <depends optional="true" config-file="${OPTIONAL_DESCRIPTOR}">intellij.javascript.eslint</depends>
</idea-plugin>
`
  );
});

test("the contributions of an optional dependency's descriptor are marked, so a missing plugin skips them", () => {
  const optional = splitForDevelopment({
    pluginXml: `<idea-plugin>
  <extensions defaultExtensionNs="com.intellij">
    <toolWindow id="Css" anchor="left" factoryClass="x.F"/>
  </extensions>
</idea-plugin>
`,
    facts: {
      pointOf: name => POINTS.get(name),
      topicOf: () => undefined
    },
    isOptional: true
  });
  assert.deepEqual(
    optional.contributions.map(({ isOptional }) => isOptional),
    [true]
  );
  assert.doesNotMatch(optional.pluginXml, /toolWindow/u);
});

test("an extension the host registers carries a stamp of the resources it names", () => {
  const pluginXml = `<idea-plugin>
  <extensions defaultExtensionNs="com.intellij">
    <fileType name="Toy" path="/types/Toy.xml"/>
    <themeProvider path="/types/Toy.xml"/>
    <lang.parserDefinition path="/types/Toy.xml"/>
  </extensions>
</idea-plugin>`;
  const { contributions } = splitForDevelopment({
    pluginXml,
    facts: {
      pointOf: name => POINTS.get(name),
      topicOf: () => undefined,
      resources: new Map([["types/Toy.xml", "digest"]])
    }
  });
  assert.deepEqual(
    contributions.map(contribution => ("resourceStamp" in contribution ? contribution.resourceStamp : undefined)),
    // A theme is the jar's at start and is still stamped; a point that cannot change is left to the jar
    ["digest", "digest", undefined]
  );
});

test("an extension that gives a key and names no bundle is stamped with the plugin's own bundle", () => {
  const pluginXml = `<idea-plugin>
  <extensions defaultExtensionNs="com.intellij">
    <fileType name="Toy" key="toy.name"/>
    <fileType name="Other" key="other.name" bundle="messages.Other"/>
    <fileType name="Plain"/>
    <fileType name="Described" descriptionKey="toy.description"/>
    <fileType name="Elsewhere" titleKey="toy.title" titleBundle="messages.Other"/>
  </extensions>
</idea-plugin>`;
  const { contributions } = splitForDevelopment({
    pluginXml,
    facts: {
      pointOf: name => POINTS.get(name),
      topicOf: () => undefined,
      resources: new Map([
        ["messages/Toy.properties", "toy"],
        ["messages/Toy_fr.properties", "toy-fr"],
        ["messages/Other.properties", "other"]
      ]),
      pluginBundle: "messages.Toy"
    }
  });
  assert.deepEqual(
    contributions.map(contribution => ("resourceStamp" in contribution ? contribution.resourceStamp : undefined)),
    ["toy-fr toy", "other", undefined, "toy-fr toy", "other"]
  );
});

test("the plugin's own points stay in the jar for other plugins, and are listed before the extensions of them", () => {
  const pluginXml = `<idea-plugin>
  <id>a.b</id>
  <extensions defaultExtensionNs="a.b">
    <probe implementation="x.Y"/>
  </extensions>
  <extensionPoints>
    <extensionPoint name="probe" interface="java.lang.Runnable" dynamic="true"/>
  </extensionPoints>
</idea-plugin>`;
  const split = splitForDevelopment({
    pluginXml,
    facts: {
      pointOf: () => undefined,
      topicOf: () => undefined
    }
  });
  assert.match(split.pluginXml, /<extensionPoint name="probe"/u);
  assert.deepEqual(
    split.contributions.map(({ kind, isStatic }) => [kind, isStatic]),
    [
      ["extensionPoint", true],
      ["extension", false]
    ]
  );
});

test("identityOf reads the name and version the descriptor declares", () => {
  const xml = "<idea-plugin><name>Tidy &amp; Co</name><version> 1.2 </version></idea-plugin>";
  assert.deepEqual(identityOf(xml), {
    name: "Tidy & Co",
    version: "1.2"
  });
  assert.deepEqual(identityOf("<idea-plugin/>"), {});
});

test("the host links what the jar's descriptor depends on, each once", () => {
  const xml = `<idea-plugin>
  <depends>com.intellij</depends>
  <depends>JavaScript</depends>
  <depends optional="true" config-file="x.xml">org.intellij.plugins.hcl</depends>
  <depends>JavaScript</depends>
</idea-plugin>`;
  assert.deepEqual(dependenciesOf(xml), ["JavaScript", "org.intellij.plugins.hcl"]);
});
