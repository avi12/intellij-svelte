//! The wider matrix of Kotlin and JVM class changes, by the kind of thing that changes.

use crate::jvm::classes::corpus::cases::{live, Case, Outcome};

/// One file before and after, as a case that applies live.
macro_rules! pair {
    ($name:expr, $before:expr, $after:expr) => {
        live($name, &[("a.kt", $before)], &[("a.kt", $after)])
    };
}

/// One file before and after, which the JVM cannot take: the reason is in the hold.
macro_rules! pending {
    ($name:expr, $before:expr, $after:expr) => {
        Case {
            name: $name,
            platform: &[],
            before: &[("a.kt", $before)],
            after: &[("a.kt", $after)],
            outcome: Outcome::Pending("an enum, whose constants the class initializer makes once"),
        }
    };
}

pub(super) const MATRIX: &[Case] = &[
    // Fields
    pair!("fields: an internal field is added", "class C { internal val a = 1 }", "class C { internal val a = 1\n internal val b = 2 }"),
    pair!("fields: a lateinit field is added", "class C { fun f() = 1 }", "class C { lateinit var s: String\n fun f() = 1 }"),
    pair!("fields: a volatile field is added", "class C { fun f() = 1 }", "class C { @Volatile private var v = 0\n fun f() = v }"),
    pair!("fields: a companion property is added", "class C { companion object { val a = 1 } }", "class C { companion object { val a = 1\n val b = \"x\" } }"),
    pair!("fields: a companion property is removed", "class C { companion object { val a = 1\n val b = \"x\" } }", "class C { companion object { val a = 1 } }"),
    pair!("fields: a companion property gets another value", "class C { companion object { val a = 1 } }", "class C { companion object { val a = 2 } }"),
    pair!("fields: a const is changed", "object O { const val A = 1\n fun f() = A }", "object O { const val A = 2\n fun f() = A }"),
    pair!("fields: a const is added to a class", "class C { companion object { const val A = 1 } }", "class C { companion object { const val A = 1\n const val B = 2 } }"),
    pair!("fields: a field is renamed", "class C { private val a = 1\n fun f() = a }", "class C { private val b = 1\n fun f() = b }"),
    pair!("fields: a mutable property is made immutable", "class C { var a = 1 }", "class C { val a = 1 }"),
    pair!("fields: a property gets a custom getter", "class C { val a = 1 }", "class C { val a get() = 2 }"),
    pair!("fields: a property loses its backing field", "class C { val a = 1 }", "class C { val a: Int get() = 1 }"),
    pair!("fields: a top-level property is added", "val first = 1", "val first = 1\nval second = \"x\""),
    pair!("fields: a top-level private property is added", "private val first = 1\nfun f() = first", "private val first = 1\nprivate val second = \"x\"\nfun f() = first + second.length"),
    pair!("fields: a field is made nullable", "class C { private var a: String = \"\"\n fun f() = a }", "class C { private var a: String? = null\n fun f() = a }"),
    // Delegates
    pair!("delegates: an observable is added", "class C { var a = 1 }", "class C { var a by kotlin.properties.Delegates.observable(1) { _, _, _ -> } }"),
    pair!("delegates: a lazy becomes a plain value", "class C { private val a by lazy { 1 }\n fun f() = a }", "class C { private val a = 1\n fun f() = a }"),
    pair!("delegates: a plain value becomes lazy", "class C { private val a = 1\n fun f() = a }", "class C { private val a by lazy { 1 }\n fun f() = a }"),
    pair!("delegates: a lazy of a top-level property is added", "val first by lazy { 1 }", "val first by lazy { 1 }\nval second by lazy { \"x\" }"),
    pair!("delegates: a class delegates an interface", "interface I { fun f(): Int }\nclass A : I { override fun f() = 1 }\nclass C(i: I)", "interface I { fun f(): Int }\nclass A : I { override fun f() = 1 }\nclass C(i: I) : I by i"),
    pair!("delegates: a custom delegate is added", "class D { operator fun getValue(r: Any?, p: Any?) = 1 }\nclass C { val a = 1 }", "class D { operator fun getValue(r: Any?, p: Any?) = 1 }\nclass C { val a = 1\n val b by D() }"),
    // Constructors, default arguments
    pair!("constructors: a constructor property is removed", "class C(val a: Int, val b: Int) { fun f() = a }", "class C(val a: Int) { fun f() = a }"),
    pair!("constructors: constructor properties are reordered", "class C(val a: Int, val b: String)", "class C(val b: String, val a: Int)"),
    pair!("constructors: a plain parameter becomes a property", "class C(a: Int) { val x = a }", "class C(val a: Int) { val x = a }"),
    pair!("constructors: a default argument is added to a function", "fun f(a: Int) = a\nfun g() = f(1)", "fun f(a: Int, b: Int = 2) = a + b\nfun g() = f(1)"),
    pair!("constructors: a default argument is added to a method", "class C { fun f(a: Int) = a }\nfun g() = C().f(1)", "class C { fun f(a: Int, b: String = \"\") = a + b.length }\nfun g() = C().f(1)"),
    pair!("constructors: an init block is added", "class C { val a = 1 }", "class C { val a = 1\n init { println(a) } }"),
    pair!("constructors: a secondary constructor is removed", "class C(val a: Int) { constructor() : this(0) }", "class C(val a: Int)"),
    Case {
        name: "constructors: a class gains its first companion",
        platform: &[],
        before: &[("a.kt", "class C(val a: Int)")],
        after: &[("a.kt", "class C(val a: Int) { companion object { fun of(a: Int) = C(a) } }")],
        outcome: Outcome::Pending("adds field Companion"),
    },
    pair!("constructors: a constructor goes private", "class C(val a: Int)", "class C private constructor(val a: Int) { fun twin() = C(a) }"),
    // Data classes
    pair!("data: a property is removed", "data class D(val a: Int, val b: Int)", "data class D(val a: Int)"),
    pair!("data: a property is reordered", "data class D(val a: Int, val b: Int)", "data class D(val b: Int, val a: Int)"),
    pair!("data: a property is retyped", "data class D(val a: Int)", "data class D(val a: Long)"),
    pair!("data: a class becomes a data class", "class D(val a: Int)", "data class D(val a: Int)"),
    pair!("data: a body property is added", "data class D(val a: Int)", "data class D(val a: Int) { val twice = a * 2 }"),
    // Enums
    pending!("enums: an entry is removed", "enum class E { A, B, C }\nfun f(e: E) = e.name", "enum class E { A, B }\nfun f(e: E) = e.name"),
    pair!("enums: entries are reordered", "enum class E { A, B }\nfun f(e: E) = e.ordinal", "enum class E { B, A }\nfun f(e: E) = e.ordinal"),
    pending!("enums: an entry gets a property", "enum class E { A, B }", "enum class E(val n: Int) { A(1), B(2) }"),
    pending!("enums: an entry gets a body", "enum class E { A, B }", "enum class E { A { override fun f() = 1 }, B { override fun f() = 2 };\n abstract fun f(): Int }"),
    pair!("enums: entries is read", "enum class E { A, B }\nfun f() = E.values().size", "enum class E { A, B }\nfun f() = E.entries.size"),
    pair!("enums: a when gains a branch over a grown enum", "enum class E { A, B }\nfun f(e: E) = when (e) { E.A -> 1; E.B -> 2 }", "enum class E { A, B, C }\nfun f(e: E) = when (e) { E.A -> 1; E.B -> 2; E.C -> 3 }"),
    // Sealed, interfaces, abstract
    pair!("sealed: a subclass is added", "sealed class S\nclass A : S()\nfun f(s: S) = when (s) { is A -> 1 }", "sealed class S\nclass A : S()\nclass B : S()\nfun f(s: S) = when (s) { is A -> 1; is B -> 2 }"),
    pair!("sealed: a subclass is removed", "sealed class S\nclass A : S()\nclass B : S()\nfun f(s: S) = when (s) { is A -> 1; is B -> 2 }", "sealed class S\nclass A : S()\nfun f(s: S) = when (s) { is A -> 1 }"),
    pair!("sealed: an interface gains an object", "sealed interface I\nobject A : I", "sealed interface I\nobject A : I\nobject B : I"),
    pair!("interfaces: a method is added with an implementer", "interface I { fun a(): Int }\nclass C : I { override fun a() = 1 }", "interface I { fun a(): Int\n fun b(): Int }\nclass C : I { override fun a() = 1\n override fun b() = 2 }"),
    pair!("interfaces: a method with a body is added", "interface I { fun a(): Int }\nclass C : I { override fun a() = 1 }", "interface I { fun a(): Int\n fun b() = a() + 1 }\nclass C : I { override fun a() = 1 }"),
    pair!("interfaces: a property is added", "interface I { val a: Int }\nclass C : I { override val a = 1 }", "interface I { val a: Int\n val b: Int get() = a }\nclass C : I { override val a = 1 }"),
    pair!("interfaces: a method is removed", "interface I { fun a(): Int\n fun b(): Int }\nclass C : I { override fun a() = 1\n override fun b() = 2 }", "interface I { fun a(): Int }\nclass C : I { override fun a() = 1 }"),
    pair!("abstract: a method is added with implementers", "abstract class A { abstract fun a(): Int }\nclass C : A() { override fun a() = 1 }", "abstract class A { abstract fun a(): Int\n abstract fun b(): Int }\nclass C : A() { override fun a() = 1\n override fun b() = 2 }"),
    pair!("abstract: a method becomes open", "abstract class A { abstract fun a(): Int }\nclass C : A() { override fun a() = 1 }", "abstract class A { open fun a() = 0 }\nclass C : A() { override fun a() = 1 }"),
    pair!("abstract: a class becomes open", "class A { fun a() = 1 }", "open class A { open fun a() = 1 }\nclass B : A()"),
    pair!("supertypes: an interface is dropped", "class C : Runnable, Comparable<C> { override fun run() {}\n override fun compareTo(other: C) = 0 }", "class C : Runnable { override fun run() {} }"),
    pair!("supertypes: a class gets a superclass", "open class P { open fun f() = 1 }\nclass C { fun f() = 2 }", "open class P { open fun f() = 1 }\nclass C : P() { override fun f() = 2 }"),
    // Nested, inner, anonymous, local
    pair!("nested: a nested class is added", "class C { class N }", "class C { class N\n class M { fun f() = 1 } }"),
    pair!("nested: an inner class is added", "class C { val a = 1 }", "class C { val a = 1\n inner class I { fun f() = a } }"),
    pair!("nested: an anonymous object is added", "class C { fun f() = 1 }", "class C { fun f() = object : Runnable { override fun run() {} } }"),
    pair!("nested: a local class is added", "fun f() = 1", "fun f(): Int { class L { fun g() = 2 }\n return L().g() }"),
    pair!("nested: an object is added to a class", "class C { fun f() = 1 }", "class C { object O { val a = 1 }\n fun f() = O.a }"),
    pair!("nested: a nested class is removed", "class C { class N\n class M }", "class C { class N }"),
    pair!("nested: a nested class moves out", "class C { class N { fun f() = 1 } }\nfun g() = C.N().f()", "class N { fun f() = 1 }\nclass C\nfun g() = N().f()"),
    // Lambdas, fun interfaces
    pair!("lambdas: a lambda is removed", "fun f(xs: List<Int>) = xs.map { it + 1 }.filter { it > 1 }", "fun f(xs: List<Int>) = xs.map { it + 1 }"),
    pair!("lambdas: a lambda gains a capture", "fun f(xs: List<Int>, k: Int) = xs.map { it + 1 }", "fun f(xs: List<Int>, k: Int) = xs.map { it + k }"),
    pair!("lambdas: a fun interface is added", "fun f() = 1", "fun interface Op { fun run(a: Int): Int }\nfun f() = Op { it + 1 }.run(1)"),
    pair!("lambdas: a fun interface gets another use", "fun interface Op { fun run(a: Int): Int }\nfun f() = Op { it + 1 }.run(1)", "fun interface Op { fun run(a: Int): Int }\nfun f() = Op { it + 1 }.run(1)\nfun g() = Op { it * 2 }.run(2)"),
    pair!("lambdas: a function reference is added", "fun h(a: Int) = a\nfun f(xs: List<Int>) = xs", "fun h(a: Int) = a\nfun f(xs: List<Int>) = xs.map(::h)"),
    pair!("lambdas: a lambda in a property initializer is added", "class C { val a = 1 }", "class C { val a = 1\n val op: (Int) -> Int = { it + a } }"),
    pair!("lambdas: a lambda in an object initializer is added", "object O { val a = 1 }", "object O { val a = 1\n val op: (Int) -> Int = { it + a } }"),
    // Inline
    pair!("inline: an inline body changes with its caller", "inline fun twice(f: () -> Int) = f() + f()\nfun g() = twice { 1 }", "inline fun twice(f: () -> Int) = f() * f()\nfun g() = twice { 1 }"),
    pair!("inline: an inline function is added", "fun g() = 1", "inline fun twice(f: () -> Int) = f() + f()\nfun g() = twice { 1 }"),
    pair!("inline: a reified function is added", "fun g() = 1", "inline fun <reified T> name() = T::class.java.name\nfun g() = name<String>()"),
    // Init order
    pair!("init: an object property gets a statement before it", "object O { val a = 1\n val b = a + 1 }", "object O { val a = 1\n init { println(a) }\n val b = a + 1 }"),
    pair!("init: a companion gets an init block", "class C { companion object { val a = 1 } }", "class C { companion object { val a = 1\n init { println(a) } } }"),
    pair!("init: an object property initializer changes", "object O { val a = 1 }", "object O { val a = 2 }"),
    pair!("init: an object is added", "fun f() = 1", "object O { val a = 1 }\nfun f() = O.a"),
    pair!("init: a top-level property initializer changes", "val first = 1", "val first = 2"),
    // Top-level files
    pair!("files: a function is removed from a file", "fun a() = 1\nfun b() = 2", "fun a() = 1"),
    pair!("files: a jvm static is added", "object O { fun a() = 1 }", "object O { @JvmStatic fun a() = 1 }"),
    pair!("files: a jvm name is added", "fun a() = 1", "@JvmName(\"one\") fun a() = 1"),
    pair!("files: a file gets a jvm name", "fun a() = 1", "@file:JvmName(\"Other\")\nfun a() = 1"),
    pair!("files: an extension function is added", "class C", "class C\nfun C.f() = 1"),
    pair!("files: an extension property is added", "class C", "class C\nval C.f get() = 1"),
    pair!("files: an overload is added", "fun a(x: Int) = x", "fun a(x: Int) = x\nfun a(x: String) = x.length"),
    pair!("files: a function is made private", "fun a() = 1", "private fun a() = 1\nfun b() = a()"),
    pair!("files: a private function is made public", "private fun a() = 1\nfun b() = a()", "fun a() = 1\nfun b() = a()"),
    pair!("files: a method changes its visibility", "class C { private fun a() = 1\n fun b() = a() }", "class C { internal fun a() = 1\n fun b() = a() }"),
    pair!("files: a method becomes final", "open class C { open fun a() = 1 }", "open class C { fun a() = 1 }"),
    // Annotations, generics, signatures
    pair!("annotations: a method gets an annotation", "class C { fun a() = 1 }", "class C { @Deprecated(\"x\") fun a() = 1 }"),
    pair!("annotations: a class gets an annotation", "class C", "@Deprecated(\"x\") class C"),
    pair!("annotations: a field gets an annotation", "class C { val a = 1 }", "class C { @Transient val a = 1 }"),
    pair!("generics: a type parameter is added", "class C { fun a(x: Any) = x }", "class C { fun <T> a(x: T) = x }"),
    pair!("generics: a class gets a type parameter", "class C { fun a(x: Any) = x }", "class C<T> { fun a(x: Any) = x }"),
    pair!("generics: a return type is widened", "class C { fun a(): List<Int> = listOf(1) }", "class C { fun a(): Collection<Int> = listOf(1) }"),
    pair!("generics: a parameter is retyped", "class C { fun a(x: Int) = x }", "class C { fun a(x: Long) = x }"),
    pair!("generics: a vararg is added", "fun a(x: Int) = x", "fun a(vararg x: Int) = x.size"),
    // Class identity
    pair!("identity: a class is renamed", "class C { fun f() = 1 }\nfun g() = C().f()", "class D { fun f() = 1 }\nfun g() = D().f()"),
    pair!("identity: a class is deleted", "class C { fun f() = 1 }\nclass D", "class D"),
    pair!("identity: a file is renamed", "fun f() = 1", "fun f() = 1"),
    pair!("identity: a class moves to another package", "package p\nclass C { fun f() = 1 }", "package q\nclass C { fun f() = 1 }"),
    pair!("identity: a class gains a new one it references", "class C { fun f() = 1 }", "class C { fun f() = N.make() }\nclass N private constructor() { companion object { fun make() = N() } }"),
    // Concurrency, coroutines
    pair!("concurrency: a method becomes synchronized", "class C { fun f() = 1 }", "class C { @Synchronized fun f() = 1 }"),
    pair!("concurrency: a synchronized block is added", "class C { fun f() = 1 }", "class C { private val lock = Any()\n fun f() = synchronized(lock) { 1 } }"),
    pair!("coroutines: a suspend function is added", "fun f() = 1", "suspend fun g() = 1\nsuspend fun h() = g() + g()"),
    pair!("coroutines: a suspend body changes", "suspend fun g() = 1\nsuspend fun h() = g() + g()", "suspend fun g() = 2\nsuspend fun h() = g() + g() + g()"),
    pair!("coroutines: a suspend method of a class is added", "class C { fun f() = 1 }", "class C { suspend fun g() = 1\n suspend fun h() = g() + g() }"),
    pair!("coroutines: a sequence builder is added", "fun f() = 1", "fun f() = sequence { yield(1); yield(2) }.toList()"),
    pair!("coroutines: a suspend lambda is added", "fun f() = 1", "fun f(): suspend () -> Int = { 1 }"),
    // Misc
    pair!("misc: an exception class is added", "fun f() = 1", "class Failure(message: String) : RuntimeException(message)\nfun f() = Failure(\"x\")"),
    pair!("misc: a value class is added", "fun f() = 1", "@JvmInline value class Id(val v: Int)\nfun f() = Id(1)"),
    pair!("misc: a typealias is added", "fun f() = 1", "typealias Ints = List<Int>\nfun f(): Ints = listOf(1)"),
    pair!("misc: an operator is added", "class C(val a: Int)", "class C(val a: Int) { operator fun plus(o: C) = C(a + o.a) }"),
    pair!("misc: a try with a finally is added", "fun f() = 1", "fun f(): Int { try { return 1 } finally { println() } }"),
    pair!("misc: a string template changes", "fun f(a: Int) = \"a\"", "fun f(a: Int) = \"a$a\""),
    pair!("misc: a when over a string is added", "fun f(s: String) = 1", "fun f(s: String) = when (s) { \"a\" -> 1; \"b\" -> 2; else -> 3 }"),
    pair!("misc: a when over an enum in a class is added", "enum class E { A, B }\nclass C(val e: E) { fun f() = 1 }", "enum class E { A, B }\nclass C(val e: E) { fun f() = when (e) { E.A -> 1; E.B -> 2 } }"),
    pair!("misc: a throws is added", "class C { fun f() = 1 }", "class C { @Throws(java.io.IOException::class) fun f() = 1 }"),
];
