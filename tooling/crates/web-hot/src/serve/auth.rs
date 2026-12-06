//! The token a server open to other machines asks of every request.

use std::fmt;

use constant_time_eq::constant_time_eq;

use crate::error::{Error, Result};

/// The cookie that keeps the token for the requests a page makes by itself: its modules, its
/// event stream and its reports.
pub(crate) const COOKIE: &str = "web-hot-token";
/// The header a tool sends the token in, beside `Authorization: Bearer`.
pub(crate) const HEADER: &str = "X-Web-Hot-Token";
const QUERY_KEY: &str = "token=";
const BEARER: &str = "Bearer ";
const GENERATED_BYTES: usize = 16;
/// A token is written in hexadecimal, one digit per half byte.
const HEX_RADIX: u32 = 16;
const NIBBLE_BITS: u8 = 4;
const LOW_NIBBLE: u8 = 0xf;

/// Where a request carried the token.
#[derive(Debug, Clone, Copy, Default)]
pub(crate) struct Presented<'a> {
    /// The `Authorization` header.
    pub(crate) authorization: Option<&'a str>,
    /// The `X-Web-Hot-Token` header.
    pub(crate) header: Option<&'a str>,
    /// The `Cookie` header.
    pub(crate) cookie: Option<&'a str>,
    /// The query of the URL.
    pub(crate) query: &'a str,
}

/// What a right token earned.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Grant {
    /// The browser already holds the cookie.
    Kept,
    /// The token came another way: the answer sets the cookie, so the page's own requests pass.
    SetCookie,
}

/// The token of one server.
pub(crate) struct Access {
    token: String,
}

impl fmt::Debug for Access {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str("Access(..)")
    }
}

fn is_safe(token: &str) -> bool {
    let is_plain = |found: char| found.is_ascii_alphanumeric() || "-._~".contains(found);
    !token.is_empty() && token.chars().all(is_plain)
}

impl Access {
    /// The token given, or a random one. A given token must be plain enough for a URL and a cookie.
    pub(crate) fn new(given: Option<String>) -> Result<Self> {
        let Some(token) = given else {
            return Self::random();
        };
        if !is_safe(&token) {
            return Err(Error::Usage(
                "--token takes letters, digits and - . _ ~ only".to_owned(),
            ));
        }
        Ok(Self { token })
    }

    fn random() -> Result<Self> {
        let mut bytes = [0_u8; GENERATED_BYTES];
        getrandom::fill(&mut bytes).map_err(|_| Error::Stopped("the random source"))?;
        let digit = |nibble: u8| char::from_digit(u32::from(nibble), HEX_RADIX).unwrap_or('0');
        let token = bytes
            .iter()
            .flat_map(|byte| [digit(byte >> NIBBLE_BITS), digit(byte & LOW_NIBBLE)])
            .collect();
        Ok(Self { token })
    }

    /// What the requests must carry.
    pub(crate) fn token(&self) -> &str {
        &self.token
    }

    fn matches(&self, presented: &str) -> bool {
        constant_time_eq(presented.as_bytes(), self.token.as_bytes())
    }

    /// Whether the request carries the token, and how.
    pub(crate) fn check(&self, presented: &Presented<'_>) -> Option<Grant> {
        let from_jar = presented.cookie.and_then(|cookies| {
            cookies
                .split(';')
                .find_map(|part| part.trim().strip_prefix(COOKIE)?.strip_prefix('='))
        });
        let others = [
            presented
                .authorization
                .and_then(|value| value.strip_prefix(BEARER)),
            presented.header,
            presented
                .query
                .split('&')
                .find_map(|part| part.strip_prefix(QUERY_KEY)),
        ];
        // Every place is compared, so the time says nothing of which one was right
        let is_other = others
            .into_iter()
            .flatten()
            .fold(false, |found, value| self.matches(value) | found);
        let is_cookie = from_jar.is_some_and(|value| self.matches(value));
        if is_other {
            return Some(Grant::SetCookie);
        }
        is_cookie.then_some(Grant::Kept)
    }

    /// The `Set-Cookie` value that keeps the token.
    pub(crate) fn cookie(&self) -> String {
        format!("{COOKIE}={}; Path=/; HttpOnly; SameSite=Strict", self.token)
    }
}

#[cfg(test)]
mod tests {
    use crate::serve::auth::{Access, Grant, Presented};

    fn access() -> Access {
        Access::new(Some("secret".to_owned())).unwrap()
    }

    #[test]
    fn nothing_or_a_wrong_token_is_refused() {
        let access = access();
        assert_eq!(access.check(&Presented::default()), None);
        let wrong = Presented {
            authorization: Some("Bearer secreT"),
            header: Some("secre"),
            cookie: Some("web-hot-token=nope; other=secret"),
            query: "path=a&token=secret2",
        };
        assert_eq!(access.check(&wrong), None);
        let unprefixed = Presented {
            authorization: Some("secret"),
            ..Presented::default()
        };
        assert_eq!(access.check(&unprefixed), None);
    }

    #[test]
    fn the_token_is_taken_from_each_place() {
        let access = access();
        let judge = |presented: Presented<'_>| access.check(&presented);
        let query = Presented {
            query: "path=a&token=secret",
            ..Presented::default()
        };
        assert_eq!(judge(query), Some(Grant::SetCookie));
        let bearer = Presented {
            authorization: Some("Bearer secret"),
            ..Presented::default()
        };
        assert_eq!(judge(bearer), Some(Grant::SetCookie));
        let header = Presented {
            header: Some("secret"),
            ..Presented::default()
        };
        assert_eq!(judge(header), Some(Grant::SetCookie));
        let cookie = Presented {
            cookie: Some("a=b; web-hot-token=secret"),
            ..Presented::default()
        };
        assert_eq!(judge(cookie), Some(Grant::Kept));
    }

    #[test]
    fn a_token_is_generated_and_a_given_one_must_be_plain() {
        let first = Access::new(None).unwrap();
        let second = Access::new(None).unwrap();
        assert_eq!(first.token().len(), 32);
        assert_ne!(first.token(), second.token());
        assert!(Access::new(Some("a;b".to_owned())).is_err());
        assert!(Access::new(Some(String::new())).is_err());
    }
}
