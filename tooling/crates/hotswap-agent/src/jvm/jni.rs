//! The JNI calls the agent makes, on a thread attached to the JVM. Every reference made here is a
//! local one, freed with the frame `Jvm::swap` pushes.

use std::ffi::{c_void, CStr, CString};
use std::ptr;

use jni_sys::{jclass, jint, jobject, jvalue, JNIEnv, JNINativeInterface__1_6, JavaVM, JNI_OK};

/// How many local references a swap's frame holds before the JVM grows it.
const LOCAL_FRAME: jint = 64;

/// The JNI environment of the current thread.
#[derive(Clone, Copy)]
pub(crate) struct Jni {
    env: *mut JNIEnv,
}

/// The outcome of defining a class.
pub(crate) enum Definition {
    Defined,
    /// It needs a class that is not defined yet; the text is what is missing.
    Missing(String),
    /// It failed for another reason, such as a class the loader read meanwhile.
    Failed,
}

fn text(name: &str) -> Result<CString, String> {
    CString::new(name).map_err(|error| error.to_string())
}

impl Jni {
    /// Attaches the current thread to the JVM as a daemon, which no exit waits for; a thread
    /// attached already gets its environment back.
    pub(crate) fn attach(java_vm: *mut JavaVM) -> Result<Self, String> {
        let mut env: *mut c_void = ptr::null_mut();
        // SAFETY: `java_vm` is the JVM `Agent_OnLoad` was given, which lives as long as the process.
        let status = unsafe {
            ((**java_vm).v1_4.AttachCurrentThreadAsDaemon)(java_vm, &raw mut env, ptr::null_mut())
        };
        let is_attached = status == JNI_OK && !env.is_null();
        if !is_attached {
            return Err(format!("could not attach to the JVM ({status})"));
        }
        Ok(Self { env: env.cast() })
    }

    fn api(&self) -> &JNINativeInterface__1_6 {
        // SAFETY: an attached thread's environment points at the JVM's function table, which has
        // every function of JNI 1.6.
        unsafe { &(**self.env).v1_6 }
    }

    /// Takes the pending exception, if any, cleared.
    fn take_exception(self) -> Option<jobject> {
        // SAFETY: a valid environment.
        let thrown = unsafe { (self.api().ExceptionOccurred)(self.env) };
        if thrown.is_null() {
            return None;
        }
        // SAFETY: a valid environment.
        unsafe { (self.api().ExceptionClear)(self.env) };
        Some(thrown)
    }

    /// Fails with the pending exception's text, cleared.
    fn checked<T>(self, value: T) -> Result<T, String> {
        let Some(thrown) = self.take_exception() else {
            return Ok(value);
        };
        Err(self.describe(thrown))
    }

    fn describe(self, object: jobject) -> String {
        self.to_text(object)
            .unwrap_or_else(|_| "an exception".to_owned())
    }

    pub(crate) fn push_frame(self) -> Result<(), String> {
        // SAFETY: a valid environment.
        let status = unsafe { (self.api().PushLocalFrame)(self.env, LOCAL_FRAME) };
        self.checked(()).and_then(|()| {
            let is_pushed = status == JNI_OK;
            if is_pushed {
                return Ok(());
            }
            Err("no room for local references".to_owned())
        })
    }

    pub(crate) fn pop_frame(self) {
        // SAFETY: called once for each successful `push_frame`.
        unsafe { (self.api().PopLocalFrame)(self.env, ptr::null_mut()) };
    }

    pub(crate) fn delete_local(self, object: jobject) {
        if object.is_null() {
            return;
        }
        // SAFETY: a local reference of this thread, not used after.
        unsafe { (self.api().DeleteLocalRef)(self.env, object) };
    }

    pub(crate) fn is_same(self, first: jobject, second: jobject) -> bool {
        // SAFETY: valid references.
        unsafe { (self.api().IsSameObject)(self.env, first, second) }
    }

    pub(crate) fn find_class(self, name: &str) -> Result<jclass, String> {
        let name = text(name)?;
        // SAFETY: `name` ends with a zero.
        let found = unsafe { (self.api().FindClass)(self.env, name.as_ptr()) };
        self.checked(found)
    }

    pub(crate) fn string(self, value: &str) -> Result<jobject, String> {
        let value = text(value)?;
        // SAFETY: `value` ends with a zero.
        let made = unsafe { (self.api().NewStringUTF)(self.env, value.as_ptr()) };
        self.checked(made)
    }

    fn read_string(self, string: jobject) -> Option<String> {
        if string.is_null() {
            return None;
        }
        // SAFETY: `string` is a `java.lang.String`.
        let chars = unsafe { (self.api().GetStringUTFChars)(self.env, string, ptr::null_mut()) };
        if chars.is_null() {
            return None;
        }
        // SAFETY: the JVM returns modified UTF-8 that ends with a zero.
        let copied = unsafe { CStr::from_ptr(chars) }
            .to_string_lossy()
            .into_owned();
        // SAFETY: given back once.
        unsafe { (self.api().ReleaseStringUTFChars)(self.env, string, chars) };
        Some(copied)
    }

