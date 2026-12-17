//! The edits of a host the dev server must apply live, each as the Kotlin before and after, with
//! what the planner may say. Every case is a shape that held a class for a restart once, or that
//! a host edit makes often. A case that cannot apply says why, in the words the developer reads.

use crate::jvm::classes::corpus::kotlinc::Source;

/// What the planner answers for a case.
pub(super) enum Outcome {
    /// Every class swaps, with none held for a restart.
    Live,
    /// Every class swaps, and the planner tells the developer what living objects lack.
    Noted(&'static str),
    /// Every class swaps, and living objects get every new field's first value: no field is left
    /// at null or zero.
    Replayed,
}

pub(super) struct Case {
    pub(super) name: &'static str,
    /// Classes of the platform, which the plugin's classes name but its jar does not hold.
    pub(super) platform: &'static [Source],
    pub(super) before: &'static [Source],
    pub(super) after: &'static [Source],
    pub(super) outcome: Outcome,
}

pub(super) const fn live(
    name: &'static str,
    before: &'static [Source],
    after: &'static [Source],
) -> Case {
    Case {
        name,
        platform: &[],
        before,
        after,
        outcome: Outcome::Live,
    }
}

/// The host's `HostSettings.derived` delegate: a cache of a value read from the settings.
const DERIVED_SETTING: &str = "package com.avi12.intellijsvelte.ide
class DerivedSetting<V>(private val compute: () -> V) {
 @Volatile private var cached: V? = null
 operator fun getValue(owner: Any?, property: kotlin.reflect.KProperty<*>): V = cached ?: compute().also { cached = it } }";

pub(super) const CASES: &[Case] = &[
    live(
        "a body changes",
        &[("a.kt", "class C { fun f() = 1 }")],
        &[("a.kt", "class C { fun f() = 2 }")],
    ),
    live(
        "a method is added",
        &[("a.kt", "class C { fun f() = 1 }")],
        &[("a.kt", "class C { fun f() = 1\n fun g() = 2 }")],
    ),
    live(
        "a method is removed",
        &[("a.kt", "class C { fun f() = 1\n fun g() = 2 }")],
        &[("a.kt", "class C { fun f() = 1 }")],
    ),
    live(
        "a field is added",
        &[("a.kt", "class C { private val a = 1\n fun f() = a }")],
        &[("a.kt", "class C { private val a = 1\n private val b = \"x\"\n fun f() = a + b.length }")],
    ),
    live(
        "a field is removed",
        &[("a.kt", "class C { private val a = 1\n private val b = 2\n fun f() = a + b }")],
        &[("a.kt", "class C { private val a = 1\n fun f() = a }")],
    ),
    live(
        "a field is retyped",
        &[("a.kt", "class C { private val a: Int = 1\n fun f() = a }")],
        &[("a.kt", "class C { private val a: String = \"1\"\n fun f() = a }")],
    ),
    live(
        "a public property is added",
        &[("a.kt", "class C { val a = 1 }")],
        &[("a.kt", "class C { val a = 1\n val b = 2 }")],
    ),
    live(
        "a nullable field read from a constructor parameter is added",
        &[("a.kt", "class C(style: String?) { private val a = style?.length\n fun f() = a }")],
        &[(
            "a.kt",
            "class C(style: String?) { private val a = style?.length\n private val g = style?.trim()\n fun f() = a to g }",
        )],
    ),
    live(
        "a primitive field read from a constructor parameter is added",
        &[("a.kt", "class C(style: String) { private val a = style.length\n fun f() = a }")],
        &[(
            "a.kt",
            "class C(style: String) { private val a = style.length\n private val b = style.isEmpty()\n fun f() = a to b }",
        )],
    ),
    Case {
        name: "a not-null field read from a constructor parameter is added",
        platform: &[],
        before: &[("a.kt", "class C(style: String) { private val a = style.length
 fun f() = a }")],
        after: &[(
            "a.kt",
            "class C(style: String) { private val a = style.length
 private val b = style.trim()
 fun f() = a to b }",
        )],
        outcome: Outcome::Noted("comes under a new name"),
    },
    Case {
        name: "a data class gains a not-null property",
        platform: &[],
        before: &[("a.kt", "data class D(val a: Int)
fun use(d: D) = d.a")],
        after: &[("a.kt", "data class D(val a: Int, val b: String)
fun use(d: D) = d.a + d.b.length")],
        outcome: Outcome::Noted("comes under a new name"),
    },
    Case {
        name: "a service gains a constructor dependency",
        platform: &[],
        before: &[("a.kt", "class Routes(private val ide: String) { fun f() = ide }")],
        after: &[(
            "a.kt",
            "class Routes(private val ide: String, private val onFailure: (String) -> Unit) { fun f() = ide.also(onFailure) }",
        )],
        outcome: Outcome::Noted("comes under a new name"),
    },
    Case {
        name: "a data class gains a primitive property with a constant default (Style.shrink)",
        platform: &[],
        before: &[("a.kt", "data class Style(val grow: Double = 0.0)
fun use(style: Style) = style.grow")],
        after: &[("a.kt", "data class Style(val grow: Double = 0.0, val shrink: Double = 1.0)
fun use(style: Style) = style.grow + style.shrink")],
        outcome: Outcome::Replayed,
    },
    Case {
        name: "a class gains properties whose defaults call a constructor and a function",
        platform: &[],
        before: &[("a.kt", "class Inner(val size: Int = 4)
class Segment(val text: String) { fun f() = text }")],
        after: &[("a.kt", "class Inner(val size: Int = 4)
class Segment(val text: String, val inner: Inner = Inner(), val tags: List<String> = emptyList()) { fun f() = text + inner.size + tags.size }")],
        outcome: Outcome::Replayed,
    },
    Case {
        name: "a property whose default reads a kept parameter is added",
        platform: &[],
        before: &[("a.kt", "class Segment(val text: String) { fun f() = text }")],
        after: &[("a.kt", "class Segment(val text: String, val width: Int = text.length) { fun f() = text + width }")],
        outcome: Outcome::Replayed,
    },
    Case {
        name: "a class gains a reference property with a constant default",
        platform: &[],
        before: &[("a.kt", "class Segment(val text: String) { fun f() = text }")],
        after: &[("a.kt", "class Segment(val text: String, val font: String = \"mono\") { fun f() = text + font }")],
        outcome: Outcome::Replayed,
    },
    Case {
        name: "a widget gains a nullable field and an init that sets a callback (ButtonWidget)",
        platform: &[],
        before: &[("a.kt", "class Button { var onClick: (() -> Unit)? = null }
class ButtonWidget(val button: Button) { fun paint() = 1 }")],
        after: &[("a.kt", "class Button { var onClick: (() -> Unit)? = null }
class Style(val shrink: Double = 1.0)
class ButtonWidget(val button: Button) {
 var style: Style? = null
 init { button.onClick = { paint() } }
 fun paint() = style?.shrink ?: 0.0 }")],
        outcome: Outcome::Replayed,
    },
    live(
        "a constructor property with a default is added",
        &[("a.kt", "class C(val a: Int) { fun f() = a }")],
        &[("a.kt", "class C(val a: Int, val b: Int = 0) { fun f() = a + b }")],
    ),
    live(
        "a data class gains a property with a default",
        &[("a.kt", "data class D(val a: Int)
fun use(d: D) = d.a")],
        &[("a.kt", "data class D(val a: Int, val b: Int = 0)
fun use(d: D) = d.a + d.b")],
    ),
    live(
        "a lazy property is added to an instance",
        &[("a.kt", "class C { private val a by lazy { 1 }\n fun f() = a }")],
        &[("a.kt", "class C { private val a by lazy { 1 }\n private val b by lazy { 2 }\n fun f() = a + b }")],
    ),
    live(
        "a lazy property of an object is renamed and another is added",
        &[(
            "a.kt",
            "object Console { private val file by lazy { System.getProperty(\"x\") }\n fun say(line: String) = file + line }",
        )],
        &[(
            "a.kt",
            "object Console { private val exchange by lazy { System.getProperty(\"x\") }\n fun say(line: String) = appendTo(\"f\", line)\n fun appendTo(name: String, line: String) = exchange + name + line }",
        )],
    ),
    Case {
        name: "an object with a logger renames its lazy property (DevConsole)",
        platform: &[],
        before: &[(
            "a.kt",
            "object Console { private val log = StringBuilder()
 private val file by lazy { System.getProperty(\"x\") }
 fun say(line: String) { log.append(file + line) } }",
        )],
        after: &[(
            "a.kt",
            "object Console { private val log = StringBuilder()
 private val exchange by lazy { System.getProperty(\"x\") }
 fun say(line: String) = appendTo(\"f\", line)
 fun appendTo(name: String, line: String) { log.append(exchange + name + line) } }",
        )],
        outcome: Outcome::Live,
    },
    Case {
        name: "a companion with state loses its lazy properties (ActionRule, ActionIcons)",
        platform: &[],
        before: &[(
            "a.kt",
            "class R { companion object { private val seen = mutableListOf<Int>()
 val all by lazy { listOf(1) }
 val declared by lazy { listOf(2) }
 fun f() = all.size + declared.size + seen.size } }",
        )],
        after: &[(
            "a.kt",
            "class R { companion object { private val seen = mutableListOf<Int>()
 fun f() = seen.size } }",
        )],
        outcome: Outcome::Live,
    },
    live(
        "a companion loses its lazy property",
        &[(
            "a.kt",
            "class R { companion object { val all by lazy { listOf(1) }
 fun f() = all.size } }",
        )],
        &[("a.kt", "class R { companion object { fun f() = 1 } }")],
    ),
    live(
        "a companion with a settings-derived property loses its array of delegated properties",
        &[
            ("setting.kt", DERIVED_SETTING),
            (
                "a.kt",
                "class R { companion object { val all: List<Int> by com.avi12.intellijsvelte.ide.DerivedSetting { listOf(1) }
 val size by lazy { 1 }
 fun f() = all.size + size } }",
            ),
        ],
        &[
            ("setting.kt", DERIVED_SETTING),
            (
                "a.kt",
                "class R { companion object { val all: List<Int> by com.avi12.intellijsvelte.ide.DerivedSetting { listOf(2) }
 fun f() = all.size } }",
            ),
        ],
    ),
    live(
        "a lazy property of a companion becomes a plain one",
        &[(
            "a.kt",
            "class R { companion object { val all by lazy { listOf(1) }
 fun f() = all.size } }",
        )],
        &[(
            "a.kt",
            "class R { companion object { val all = listOf(1)
 fun f() = all.size } }",
        )],
    ),
    live(
        "a when over an enum drops its second use",
        &[(
            "a.kt",
            "enum class E { A, B }\nobject T {\n fun f(e: E) = when (e) { E.A -> 1; E.B -> 2 }\n fun g(e: E) = when (e) { E.A -> \"a\"; E.B -> \"b\" }\n}",
        )],
        &[(
            "a.kt",
            "enum class E { A, B }\nobject T {\n fun f(e: E) = when (e) { E.A -> 1; E.B -> 2 }\n}",
        )],
    ),
    live(
        "a when of a private companion drops its first use",
        &[(
            "a.kt",
            "enum class E { A, B }
enum class F { X, Y }
class T(private val e: E, private val f: F) {
 val a = when (e) { E.A -> 1; E.B -> 2 }
 val b = when (f) { F.X -> 1; F.Y -> 2 }
 private companion object { fun g(f: F) = when (f) { F.X -> 3; F.Y -> 4 }
 fun h(e: E) = when (e) { E.A -> 3; E.B -> 4 } }
}",
        )],
        &[(
            "a.kt",
            "enum class E { A, B }
enum class F { X, Y }
class T(private val e: E, private val f: F) {
 val b = when (f) { F.X -> 1; F.Y -> 2 }
 private companion object { fun h(e: E) = when (e) { E.A -> 3; E.B -> 4 } }
}",
        )],
    ),
    live(
        "a when over an enum is added",
        &[("a.kt", "enum class E { A, B }\nobject T {\n fun f(e: E) = e.ordinal\n}")],
        &[(
            "a.kt",
            "enum class E { A, B }\nobject T {\n fun f(e: E) = when (e) { E.A -> 1; E.B -> 2 }\n}",
        )],
    ),
    live(
        "an enum gains an entry",
        &[("a.kt", "enum class E { A, B }\nfun f(e: E) = e.name")],
        &[("a.kt", "enum class E { A, B, C }\nfun f(e: E) = e.name")],
    ),
    live(
        "a lambda is added",
        &[("a.kt", "fun f(xs: List<Int>) = xs.map { it + 1 }")],
        &[("a.kt", "fun f(xs: List<Int>) = xs.map { it + 1 }.filter { it > 2 }\nfun g(xs: List<Int>) = xs.map { x -> x * 2 }")],
    ),
    live(
        "a lambda that captures a value is added to a method",
        &[("a.kt", "class C(private val k: Int) { fun f(xs: List<Int>) = xs.map { it + k } }")],
        &[(
            "a.kt",
            "class C(private val k: Int) { fun f(xs: List<Int>) = xs.map { it + k }.filter { it > k } }",
        )],
    ),
    live(
        "a class is added",
        &[("a.kt", "class C { fun f() = 1 }")],
        &[("a.kt", "class C { fun f() = N().g() }\nclass N { fun g() = 2 }")],
    ),
    live(
        "a source file is added",
        &[("a.kt", "class C { fun f() = 1 }")],
        &[
            ("a.kt", "class C { fun f() = helper() }"),
            ("b.kt", "fun helper() = 2"),
        ],
    ),
    live(
        "a top-level function is added to a file",
        &[("a.kt", "fun first() = 1")],
        &[("a.kt", "fun first() = 1\nfun second() = first() + 1")],
    ),
    live(
        "a companion member is added",
        &[("a.kt", "class C { companion object { fun make() = C() } }")],
        &[("a.kt", "class C { companion object { fun make() = C()\n fun other() = C() } }")],
    ),
    live(
        "a private constant is added to an object",
        &[("a.kt", "object O { private const val A = \"a\"\n fun f() = A }")],
        &[("a.kt", "object O { private const val A = \"a\"\n private const val B = \"b\"\n fun f() = A + B }")],
    ),
    live(
        "a class gains an interface",
        &[("a.kt", "class C : Runnable { override fun run() {} }")],
        &[("a.kt", "class C : Runnable, Comparable<C> { override fun run() {}\n override fun compareTo(other: C) = 0 }")],
    ),
    live(
        "a class changes its parent",
        &[("a.kt", "open class P\nopen class Q\nclass C : P()")],
        &[("a.kt", "open class P\nopen class Q\nclass C : Q()")],
    ),
    live(
        "a constructor is added",
        &[("a.kt", "class C(val a: Int) { fun f() = a }")],
        &[("a.kt", "class C(val a: Int) { constructor() : this(0)\n fun f() = a }")],
    ),
    Case {
        name: "a method the platform calls is added to a class",
        platform: &[("p.kt", "interface Platform { fun a()\n fun b() {} }")],
        before: &[("a.kt", "class C : Platform { override fun a() {} }")],
        after: &[("a.kt", "class C : Platform { override fun a() {}\n override fun b() {} }")],
        outcome: Outcome::Live,
    },
    live(
        "an object with a logger swaps its lazy path for another",
        &[("a.kt", "object DevConsole { private val log = java.util.logging.Logger.getLogger(\"x\")
 private val file by lazy { \"f\" }
 fun f() = log.name + file }")],
        &[("a.kt", "object DevConsole { private val log = java.util.logging.Logger.getLogger(\"x\")
 private val exchange by lazy { \"g\" }
 fun f() = log.name + exchange }")],
    ),
    Case {
        name: "a class holding a document changes its modifiers",
        platform: &[],
        before: &[("a.kt", "class Vector(private val document: String) { fun f() = document.length }")],
        after: &[("a.kt", "open class Vector(private val document: String) { fun f() = document.length }")],
        outcome: Outcome::Noted("document"),
    },
    Case {
        name: "a class with a custom delegate property changes its modifiers",
        platform: &[],
        before: &[("a.kt", "class D { operator fun getValue(r: Any?, p: Any?) = 1 }
class Provider { private val declared by D()
 fun f() = declared }")],
        after: &[("a.kt", "class D { operator fun getValue(r: Any?, p: Any?) = 1 }
open class Provider { private val declared by D()
 fun f() = declared }")],
        outcome: Outcome::Noted("declared"),
    },
    Case {
        name: "a serialized class gains a field",
        platform: &[],
        before: &[("a.kt", "class S : java.io.Serializable { var a = 1 }")],
        after: &[("a.kt", "class S : java.io.Serializable { var a = 1
 var b = 2 }")],
        outcome: Outcome::Noted("comes under a new name"),
    },
    // A protocol bump: the wire's constants change and gain a message, and the routes inline the
    // new version and gain a handler. The app waits for exactly this swap, so it must never hold
    live(
        "a protocol bump with a new message and its handler",
        &[
            ("wire.kt", "object MessageType { const val PROTOCOL_VERSION = 46
 const val HELLO = \"hello\" }"),
            ("routes.kt", "class Routes { fun greet(version: Int) = version == MessageType.PROTOCOL_VERSION
 fun table(): Map<String, (String) -> String> = mapOf(MessageType.HELLO to { it }) }"),
        ],
        &[
            ("wire.kt", "object MessageType { const val PROTOCOL_VERSION = 47
 const val HELLO = \"hello\"
 const val PING = \"ping\" }"),
            ("routes.kt", "class Routes { fun greet(version: Int) = version == MessageType.PROTOCOL_VERSION
 fun table(): Map<String, (String) -> String> = mapOf(MessageType.HELLO to { it }, MessageType.PING to { \"pong\" }) }"),
        ],
    ),
    // The same bump when the routes are reshaped too: the class comes under a new name and the
    // one that lives keeps its body, so the version must come from a getter of a class that swaps
    // in place, never from a constant the routes inline
    Case {
        name: "a protocol bump read through a getter while the routes gain a field",
        platform: &[],
        before: &[
            ("wire.kt", "object MessageType { val PROTOCOL_VERSION: Int get() = 46 }"),
            ("routes.kt", "class Routes { fun greet() = MessageType.PROTOCOL_VERSION }"),
        ],
        after: &[
            ("wire.kt", "object MessageType { val PROTOCOL_VERSION: Int get() = 47 }"),
            ("routes.kt", "class Routes { var seen = 0
 fun greet() = MessageType.PROTOCOL_VERSION }"),
        ],
        outcome: Outcome::Live,
    },
];
