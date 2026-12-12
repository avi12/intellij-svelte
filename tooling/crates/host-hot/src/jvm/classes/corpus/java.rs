//! Edits of Java files of the host, alone and beside Kotlin ones.

use crate::jvm::classes::corpus::cases::{live, Case, Outcome};

pub(super) const JAVA: &[Case] = &[
    live(
        "java: a method is added",
        &[("C.java", "public class C { public int f() { return 1; } }")],
        &[("C.java", "public class C { public int f() { return 1; } public int g() { return 2; } }")],
    ),
    live(
        "java: a private field is added",
        &[("C.java", "public class C { private int a = 1; public int f() { return a; } }")],
        &[("C.java", "public class C { private int a = 1; private String b = \"x\"; public int f() { return a + b.length(); } }")],
    ),
    live(
        "java: a private field is removed",
        &[("C.java", "public class C { private int a = 1; private int b = 2; public int f() { return a + b; } }")],
        &[("C.java", "public class C { private int a = 1; public int f() { return a; } }")],
    ),
    live(
        "java: a private static field is added",
        &[("C.java", "public class C { private static int a = 1; public int f() { return a; } }")],
        &[("C.java", "public class C { private static int a = 1; private static String b = \"x\"; public int f() { return a + b.length(); } }")],
    ),
    live(
        "java: a constructor is added",
        &[("C.java", "public class C { private final int a; public C(int a) { this.a = a; } public int f() { return a; } }")],
        &[("C.java", "public class C { private final int a; public C(int a) { this.a = a; } public C() { this(0); } public int f() { return a; } }")],
    ),
    live(
        "java: a field a constructor parameter gives is added",
        &[("C.java", "public class C { private final int a; public C(int a) { this.a = a; } public int f() { return a; } }")],
        &[("C.java", "public class C { private final int a; private final int b; public C(int a, int b) { this.a = a; this.b = b; } public int f() { return a + b; } }")],
    ),
    live(
        "java: a class is added",
        &[("C.java", "public class C { public int f() { return 1; } }")],
        &[("C.java", "public class C { public int f() { return new N().g(); } }"), ("N.java", "public class N { int g() { return 2; } }")],
    ),
    live(
        "java: an interface gains a default method",
        &[("I.java", "public interface I { int a(); }"), ("C.java", "public class C implements I { public int a() { return 1; } }")],
        &[("I.java", "public interface I { int a(); default int b() { return a() + 1; } }"), ("C.java", "public class C implements I { public int a() { return 1; } }")],
    ),
    live(
        "java: an enum gains a constant",
        &[("E.java", "public enum E { A, B }")],
        &[("E.java", "public enum E { A, B, C }")],
    ),
    live(
        "java: a lambda is added",
        &[("C.java", "public class C { public Runnable f() { return () -> {}; } }")],
        &[("C.java", "public class C { public Runnable f() { return () -> {}; } public java.util.function.Supplier<Integer> g() { return () -> 1; } }")],
    ),
    live(
        "java: a switch over an enum is added",
        &[("E.java", "public enum E { A, B }"), ("C.java", "public class C { public int f(E e) { return 1; } }")],
        &[("E.java", "public enum E { A, B }"), ("C.java", "public class C { public int f(E e) { switch (e) { case A: return 1; default: return 2; } } }")],
    ),
    Case {
        name: "java: an inner class is added",
        platform: &[],
        before: &[("C.java", "public class C { private int a = 1; }")],
        after: &[("C.java", "public class C { private int a = 1; class I { int f() { return a; } } }")],
        outcome: Outcome::Pending("NestMembers"),
    },
    live(
        "java: a record is added",
        &[("C.java", "public class C { public int f() { return 1; } }")],
        &[("C.java", "public class C { public int f() { return new R(1).a(); } record R(int a) {} }")],
    ),
    live(
        "mixed: Kotlin calls a Java method that is added",
        &[("J.java", "public class J { public static int f() { return 1; } }"), ("a.kt", "fun g() = J.f()")],
        &[("J.java", "public class J { public static int f() { return 1; } public static int h() { return 2; } }"), ("a.kt", "fun g() = J.f() + J.h()")],
    ),
    live(
        "mixed: a Java class extends a Kotlin class that gains a field",
        &[("a.kt", "open class K { private val a = 1\n fun f() = a }"), ("J.java", "public class J extends K { public int g() { return f(); } }")],
        &[("a.kt", "open class K { private val a = 1\n private val b = 2\n fun f() = a + b }"), ("J.java", "public class J extends K { public int g() { return f(); } }")],
    ),
    Case {
        name: "mixed: a non-private Java field is added and read from Kotlin",
        platform: &[],
        before: &[("J.java", "public class J { public int a = 1; }"), ("a.kt", "fun g(j: J) = j.a")],
        after: &[
            ("J.java", "public class J { public int a = 1; public int b = 2; }"),
            ("a.kt", "fun g(j: J) = j.a + j.b"),
        ],
        outcome: Outcome::Pending("adds field b"),
    },
];
