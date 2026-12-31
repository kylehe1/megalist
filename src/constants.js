// Each category's color is the CSS variable with the same name, in styles/tokens.css.
export const CATEGORIES = ['shonen', 'romance', 'story', 'movies'];

// In the order they are listed: what I'm watching now comes first.
export const PROGRESS = ['in progress', 'planned', 'finished', 'unreleased'];

// 'in progress' is shown as the shorter "watching".
export const progressLabel = (progress) => (progress === 'in progress' ? 'watching' : progress);

// About the show itself. '' means unknown.
export const SERIES = ['ongoing', 'ended', 'unlikely'];
