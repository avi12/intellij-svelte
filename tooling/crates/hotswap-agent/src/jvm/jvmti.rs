//! The few JVM Tool Interface functions the agent calls, by their place in the function table
//! (`jvmti.h`, `jvmtiInterface_1_`).

use std::ffi::{c_char, c_void, CStr, CString};
use std::ptr;

use jni_sys::{jboolean, jclass, jint, jobject, JavaVM, JNI_OK};

/// The interface version asked for: 1.2 has every function used here.
const VERSION: jint = 0x3001_0200;
const NONE: jint = 0;
/// `can_redefine_classes`, the tenth bit of `jvmtiCapabilities`.
const CAN_REDEFINE_CLASSES: u32 = 1 << 9;

/// The functions' zero-based places in the table.
mod slot {
    pub(super) const IS_MODIFIABLE_CLASS: usize = 44;
    pub(super) const DEALLOCATE: usize = 46;
    pub(super) const GET_CLASS_SIGNATURE: usize = 47;
    pub(super) const GET_CLASS_LOADER: usize = 56;
    pub(super) const GET_LOADED_CLASSES: usize = 77;
    pub(super) const REDEFINE_CLASSES: usize = 86;
    pub(super) const GET_ERROR_NAME: usize = 127;
    pub(super) const GET_SYSTEM_PROPERTY: usize = 130;
    pub(super) const ADD_CAPABILITIES: usize = 141;
}

#[repr(C)]
struct Capabilities {
    bits: [u32; 4],
}

#[repr(C)]
struct ClassDefinition {
    class: jclass,
    byte_count: jint,
    bytes: *const u8,
}

type Env = *mut *const *const c_void;

/// An environment of the JVM Tool Interface. Its functions may be called from any thread the JVM
/// knows, and the environment lives as long as the JVM.
#[derive(Clone, Copy)]
pub(crate) struct Jvmti {
    env: Env,
}

// SAFETY: a JVM TI environment is valid for the life of the JVM and safe to use from any thread
// attached to it (JVM TI specification, "Environments"); the agent calls the JNI-touching ones only
// from attached threads.
unsafe impl Send for Jvmti {}
// SAFETY: as for `Send`: the environment holds no state the agent mutates.
unsafe impl Sync for Jvmti {}

impl Jvmti {
    /// The environment of a JVM, from `Agent_OnLoad`.
    pub(crate) fn from_vm(java_vm: *mut JavaVM) -> Option<Self> {
        let mut env: *mut c_void = ptr::null_mut();
        // SAFETY: `java_vm` is the JVM `Agent_OnLoad` was given; `GetEnv` writes one pointer.
        let status = unsafe { ((**java_vm).v1_4.GetEnv)(java_vm, &raw mut env, VERSION) };
        (status == JNI_OK && !env.is_null()).then(|| Self { env: env.cast() })
    }

    /// The function at a slot, typed by the caller.
    ///
    /// # Safety
    /// `F` must be the function pointer type `jvmti.h` declares at that slot.
    unsafe fn function<F: Copy>(self, slot: usize) -> Option<F> {
        // SAFETY: the environment points at the JVM's function table, which has more than
        // `AddCapabilities + 1` entries.
        let entry = unsafe { *(*self.env).add(slot) };
        if entry.is_null() {
            return None;
        }
        // SAFETY: the caller names the type of the entry; function and data pointers are the
        // same size on every platform a JVM runs on.
        Some(unsafe { std::mem::transmute_copy::<*const c_void, F>(&entry) })
    }

    fn deallocate(self, memory: *mut c_void) {
        type Deallocate = unsafe extern "system" fn(Env, *mut c_void) -> jint;
        // SAFETY: the type is `Deallocate`'s.
        let Some(deallocate) = (unsafe { self.function::<Deallocate>(slot::DEALLOCATE) }) else {
            return;
        };
        // SAFETY: the memory was allocated by this environment.
        unsafe { deallocate(self.env, memory) };
    }

    /// A string this environment allocated, copied and given back.
    fn take_string(self, text: *mut c_char) -> Option<String> {
        if text.is_null() {
            return None;
        }
        // SAFETY: the environment returns modified UTF-8 that ends with a zero.
        let copied = unsafe { CStr::from_ptr(text) }
            .to_string_lossy()
            .into_owned();
        self.deallocate(text.cast());
        Some(copied)
    }

    /// Asks for class redefinition, answering whether the JVM gives it. It never turns on
    /// enhanced class redefinition, which has crashed the IDE.
    pub(crate) fn add_redefinition(self) -> bool {
        type Add = unsafe extern "system" fn(Env, *const Capabilities) -> jint;
        let wanted = Capabilities {
            bits: [CAN_REDEFINE_CLASSES, 0, 0, 0],
        };
        // SAFETY: the type is `AddCapabilities`'s.
        let Some(add) = (unsafe { self.function::<Add>(slot::ADD_CAPABILITIES) }) else {
            return false;
        };
        // SAFETY: `wanted` outlives the call.
        unsafe { add(self.env, &raw const wanted) == NONE }
    }

