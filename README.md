# Kanji Dojo

A browser game where you defeat incoming kanji panels by drawing the kanji, one stroke at a time, in the right order.

In a world where technology keeps advancing and handwriting is needed less and less, why not learn to write kanji and remember how? Grab a stylus if you have one, but a finger or a mouse works just as fine. I believe writing kanji is a form of art, and a very cool, beautiful one.

I built this because I was forgetting how to write kanji by hand. I think many people in Japan feel the same when they have to write on paper, whether it is a note, a letter, or having to fill out a hard copy document in person: "How do you write that word in kanji again...?"

Draw the correct stroke order to write each kanji character as the incoming ball approaches! Learn and practice kanji, unlock all 30 of them, enjoy the music, and have fun. Don't let the ball reach the other side of the screen!

## How to play

1. Press **Start Training**.
2. Panels (balls) float across the top of the screen from right to left. Each one shows the kanji built up to the stroke you need to draw next. The current stroke is bold red, and later strokes are faint.
3. Draw that stroke in the square canvas at the bottom of the screen.
4. If the shape and position are right, the panel turns green and you move on to the next stroke. A wrong stroke flashes red and disappears.
5. Finish every stroke to unlock the kanji. If a panel you still need reaches the left wall, you lose a life.
6. You have 3 lives. The speed goes up every 5 kanji you finish.
7. Open the **Dictionary** to see the kanji you have unlocked. Your unlocks are saved in the browser between sessions.

Background music will start playing after your first click on anywhere on the page since browsers block sound until you interact with it. Once the music starts, it will play in loop. If you'd like to play the game without the music simply mute your computer.

## How to run it

The game loads its stroke data with `fetch`, so it must be served by a local web server. Double-clicking `index.html` will not work.

**Option 1: VS Code Live Server**
1. Open the project folder in VS Code.
2. Right-click or press ctrl+shift+p on `index.html` and choose **Open with Browser**.

**Option 2: Python**
1. Open a terminal in the project folder.
2. Run `python -m http.server`
3. Open `http://localhost:8000` in your browser.

## How the stroke recognizer works

The game checks one stroke at a time against the stroke it expects, so it never has to guess which kanji you drew.

1. **Capture.** Pointer events record the points of your stroke as you draw.
2. **Resample.** The stroke is replaced with 32 evenly spaced points along its path. Without this, a slow drawing and a fast drawing would look completely different.
3. **Normalize.** The points are shifted so their center is at the origin, then scaled (the same amount in x and y) so the longest side is 1. This makes the comparison ignore size and location.
4. **Compare shape.** The expected stroke comes from KanjiVG, sampled the same way (using the browser's `getPointAtLength`) and normalized the same way. The game averages the distance between matching points. A stroke drawn in the wrong direction gives a large distance, so direction is checked for free.
5. **Compare position.** Normalizing throws away where the stroke was drawn, so a separate check compares the stroke's center to the expected center, as a fraction of the canvas.
6. **Decide.** A stroke is accepted only if both the shape distance and the position distance are under their limits (`SHAPE_MAX` and `POS_MAX` in `kanji-game.js`).

## Features

- Stroke-by-stroke kanji practice with on-screen stroke prompts
- Lives, score, and levels that speed up as you progress
- Unlockable kanji with a dictionary page
- Progress saved in the browser (localStorage)
- Home, game, and dictionary screens with background images and calm background music

## Adding more kanji

1. Find the kanji's file in the [KanjiVG repository](https://github.com/KanjiVG/kanjivg) (the `kanji` folder).
2. The file name is the character's Unicode code in lowercase hex, padded to 5 digits. In the browser console, `"大".codePointAt(0).toString(16).padStart(5, "0")` gives `05927`, so the file is `05927.svg`. 
3. Save the file in the `kanjis` folder.
4. Add the character to `KANJI_LIST` near the top of `kanji-game.js`. Keep the list ordered from fewest to most strokes.
5. Refresh the page. If the console shows `Skipping`, the file name or folder is wrong.

Here is the easier method for picking, downloading kanji files: https://kanjiz.jp/fr/kanji-listing (Has fewer variety and access to kanji compared to kanjiVG. Please make sure to rename, edit the file so only its digits remain before adding it into the list.)

## Project structure

```
index.html        page structure (home, game, and dictionary screens)
style.css         styling and backgrounds
kanji-game.js     game logic and stroke recognizer
kanjis/           KanjiVG stroke files (one SVG per kanji)
Music/            background music
Background-images/  background pictures
```

## Known limitations

- The thresholds for accepting a stroke were tuned by hand, so some very short or very dense strokes may need a few tries.
- Strokes are checked one at a time, so the game does not recognize a whole character drawn freely.
- It needs a local server to run (see above).

## Ideas for the future

- Brush-style ink strokes and a paper-brush sound while drawing
- A challenge mode where a kanji slides across with no stroke hints
- Another challenge mode where incoming ball of a word/description with no hints, formed by combined kanjis (ex: "kaiju" as 怪獣)
- Fill in the blank mode with correct kanji
- Achievements, collectibles, rewards (like mojies) and boss kanjis
- A game mode where simply practicing the kanjis, and keep/download your written kanji to be proud of.
- Per-stroke tolerance settings for tricky kanji
- Adding a feature in the Dictionary, for each kanji with its meaning(s), furiganas, and okuriganas to learn how to actually use kanjis in writing.
- Dotted grid lines in "十" mark on the drawing canvas to aid in writing kanji.
- Improvements on the visuals (ex: the canvas be calligraphy scroll, changeable background images and bgm)
- and much more!

## Credits

- Stroke data: [KanjiVG](https://kanjivg.tagaini.net/).
- Music: "Japan Japanese Music" by GR0ZA, from Pixabay.
- Background images: Both images from Magnific by tawatchai07.
