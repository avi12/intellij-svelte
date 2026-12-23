//! Media queries, asked of an environment and of `matchMedia`.

use style_engine::environment::Contrast;
use style_engine::environment::Environment;
use style_engine::environment::ForcedColors;
use style_engine::environment::Reduction;
use style_engine::media::match_media;
use style_engine::media::parse_media_query;
use style_engine::stylesheet::parse_stylesheet;

use crate::support::contains;
use crate::support::dark;
use crate::support::light;

const DOUBLE: f64 = 2.0;
const SCREEN_WIDTH: f64 = 1920.0;
const SCREEN_HEIGHT: f64 = 1080.0;
const NARROW: f64 = 300.0;
const TALL: f64 = 900.0;
const WIDE: f64 = 800.0;

fn asked(query: &str, environment: &Environment) -> bool {
    let parsed = parse_media_query(query).unwrap();
    parsed.matches(environment, &mut Vec::new())
}

fn sized(width: f64, height: f64) -> Environment {
    Environment {
        width,
        height,
        ..light()
    }
}

fn refusal(query: &str) -> String {
    parse_media_query(query).err().unwrap_or_default()
}

#[test]
fn scheme_size_reduced_motion_lists_and_what_is_not_supported() {
    let scheme = "(prefers-color-scheme: dark)";
    assert!(!asked(scheme, &light()));
    assert!(asked(scheme, &dark()));
    assert!(!asked("(max-width: 600px)", &light()));
    assert!(asked("(max-width: 600px)", &sized(400.0, 600.0)));
    let both =
        "screen and (min-width: 500px) and (max-height: 700px), (prefers-reduced-motion: reduce)";
    assert!(asked(both, &light()));
    assert!(!asked(both, &sized(WIDE, TALL)));
    let still = Environment {
        motion: Reduction::Reduce,
        ..sized(WIDE, TALL)
    };
    assert!(asked(both, &still));
    let range = "(400px <= width < 900px), (height > 700px)";
    assert!(asked(range, &light()));
    assert!(!asked(range, &sized(900.0, 600.0)));
    assert!(asked(range, &sized(900.0, 701.0)));
    contains(
        &refusal("(width <= 60vw)"),
        "compares a length such as 600px",
    );
    contains(
        &refusal("(forced-hover: none)"),
        "\"forced-hover\" is not supported",
    );
}

#[test]
fn every_feature_the_ide_answers_with_range_notation_and_or_not() {
    assert!(asked("(orientation: landscape)", &light()));
    assert!(asked("(orientation: portrait)", &sized(NARROW, 600.0)));
    assert!(asked(
        "(orientation: landscape) and (aspect-ratio > 1)",
        &light()
    ));
    let scaled = Environment {
        scale: DOUBLE,
        ..light()
    };
    assert!(asked("(min-resolution: 2dppx)", &scaled));
    let contrasted = Environment {
        contrast: Contrast::More,
        ..light()
    };
    assert!(asked("(prefers-contrast: more)", &contrasted));
    let forced = Environment {
        forced_colors: ForcedColors::Active,
        ..light()
    };
    assert!(asked("(forced-colors: active)", &forced));
    for query in [
        "(aspect-ratio > 1)",
        "(-webkit-device-pixel-ratio: 1)",
        "(hover: hover) and (pointer: fine) and (any-hover: hover) and (any-pointer: fine)",
        "(color) and (min-color: 8) and (monochrome: 0) and (color-gamut: srgb)",
        "(scripting: enabled) and (update: fast) and (display-mode: standalone)",
        "not ((width < 500px) or (height < 500px))",
        "not print and (width > 100px)",
    ] {
        assert!(asked(query, &light()), "{query}");
    }

    for query in [
        "(resolution >= 192dpi)",
        "(prefers-reduced-transparency: reduce)",
        "print",
    ] {
        assert!(!asked(query, &light()), "{query}");
    }

    contains(
        &refusal("(width > 1px) and (height > 1px) or (hover)"),
        "mixes \"and\" and \"or\"",
    );
    contains(
        &refusal("(orientation: square)"),
        "orientation takes portrait, landscape, not \"square\"",
    );
}

#[test]
fn match_media_has_no_size_and_never_matches_what_it_cannot_read() {
    let matches = |query: &str, is_dark| match_media(query, is_dark, None).0;
    assert!(matches("(prefers-color-scheme: dark)", true));
    assert!(!matches("(prefers-color-scheme: dark)", false));
    assert!(!matches("(min-width: 1px)", false));
    assert!(!matches("(max-width: 1px)", false));
    assert!(!matches("(inverted-colors: inverted)", false));
}

#[test]
fn the_rest_of_the_webs_features_are_answered() {
    for query in [
        "(grid: 0) and (inverted-colors: none) and (overflow-block: none)",
        "(dynamic-range: standard) and (video-dynamic-range: standard)",
        "(device-posture: continuous) and (horizontal-viewport-segments: 1)",
        "(vertical-viewport-segments = 1) and (not (color-gamut: p3))",
        "(-webkit-min-device-pixel-ratio: 1) and (-webkit-max-device-pixel-ratio: 1.5)",
        "not (-webkit-transform-3d)",
        "not (display-mode: picture-in-picture)",
        "(min-width: calc(10px * 3 + 1em))",
        "only screen and (min-width: 1px)",
        "",
        "(width: nonsense), (min-width: 1px)",
    ] {
        assert!(asked(query, &light()), "{query}");
    }

    let screen = Environment {
        screen_width: SCREEN_WIDTH,
        screen_height: SCREEN_HEIGHT,
        ..light()
    };
    let wide =
        "(device-width: 1920px) and (max-device-height: 1080px) and (device-aspect-ratio: 16/9)";
    assert!(asked(wide, &screen));
    assert!(!asked("(prefers-reduced-motion)", &light()));
    assert!(!asked("(grid)", &light()));
    contains(&refusal("(min-width)"), "needs a value");
    contains(&refusal("(hover: yes)"), "hover takes none, hover");
    contains(
        &refusal("(width) and not (height)"),
        "parentheses of its own",
    );
}

#[test]
fn custom_media_names_a_query_for_the_rules_after_it() {
    let css = "@custom-media --narrow (width < 500px);
        @custom-media --calm (prefers-reduced-motion: reduce), (--narrow);
        @media (--calm) { .a { gap: 1px } }
        @media not (--narrow) { .a { gap: 2px } }
        @media (--none) { .a { gap: 3px } }";
    let sheet = parse_stylesheet(css, "a.css", None);
    let is_active: Vec<bool> = sheet
        .rules
        .iter()
        .map(|rule| rule.media[0].matches(&sized(NARROW, TALL), &mut Vec::new()))
        .collect();
    assert_eq!(is_active, [true, false]);
    contains(&sheet.problems.join(""), "names \"--none\"");
}