    /// A system property, as the command line set it during `Agent_OnLoad`.
    pub(crate) fn system_property(self, name: &str) -> Option<String> {
        type Get = unsafe extern "system" fn(Env, *const c_char, *mut *mut c_char) -> jint;
        let name = CString::new(name).ok()?;
        // SAFETY: the type is `GetSystemProperty`'s.
        let get = unsafe { self.function::<Get>(slot::GET_SYSTEM_PROPERTY) }?;
        let mut value = ptr::null_mut();
        // SAFETY: `name` ends with a zero; the JVM writes one pointer.
        let status = unsafe { get(self.env, name.as_ptr(), &raw mut value) };
        let is_failed = status != NONE;
        if is_failed {
            return None;
        }
        self.take_string(value)
    }

    fn error_name(self, error: jint) -> String {
        type Name = unsafe extern "system" fn(Env, jint, *mut *mut c_char) -> jint;
        let mut name = ptr::null_mut();
        // SAFETY: the type is `GetErrorName`'s.
        let named = unsafe { self.function::<Name>(slot::GET_ERROR_NAME) }
            // SAFETY: the JVM writes one pointer.
            .filter(|get| unsafe { get(self.env, error, &raw mut name) } == NONE)
            .and_then(|_| self.take_string(name));
        named.unwrap_or_else(|| format!("JVMTI error {error}"))
    }

    fn checked(self, status: jint) -> Result<(), String> {
        let is_done = status == NONE;
        if is_done {
            return Ok(());
        }
        Err(self.error_name(status))
    }

    /// Every loaded class, each a local reference of the calling thread.
    pub(crate) fn loaded_classes(self) -> Result<Vec<jclass>, String> {
        type Get = unsafe extern "system" fn(Env, *mut jint, *mut *mut jclass) -> jint;
        // SAFETY: the type is `GetLoadedClasses`'s.
        let get = unsafe { self.function::<Get>(slot::GET_LOADED_CLASSES) }
            .ok_or("no GetLoadedClasses")?;
        let mut count: jint = 0;
        let mut classes: *mut jclass = ptr::null_mut();
        // SAFETY: the JVM writes a count and an array it allocated.
        self.checked(unsafe { get(self.env, &raw mut count, &raw mut classes) })?;
        let length = usize::try_from(count).unwrap_or(0);
        let copied = if classes.is_null() {
            Vec::new()
        } else {
            // SAFETY: the array holds `count` classes.
            unsafe { std::slice::from_raw_parts(classes, length) }.to_vec()
        };
        self.deallocate(classes.cast());
        Ok(copied)
    }

    /// A class's internal name (`a/b/C`), from its signature (`La/b/C;`); none for an array or a
    /// primitive.
    pub(crate) fn class_name(self, class: jclass) -> Option<String> {
        type Get =
            unsafe extern "system" fn(Env, jclass, *mut *mut c_char, *mut *mut c_char) -> jint;
        // SAFETY: the type is `GetClassSignature`'s.
        let get = unsafe { self.function::<Get>(slot::GET_CLASS_SIGNATURE) }?;
        let mut signature = ptr::null_mut();
        // SAFETY: the JVM writes one pointer and skips the generic signature asked for with null.
        let status = unsafe { get(self.env, class, &raw mut signature, ptr::null_mut()) };
        let is_failed = status != NONE;
        if is_failed {
            return None;
        }
        let signature = self.take_string(signature)?;
        signature
            .strip_prefix('L')?
            .strip_suffix(';')
            .map(str::to_owned)
    }

    /// A class's loader, a local reference; null for the bootstrap loader.
    pub(crate) fn class_loader(self, class: jclass) -> Result<jobject, String> {
        type Get = unsafe extern "system" fn(Env, jclass, *mut jobject) -> jint;
        // SAFETY: the type is `GetClassLoader`'s.
        let get =
            unsafe { self.function::<Get>(slot::GET_CLASS_LOADER) }.ok_or("no GetClassLoader")?;
        let mut loader = ptr::null_mut();
        // SAFETY: the JVM writes one reference.
        self.checked(unsafe { get(self.env, class, &raw mut loader) })?;
        Ok(loader)
    }

    pub(crate) fn is_modifiable(self, class: jclass) -> bool {
        type Check = unsafe extern "system" fn(Env, jclass, *mut jboolean) -> jint;
        // SAFETY: the type is `IsModifiableClass`'s.
        let Some(check) = (unsafe { self.function::<Check>(slot::IS_MODIFIABLE_CLASS) }) else {
            return false;
        };
        let mut answer: jboolean = false;
        // SAFETY: the JVM writes one boolean.
        let status = unsafe { check(self.env, class, &raw mut answer) };
        status == NONE && answer
    }

    /// Redefines classes at once. Callers take turns (`Jvm::swap`).
    pub(crate) fn redefine(self, changed: &[(jclass, &[u8])]) -> Result<(), String> {
        type Redefine = unsafe extern "system" fn(Env, jint, *const ClassDefinition) -> jint;
        // SAFETY: the type is `RedefineClasses`'s.
        let redefine = unsafe { self.function::<Redefine>(slot::REDEFINE_CLASSES) }
            .ok_or("no RedefineClasses")?;
        let definitions = changed
            .iter()
            .map(|(class, bytes)| {
                let byte_count = jint::try_from(bytes.len()).map_err(|error| error.to_string())?;
                Ok(ClassDefinition {
                    class: *class,
                    byte_count,
                    bytes: bytes.as_ptr(),
                })
            })
            .collect::<Result<Vec<_>, String>>()?;
        let count = jint::try_from(definitions.len()).map_err(|error| error.to_string())?;
        // SAFETY: the definitions and the bytes they point at outlive the call.
        self.checked(unsafe { redefine(self.env, count, definitions.as_ptr()) })
    }
}