    /// An object's `toString()`.
    pub(crate) fn to_text(self, object: jobject) -> Result<String, String> {
        let string = self.call_object(object, ("toString", "()Ljava/lang/String;"), &[])?;
        let read = self.read_string(string).unwrap_or_default();
        self.delete_local(string);
        Ok(read)
    }

    fn method(
        self,
        object: jobject,
        (name, signature): (&str, &str),
    ) -> Result<jni_sys::jmethodID, String> {
        if object.is_null() {
            return Err(format!("{name} called on null"));
        }
        let (name, signature) = (text(name)?, text(signature)?);
        // SAFETY: a valid object.
        let class = unsafe { (self.api().GetObjectClass)(self.env, object) };
        // SAFETY: both strings end with a zero.
        let method =
            unsafe { (self.api().GetMethodID)(self.env, class, name.as_ptr(), signature.as_ptr()) };
        self.delete_local(class);
        self.checked(method)
    }

    /// Calls an instance method that returns an object; no access check applies, as in JNI.
    pub(crate) fn call_object(
        self,
        object: jobject,
        method: (&str, &str),
        arguments: &[jvalue],
    ) -> Result<jobject, String> {
        let id = self.method(object, method)?;
        // SAFETY: the arguments match the signature the method was found by.
        let answer =
            unsafe { (self.api().CallObjectMethodA)(self.env, object, id, arguments.as_ptr()) };
        self.checked(answer)
    }

    pub(crate) fn call_int(
        self,
        object: jobject,
        method: (&str, &str),
        arguments: &[jvalue],
    ) -> Result<jint, String> {
        let id = self.method(object, method)?;
        // SAFETY: as for `call_object`.
        let answer =
            unsafe { (self.api().CallIntMethodA)(self.env, object, id, arguments.as_ptr()) };
        self.checked(answer)
    }

    pub(crate) fn call_boolean(
        self,
        object: jobject,
        method: (&str, &str),
        arguments: &[jvalue],
    ) -> Result<bool, String> {
        let id = self.method(object, method)?;
        // SAFETY: as for `call_object`.
        let answer =
            unsafe { (self.api().CallBooleanMethodA)(self.env, object, id, arguments.as_ptr()) };
        self.checked(answer)
    }

    pub(crate) fn call_void(
        self,
        object: jobject,
        method: (&str, &str),
        arguments: &[jvalue],
    ) -> Result<(), String> {
        let id = self.method(object, method)?;
        // SAFETY: as for `call_object`.
        unsafe { (self.api().CallVoidMethodA)(self.env, object, id, arguments.as_ptr()) };
        self.checked(())
    }

    /// Makes an object with a constructor of a class.
    pub(crate) fn new_object(
        self,
        class: &str,
        signature: &str,
        arguments: &[jvalue],
    ) -> Result<jobject, String> {
        let class = self.find_class(class)?;
        let (name, signature) = (text("<init>")?, text(signature)?);
        // SAFETY: both strings end with a zero.
        let constructor =
            unsafe { (self.api().GetMethodID)(self.env, class, name.as_ptr(), signature.as_ptr()) };
        let constructor = self.checked(constructor)?;
        // SAFETY: the arguments match the signature.
        let made =
            unsafe { (self.api().NewObjectA)(self.env, class, constructor, arguments.as_ptr()) };
        self.delete_local(class);
        self.checked(made)
    }

    /// Defines a class into a loader.
    pub(crate) fn define_class(
        self,
        name: &str,
        loader: jobject,
        bytes: &[u8],
    ) -> Result<Definition, String> {
        let name = text(name)?;
        let length = jint::try_from(bytes.len()).map_err(|error| error.to_string())?;
        // SAFETY: `name` ends with a zero; the bytes outlive the call.
        let class = unsafe {
            (self.api().DefineClass)(
                self.env,
                name.as_ptr(),
                loader,
                bytes.as_ptr().cast(),
                length,
            )
        };
        let Some(thrown) = self.take_exception() else {
            self.delete_local(class);
            return Ok(Definition::Defined);
        };
        let missing = self.find_class("java/lang/NoClassDefFoundError")?;
        // SAFETY: valid references.
        let is_missing = unsafe { (self.api().IsInstanceOf)(self.env, thrown, missing) };
        self.delete_local(missing);
        if !is_missing {
            self.delete_local(thrown);
            return Ok(Definition::Failed);
        }
        let said = self.describe(thrown);
        self.delete_local(thrown);
        Ok(Definition::Missing(said))
    }
}

/// An object as a call's argument.
pub(crate) fn object(value: jobject) -> jvalue {
    jvalue { l: value }
}

/// An int as a call's argument.
pub(crate) fn int(value: jint) -> jvalue {
    jvalue { i: value }
}
