//! Where the seconds of a Kotlin edit go, printed as one line after the build.

use std::fmt::Write as _;
use std::time::Duration;

/// The folder under `host/` where the Kotlin build report of a run is written.
pub(crate) const KOTLIN_REPORT_FOLDER: &str = "build/reports/kotlin-build";

/// The time each phase of applying a Kotlin edit took.
#[derive(Debug, Clone, Copy)]
pub(crate) struct Phases {
    /// Detecting the edit and preparing the host project; unknown when the caller did not time it.
    pub(crate) prepare: Option<Duration>,
    /// The Gradle task that builds the jar, with its name.
    pub(crate) gradle: (&'static str, Duration),
    /// Rewriting the classes and swapping them into the IDE.
    pub(crate) rewrite_and_swap: Duration,
}

fn seconds(duration: Duration) -> String {
    format!("{:.1} s", duration.as_secs_f64())
}

impl Phases {
    /// One line: every phase and the total.
    pub(crate) fn breakdown(&self) -> String {
        let (task, gradle) = self.gradle;
        let mut line = String::from("  Kotlin apply:");
        if let Some(prepare) = self.prepare {
            let _ = write!(line, " prepare {},", seconds(prepare));
        }
        let total = self.prepare.unwrap_or_default() + gradle + self.rewrite_and_swap;
        let _ = write!(
            line,
            " gradle {task} {}, rewrite and swap {}, total {}",
            seconds(gradle),
            seconds(self.rewrite_and_swap),
            seconds(total),
        );
        line
    }

    /// The line that says where Gradle's own Kotlin report is.
    pub(crate) fn report_line(host_directory: &std::path::Path) -> String {
        format!(
            "  Kotlin build report: {}",
            host_directory.join(KOTLIN_REPORT_FOLDER).display()
        )
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const fn secs(tenths: u64) -> Duration {
        Duration::from_millis(tenths * 100)
    }

    #[test]
    fn the_line_names_every_phase_and_adds_them_up() {
        let phases = Phases {
            prepare: Some(secs(4)),
            gradle: ("composedJar", secs(123)),
            rewrite_and_swap: secs(11),
        };
        assert_eq!(
            phases.breakdown(),
            "  Kotlin apply: prepare 0.4 s, gradle composedJar 12.3 s, rewrite and swap 1.1 s, total 13.8 s"
        );
    }

    #[test]
    fn an_untimed_prepare_is_left_out() {
        let phases = Phases {
            prepare: None,
            gradle: ("composedJar", secs(20)),
            rewrite_and_swap: secs(5),
        };
        assert_eq!(
            phases.breakdown(),
            "  Kotlin apply: gradle composedJar 2.0 s, rewrite and swap 0.5 s, total 2.5 s"
        );
    }

    #[test]
    fn the_report_line_points_into_the_host_project() {
        let line = Phases::report_line(std::path::Path::new("host"));
        assert!(line.starts_with("  Kotlin build report: host"));
        assert!(line.ends_with("kotlin-build"));
    }
}
