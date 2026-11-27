# Ludus Krida

A typing game where the words are meteors and your keyboard is the only thing between them and the city.

## The name

*Ludus* is Latin for game, play, and also school. *Krīḍā* (क्रीडा) is Sanskrit for play or sport. A game that is secretly practice.

## Features

**Meteor storm**

- Words fall from the sky. Type the first letter to lock on to the lowest meteor starting with it, finish the word to fire the cannon.
- No two meteors on screen share a first letter, so a lock is never ambiguous.
- Wrong keys are rejected on the spot and break your combo.
- Combo multiplier: every five clean kills in a row adds x1. Hitting a meteor high in the sky earns a height bonus.
- Difficulty ramps every eight kills: faster falls, shorter gaps, longer words. Every third wave restores a shield.
- Live WPM, keystroke accuracy, wave and shields in the HUD.
- Arcade-style hall of fame with three-letter initials.

**Timed passage**

- The classic test: 30, 60 or 120 seconds on short, slightly odd stories.
- The clock starts on your first key. Per-character highlighting, backspace allowed.
- Net WPM (correct characters only) and keystroke accuracy, saved to a best-runs list.

Scores live in `localStorage`. If storage is blocked (private mode, strict settings), the game still runs and says the score is kept for this visit only.

Screen shake and particle bursts are toned down when `prefers-reduced-motion` is set. The game pauses itself when the tab loses focus.

## Run locally

```sh
open index.html
# or
python -m http.server 8000
```

Static files only, so it is GitHub Pages ready.

## Usage

| Key | Meteor storm |
| --- | --- |
| letters | lock on and type |
| Backspace | undo a letter; clearing the field drops the lock |
| Esc | drop the current target, or pause when nothing is locked |

A typical end-of-game card:

```
Score             4,830
Words destroyed      41
Best combo           x3
Speed            52 wpm
Accuracy            94%
Wave reached          6
```

And a timed-passage result:

```
71 wpm at 97% accuracy over 60 s. Fast and tidy.
```

## License

MIT, see [LICENSE](LICENSE).
