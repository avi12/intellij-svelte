# Reaching the platform

APIs for other plugins, any extension point, any IDE class and Java or Kotlin libraries

## An API for other plugins

`<name>.point.ts` declares an extension point other plugins implement, and the build writes its interface,
`<your plugin id>.<Name>` (here `com.example.greetings.Greeter`)

```ts
export default defineExtensionPoint({
  name: "greeter",
  methods: { greet: { parameters: [{ name: "name", type: PointType.STRING }], returns: PointType.STRING } }
});

// Anywhere in your plugin
const greeters = await point.extensions();
const greetings = await Promise.all(greeters.map(greeter => greeter.greet("Ada")));
```

The other plugin compiles against your plugin's zip and says in its `plugin.xml`

```xml
<depends>com.example.greetings</depends>
<extensions defaultExtensionNs="com.example.greetings">
  <greeter implementation="com.other.PirateGreeter"/>
</extensions>
```

Its `<depends>` is what lets its classes see your interface. Methods run in the IDE on a background thread; pass
`bridge.on(greeter, "readAction")` on when one needs a read action. `area: ExtensionPointArea.PROJECT` keeps a set of
implementations per project. Under `dev`, a point added, changed, renamed or removed applies live; changing its methods
gives the interface a new class, so plugins compiled against the old one must be built again

## Any extension point

`defineExtension(point, methods)` implements an extension point of the IDE in TypeScript: the point's name and its methods
are typed from the IDE's own metadata, and the build writes the Kotlin class the IDE loads, which forwards each call to
the method; a method with no parameters may be a plain value that the build writes into the class

```ts
// entrypoints/clock.extension.ts
export default defineExtension("com.intellij.statusBarWidgetFactory", {
  getId: "my.clock",
  getDisplayName: "Clock",
  widgetText: project => `${project.name} ${new Date().toLocaleTimeString()}`
});
```

The points that work, how each method waits for the app and what cannot be done are in
[API.md](../../API.md#extension-shims); `examples/extensions-mini` is a startup activity, a status bar widget, a commit check,
and points of the bundled JavaScript and Markdown plugins. A point of any bundled plugin works the same way: the build
depends on that plugin optionally and compiles against it

The IDE also calls an extension in a project that has no index, unless its options say `needsIndex: true`: see
[Projects without an index](../no-index-and-workspaces.md#your-own-extensions-needsindex)

## Any IDE class

`intellij-svelte/bridge` calls any class of the IDE from TypeScript, and `intellij-svelte/bridge/types` types a curated
part of the platform (projects, editors, files, PSI, actions, tool windows, the message bus) from the IDE's own metadata

```ts
import { bridge, currentProject } from "intellij-svelte/bridge";
import { FileEditorManager, FileEditorManagerListener } from "intellij-svelte/bridge/types";

const project = await currentProject();
const manager = await FileEditorManager.getInstance(project);
const files = await manager.getOpenFiles(); // VirtualFile handles: their methods are calls too
// one round trip for a chain of calls, and only what is returned comes back
const [name, selected] = await bridge.batch(b => [
  b.of(project).getName(),
  b(FileEditorManager).getInstance(project).getSelectedFiles()
]);
// hear the IDE's own listeners (arguments arrive as handles; return values of listener methods are false, 0 or null)
const stop = await bridge.subscribe(FileEditorManagerListener.TOPIC, { fileOpened: (_source, file) => {} });
```

What is safe, in short: a call runs where it belongs (a background thread, unless the platform's own annotations or `thread`
say `edt`, `readAction` or `writeCommand`) and never blocks the UI thread on the app; the app is only ever called back
asynchronously; `@ApiStatus.Internal` and `OverrideOnly` members are refused unless `bridge: { allowInternal: true }`; a
handle lets go of its Java object when it is garbage collected or on `bridge.release`. Everything is in
[API.md](../../API.md#the-reflective-bridge); `examples/bridge-mini` lists the content roots and hears every file opened

## Java and Kotlin libraries

`java` in the config adds code the IDE does not have: Maven libraries, jar files and your own `.java` and `.kt` sources.
It is packed into the plugin zip and called through the same bridge. A plugin without it builds as before

```ts
java: {
  dependencies: ["org.apache.commons:commons-text:1.15.0"], // exact versions only
  jars: ["lib/acme.jar"],
  sources: "java", // a folder of your own .java and .kt files
  repositories: ["https://maven.example.com/releases"] // beyond Maven Central
}
```

```ts
// `prepare`, `dev` and `build` write the typings: a wrong class or method fails the type check
import { Counter, WordUtils } from "@/.intellij-svelte/java/index.ts";

const counter = await Counter.new();
await counter.next();
await WordUtils.swapCase("text");
```

- Typings cover the public classes of your sources, your jars and the libraries named in `dependencies`, not what those
  bring along. Enums cross as names. A Kotlin `object` needs `@JvmStatic` on what TypeScript calls
- The Kotlin standard library and coroutines are the IDE's own, and are left out of what a dependency brings
- The code is reached through the bridge only: `plugin.xml` cannot name one of these classes
- In `dev`, adding, upgrading or removing a library and editing a source apply at the next call, with no plugin reload:
  the jars load from a class loader of their own, replaced whole. Static state starts over, and an object made before
  the edit keeps its old class (make it again). Code that does not compile or resolve is printed, and the IDE keeps
  the previous one

`examples/java-mini` calls a Maven library, a Kotlin object and a Java class
