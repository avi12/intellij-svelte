//! A component's `<style>` reaches only that component's elements: every compound of its selectors
//! asks for the file's scope class (`svelte-<hash>`), except what `:global` escapes, as Svelte does.

// The base the hash is written in, as `hash.toString(36)`.
const HASH_BASE: u32 = 36;
const HASH_RADIX: u64 = 36;
const HASH_SEED: u64 = 5381;
const HASH_MULTIPLIER: u64 = 33;
const HASH_MODULUS: u64 = 1 << 32;

/// The scope class of a file: `svelte-` and a hash of its path, as the build names it.
pub fn scope_class_of(file: &str) -> String {
    let mut hash = HASH_SEED;
    for character in file.replace('\\', "/").chars() {
        hash = (hash * HASH_MULTIPLIER + u64::from(u32::from(character))) % HASH_MODULUS;
    }

    let mut digits = Vec::new();
    loop {
        let digit = u32::try_from(hash % HASH_RADIX)
            .ok()
            .and_then(|value| char::from_digit(value, HASH_BASE));
        digits.push(digit.unwrap_or('0'));
        hash /= HASH_RADIX;
        let is_done = hash == 0;
        if is_done {
            break;
        }
    }

    let written: String = digits.into_iter().rev().collect();
    format!("svelte-{written}")
}
