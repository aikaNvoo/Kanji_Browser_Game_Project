/* 
Author: Aika Voo
Major: Computer Science
Creation date: Dec 5, 2026
Due date: Dec 28, 2026
Filename: kanji-game.js
Purpose: Browser game for practicing kanji stroke order. Balls float across the screen,
         each showing the next stroke to draw. The player draws it on the canvas, and the
         game checks the stroke's shape and position against the expected stroke. Tracks
         lives, levels, and score, and unlocks kanji in a dictionary as they are finished.
Resources: KanjiVG (stroke data for each kanji, https://kanjivg.tagaini.net/)
*/

"use strict";  // to catch mistakes in code

// Variables, constants, structs
const canvas = document.getElementById("drawingCanvas"); 
const gameCanvas = document.getElementById("gameCanvas");  // the wide canvas where the balls float
const gameContext = gameCanvas.getContext("2d");
canvas.width = 150;
canvas.height = 150;   // change these whenever you want a different size

const points = [];     // trail of points, for recording the n points; for comparing drawn kanji to reference
const N = 32;          // how many points every stroke gets resampled to
const KVG_SIZE = 109;    // KanjiVG draws every kanji inside a 109 by 109 box, so we need this number to resize them
const SHAPE_MAX = 0.25;  // how different the shape is allowed to be, smaller = pickier (just a guess, tune it later)
const POS_MAX = 0.25;    // how far off the position is allowed to be, as a fraction of the canvas (also a guess)

let KANJI_LIST = ["一", "十", "人", "二", "三", "川", "山", "大", "小", 
                  "上", "下", "日", "木", "火", "月", "田", "凸", "凹", 
                  "凌", "飲", "愛", "漢", "傑", "擁"];  // easy (few strokes) to harder, only the ones whose svg files load will stay in the list // easy (few strokes) to harder, only the ones whose svg files load will stay in the list
const kanjiLibrary = {};   // all loaded kanji, looked up by the character, ex: kanjiLibrary["二"]
let kanjiNum = 0;          // which kanji in KANJI_LIST we are on right now (0 = the first one)
const KANJI_PER_LEVEL = 5;  // how many kanji you finish before the level goes up
let kanjiDone = 0;          // how many kanji finished this game

let lives = 3;             // how many misses are allowed
let level = 1;             // goes up each time you finish the whole list
let gameState = "paused";  // "paused" (on a menu), "playing", or "gameover"
let flashFrames = 0;       // frames left to show the red flash after a wrong stroke, 0 = no flash

const balls = [];         // every ball on screen, including cleared ones that are still floating away

// Ball and game strip settings
const GAME_HEIGHT = 200;   // how tall the see-through strip is where the balls float (pixels)
const BALL_RADIUS = 60;    // how big each ball is (pixels)
const BALL_SPACING = 220;  // gap between one ball and the next, measured center to center (pixels)
const BASE_SPEED = 2.5;    // how fast balls move on level 1, in pixels per frame (bigger = faster)
const SPEED_UP = 0.4;      // how much faster balls get each level
let nextSpawnStroke = 0;   // which stroke's ball gets sent in next (0 = first stroke)

// Background music settings
const bgm = document.getElementById("bgm");  // the background music
bgm.volume = 0.5;                            // 0 = silent, 1 = full volume, a bit quiet is nicer
let musicWanted = false;  // becomes true after the player's first click, so we know the music should be on


// Makes the ball strip as wide as the browser window, from the left wall to the right wall
function resizeGameCanvas() {
    gameCanvas.width = window.innerWidth;     // the drawing size
    gameCanvas.height = GAME_HEIGHT;
    gameCanvas.style.width = window.innerWidth + "px";  // the shown size, same as the drawing size so nothing stretches
    gameCanvas.style.height = GAME_HEIGHT + "px";
}

resizeGameCanvas();                                   // do it once at the start
window.addEventListener("resize", resizeGameCanvas);  // and again if the window size changes

let kanjiStrokes = null; // the loaded kanji, one entry per stroke, null for nothing loaded yet
let strokeIndex = 0;     // which stroke the player needs to draw next (0 = first stroke)
const acceptedStrokes = []; // the player's correct strokes, saved so we can redraw them after clearing the wrong ones

// Setup the inside of canvas
let context = canvas.getContext("2d");  // for drawing lines on the canvas
context.fillStyle = "ivory";
context.fillRect(0, 0, canvas.width, canvas.height);

// Brushstroke
let brush_color = "black";
let draw_width = 4;
let is_drawing = false;  // set initially to false

// Player progress, info
let score = 0;             // points this game
let unlocked = new Set();  // the kanji the player has finished, a Set so the same kanji can't be added twice
let kanjiReady = false;    // true once every kanji file has loaded, so Play can't be pressed too early

// Get the saved unlocked kanji from the last time the game was played (try/catch in case storage is blocked)
try {
    const saved = localStorage.getItem("kanjiUnlocked");
    if (saved) {
        unlocked = new Set(JSON.parse(saved));  // saved text turns back into a list, then into a Set
    }
} catch (e) {
    console.log("could not read saved kanji");
}

// Get position where mouse is inside canvas
function getPos(event) {
    const rect = canvas.getBoundingClientRect();  // get the canvas's location and size
    
    return {
        x: event.clientX - rect.left - canvas.clientLeft,  // Find x-loc inside the canvas (the whole screen's X minus canvas's left side and its border)
        y: event.clientY - rect.top - canvas.clientTop  //  Same for finding y-loc (the top side of canvas instead of the left)
    };                              
}

function start(event) {
    is_drawing = true;  // contact made on the canvas/screen
    points.length = 0;  // refresh a brushstroke points
    canvas.setPointerCapture(event.pointerId);  // keep drawing even if the pointer leaves the canvas peri.
    
    const pos = getPos(event); // get the position

    // set up brushstroke
    context.strokeStyle = brush_color;
    context.lineWidth = draw_width;
    context.lineCap = "round";
    context.lineJoin = "round";

    context.beginPath();  // start brand new line
    context.moveTo(pos.x, pos.y);
    context.lineTo(pos.x, pos.y);  // follow the line path
    context.stroke();  // trace the path with visible stroke

    points.push(pos);  // push in, stored starting point from getPos
}

function draw(event) {  
    if (is_drawing === false) 
    {  
        return;  // if not drawing, return nothing
    } 

    const pos = getPos(event);
    context.lineTo(pos.x, pos.y);  // follow, extend the line
    context.stroke();  // actually draw in visible stroke
    points.push(pos);      // push in the position                          
}

// Gets brushstroke length number from any array with n points
function getLength(pts) {
    let total = 0;  // initial total length of a brushstroke

    for (let i = 0; i < pts.length - 1; i++) 
    {
        const x_diff = pts[i + 1].x - pts[i].x;  // find the two points' x axis distances from one another
        const y_diff = pts[i + 1].y - pts[i].y;  // same thing but for y axis
        total += Math.hypot(x_diff, y_diff);  // use pythagorean theorem to calculate  the distance btw two points
    }                                         // and add it to the total

    return total; // return the entire length of line    
}

// Replace a stroke with n points spaced evenly along its path
function resample(rawPoints, n) {
    if (rawPoints.length < 2) 
    {
        return [];  // need at least 2 points to make a line, so a single tap gives nothing
    }

    const total = getLength(rawPoints);  // whole length of the stroke
    
    if (total === 0) 
    {
        return [];  // length 0 would make the interval 0 and break the math later
    }

    const interval = total / (n - 1);  // gap btw each new point; N-1 gaps for N points (ex: 3 points, 2 gaps)
    const copy = rawPoints.map(p => ({ x: p.x, y: p.y }));  // make a copy so splice doesn't change the original stroke
    const result = [{ 
                        x: copy[0].x, 
                        y: copy[0].y 
                    }];  // the first new point is always the first raw point
    
    let D = 0;  // distance walked since the last new point was placed
    let i = 1;  // start at 1 since each pass looks at the segment from i-1 to i

    while (i < copy.length) {  // while loop since the copy grows when we splice
        const prev = copy[i - 1];
        const cur = copy[i];
        const d = Math.hypot(cur.x - prev.x, cur.y - prev.y);  // length of this one segment

        if (D + d >= interval) {  // does walking this whole segment reach the next point?
            const t = (interval - D) / d;  // how far along the segment the point lands (0 = start, 1 = end, ex: 0.5 is halfway)
            const newPoint = {
                x: prev.x + t * (cur.x - prev.x),  // start + fraction * (how far x travels)
                y: prev.y + t * (cur.y - prev.y)   // same for y
            };
            result.push(newPoint);  // store the new evenly spaced point
            copy.splice(i, 0, newPoint);  // insert it into the copy so the leftover piece (new point to old end) becomes its own segment
            D = 0;  // just placed a point, so start counting distance again
        } else {
            D += d;  // not far enough yet, keep walking and add this segment to D
        }
        i++;  // runs either way; after a splice this steps past the new point to the leftover piece
    }

    if (result.length === n - 1) {  // rounding error can leave us one point short
        const last = rawPoints[rawPoints.length - 1];
        result.push({ x: last.x, y: last.y });  // the last point should be the end of the stroke
    }
    return result;
}

// Move centroid to (0,0), then scale so the longest side of the bounding box is 1
function normalize(pts) {
    let centroid_x = 0;
    let centroid_y = 0;
    for (const p of pts) {
        centroid_x += p.x;  // add up all the x's
        centroid_y += p.y;  // add up all the y's
    }
    centroid_x /= pts.length;  // average x and y = the centroid (center of the stroke)
    centroid_y /= pts.length;

    const centered = pts.map(p => ({ x: p.x - centroid_x, y: p.y - centroid_y }));  // shift every point so the centroid is at (0,0), so where we drew doesn't matter

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;  // start extreme so the first point always replaces them
    for (const p of centered) {
        minX = Math.min(minX, p.x);  // keep the smallest and largest x and y seen so far
        maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y);
        maxY = Math.max(maxY, p.y);
    }
    const size = Math.max(maxX - minX, maxY - minY);  // longest side of the box; one number for both axes so the shape isn't stretched
    if (size === 0) 
    {
        return centered;  // all points are the same spot, dividing by 0 would give NaN
    }
    return centered.map(p => ({ x: p.x / size, y: p.y / size }));  // divide both by size so the longest side is 1 (small or big drawings now match)
}

// Finds how different two strokes are by averaging the distance between matching points
function strokeDistance(a, b) {
    let total = 0;  // adds up the distances
    for (let i = 0; i < a.length; i++) {
        total += Math.hypot(a[i].x - b[i].x, a[i].y - b[i].y);  // distance btw point i of a and point i of b (same spot in the stroke)
    }
    return total / a.length;  // average, so 0 means the strokes are identical (a backwards stroke gives a big number)
}

// Hidden svg that the browser uses for measuring KanjiVG's paths so we don't have to do the path math ourselves
const svgNS = "http://www.w3.org/2000/svg";  // the "language" name needed to make SVG elements
const scratchSvg = document.createElementNS(svgNS, "svg");
scratchSvg.style.cssText = "position:absolute;width:0;height:0;";  // make it invisible, we never look at it
document.body.appendChild(scratchSvg);  // put it on the page, the browser can only measure things that are on the page

// Takes an SVG path string and gives back `count` evenly spaced points along it
function samplePath(d, count) {
    const path = document.createElementNS(svgNS, "path");  // make a blank path
    path.setAttribute("d", d);  // give it the KanjiVG shape
    scratchSvg.appendChild(path);  // put it in the hidden svg so it can be measured
    const total = path.getTotalLength();  // browser tells us how long the path is
    const pts = [];  // the points we collect
    
    for (let i = 0; i < count; i++) {
        const p = path.getPointAtLength(total * i / (count - 1));  // ex: i = 0 is the start, i = count-1 is the end, in between is evenly spaced
        pts.push({ x: p.x, y: p.y });  // save just x and y
    }

    scratchSvg.removeChild(path);  // clean up so the hidden svg doesn't fill with old paths
    return pts;
}

// Loads one kanji from the kanji folder and gets every stroke ready for comparing
async function loadKanji(ch) {
    const hex = ch.codePointAt(0).toString(16).padStart(5, "0");  // turn the character into its code, ex: 二 becomes 04e8c, which is the file name
    const response = await fetch(`kanjis/${hex}.svg`);  // folder name has to match exactly  // go get the file
    
    if (!response.ok) 
    {
        console.error("Could not load kanji file for", ch, hex);  // file missing or wrong name
        return null;
    }

    const doc = new DOMParser().parseFromString(await response.text(), "image/svg+xml");  // turn the file's text into something we can search through
    const paths = Array.from(doc.querySelectorAll("path"));  // every <path> is one stroke, and they are already in stroke order

    return paths.map(p => {  // do this for each stroke
        const d = p.getAttribute("d");  // the stroke's shape string
        const pts = samplePath(d, N);  // N points, same count as the player's resampled stroke so they can be compared
        let cx = 0, cy = 0;  // will hold the center of the stroke
        
        for (const q of pts) {
            cx += q.x;  // add up all the x's
            cy += q.y;  // add up all the y's
        }

        return {
            draw: samplePath(d, 80),  // lots of points so the stroke looks smooth when drawn
            pts: normalize(pts),      // same normalizing as the player's stroke, so size and place don't matter for the shape check
            center: { x: cx / pts.length / KVG_SIZE,  // average x, divided by the box size so it becomes 0 to 1 (0 = left edge, 1 = right edge)
                      y: cy / pts.length / KVG_SIZE } // same for y, this is where the stroke sits in the kanji
        };
    });
}

// Loads every kanji in the list, and drops any whose file is missing so the game doesn't crash
async function loadAllKanji() {
    const loaded = [];  // the kanji that loaded fine
    for (const ch of KANJI_LIST) {
        const strokes = await loadKanji(ch);  // wait for each file
        if (strokes === null) {
            console.error("Skipping", ch, "because its file did not load");  // tells you which file name to fix
        } else {
            kanjiLibrary[ch] = strokes;  // save it under its character
            loaded.push(ch);             // keep it in the list
        }
    }
    KANJI_LIST = loaded;  // from now on the game only uses the ones that loaded
}

// Checks if the player's stroke matches the stroke we expect
function checkStroke(rawPoints, expected) {
    const resampled = resample(rawPoints, N);  // same first step as before, N evenly spaced points
    if (resampled.length === 0) {
        return { ok: false, shape: Infinity, pos: Infinity };  // just a tap, not a stroke, so reject it
    }
    const shape = strokeDistance(normalize(resampled), expected.pts);  // how different the shapes are, ignoring size and place

    let cx = 0, cy = 0;  // center of the player's stroke
    
    for (const p of resampled) {
        cx += p.x;  // add up all the x's
        cy += p.y;  // add up all the y's
    }

    const px = cx / resampled.length / canvas.width;   // average x as 0 to 1, so it matches the kanji's center numbers
    const py = cy / resampled.length / canvas.height;  // same for y
    const pos = Math.hypot(px - expected.center.x, py - expected.center.y);  // how far the player's stroke is from where it should be

    return { ok: shape < SHAPE_MAX && pos < POS_MAX, 
             shape: shape, 
             pos: pos
            };  // accepted only if BOTH checks pass
}

// Draws a kanji on any canvas: finished strokes solid, current stroke red and bold, later strokes faint
function drawKanji(c, strokes, current, x, y, size, showFuture = true) {
    const scale = size / KVG_SIZE;  // how much to shrink or grow the kanji to fit the size we want
    c.lineCap = "round";   // round ends on the lines
    c.lineJoin = "round";  // round corners
    
    strokes.forEach((s, i) => {  // go through each stroke, i is its number
        if (i > current && !showFuture) return;  // skip future strokes if we don't want them shown
        if (i < current)        { c.strokeStyle = "black";   c.lineWidth = 3; c.globalAlpha = 1; }     // already done: solid black
        else if (i === current) { c.strokeStyle = "crimson"; c.lineWidth = 6; c.globalAlpha = 1; }     // draw this one now: bold red
        else                    { c.strokeStyle = "black";   c.lineWidth = 3; c.globalAlpha = 0.15; }  // not yet: very see-through
        c.beginPath();  // start a new line
        
        s.draw.forEach((p, k) => {  // go through each point of the stroke
            const px = x + p.x * scale;  // move and resize the point to fit the canvas
            const py = y + p.y * scale;
            if (k === 0) c.moveTo(px, py); else c.lineTo(px, py);  // first point: start there, the rest: connect with a line
        });

        c.stroke();  // draw the line for real
    });
    c.globalAlpha = 1;  // set see-through back to normal so other drawing isn't faint
}

// Clears the player's canvas and redraws only the correct strokes (this is how wrong ones vanish)
function redrawPlayerCanvas() {
    context.fillStyle = "ivory";  // paint the whole background again
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = brush_color;  // brush settings again because the clearing may have changed them
    context.lineWidth = draw_width;
    context.lineCap = "round";
    context.lineJoin = "round";

    for (const stroke of acceptedStrokes) {  // go through each saved correct stroke
        context.beginPath();
        
        stroke.forEach((p, i) => {
            if (i === 0) context.moveTo(p.x, p.y); else context.lineTo(p.x, p.y);  // start at the first point, then connect the rest
        });

        context.stroke();
    }
}

// How fast the balls move right now, faster on higher levels
function currentSpeed() {
    return BASE_SPEED + (level - 1) * SPEED_UP;  // ex: level 1 = 1.0, level 2 = 1.3, level 3 = 1.6
}

// Sends in a ball for the next stroke that hasn't been sent yet, starting just off the right edge
function spawnBall() {
    const ball = {
        x: gameCanvas.width + BALL_RADIUS,  // start just outside the right side so it floats in
        y: gameCanvas.height / 2,           // middle of the strip going up and down
        strokeNum: nextSpawnStroke,         // which stroke this ball is asking for (0 = first)
        state: "waiting"                    // waiting = red, cleared = green
    };

    balls.push(ball);   // add to the list so the game loop moves and draws it
    nextSpawnStroke++;  // next ball will ask for the next stroke
}

// Finds the ball the player has to clear right now: the waiting ball for the stroke we need next (null if it hasn't floated in yet)
function getActiveBall() {
    return balls.find(b => b.strokeNum === strokeIndex && b.state === "waiting") || null;
}

// Starts the current kanji from its first stroke (used for a new kanji and after losing a life)
function startKanji() {
    kanjiStrokes = kanjiLibrary[KANJI_LIST[kanjiNum]];  // pick this kanji's strokes out of the library
    strokeIndex = 0;             // back to the first stroke
    nextSpawnStroke = 0;         // the first ball gets sent in again
    acceptedStrokes.length = 0;  // empty the saved strokes
    redrawPlayerCanvas();        // clear the player's canvas
    balls.length = 0;            // remove all old balls (the game loop sends in the new ones)
}

// Moves on to the next kanji in the list, and goes up a level every few kanji
function nextKanji() {
    if (gameState !== "playing") 
    {
        return;  // player left the game during the pause, so don't start anything
    }
    
    kanjiNum++;
    kanjiDone++;  // one more kanji finished
                                             
    if (kanjiNum >= KANJI_LIST.length)  // if went past the last kanji
    {                 
        kanjiNum = 0;                                     // go back to the first one
    }

    level = 1 + Math.floor(kanjiDone / KANJI_PER_LEVEL);  // ex: 0 to 4 done = level 1, 5 to 9 done = level 2
    startKanji();
}

// Takes away a life, and ends the game when there are none left
function loseLife() {
    lives--;
    console.log("missed a ball, lives left:", lives);
    
    if (lives <= 0) {
        gameState = "gameover";  // the game loop stops moving balls
    } else {
        startKanji();            // still alive, so try the same kanji again
    }
}

// Stop when drawing is false, and check the stroke the player just drew
function stop() {
    if (is_drawing === false) 
    {
        return;  // return nothing if drawing no more
    }
    is_drawing = false;

    if (gameState !== "playing" || kanjiStrokes === null) 
    {
        return;  // game over or paused, or kanji not loaded, so nothing to check
    }

    const active = getActiveBall();  // the ball for the stroke we need
    if (active === null) 
    {
        redrawPlayerCanvas();  // its ball hasn't floated in yet (or the kanji is done), so wipe the line
        return;
    }

    const result = checkStroke(points, kanjiStrokes[strokeIndex]);  // compare to the stroke we expect right now
    console.log(KANJI_LIST[kanjiNum], "stroke", strokeIndex + 1, "- shape:", result.shape.toFixed(3), "pos:", result.pos.toFixed(3), result.ok ? "ACCEPTED" : "rejected");

    if (result.ok) 
    {
        acceptedStrokes.push(points.map(p => ({ x: p.x, y: p.y })));  // save a COPY, because points gets emptied on the next stroke
        active.state = "cleared";  // ball turns green
        strokeIndex++;             // now we need the next stroke (its ball is already on the way, or coming)
        score += 10;               // 10 points for every correct stroke

        if (strokeIndex >= kanjiStrokes.length)  // that was the last stroke
        {  
            console.log("kanji complete");
            score += 50 * level;                   // bonus for finishing the whole kanji, bigger on higher levels
            unlocked.add(KANJI_LIST[kanjiNum]);    // add this kanji to the unlocked list
            saveUnlocked();                        // remember it for next time
            setTimeout(nextKanji, 800);            // wait a moment so you can see it finished, then the next kanji
        }
    } else {
        flashFrames = 15;  // wrong stroke, so flash red for 15 frames (about a quarter second)
    }
    redrawPlayerCanvas();  // wrong strokes disappear, right ones stay
}

// Starts a brand new game from the beginning
function restartGame() {
    lives = 3;
    level = 1;
    kanjiNum = 0;
    score = 0;  // new game, new score
    kanjiDone = 0;  // new game, nothing finished yet
    gameState = "playing";
    startKanji();
}

// Runs every frame: sends in balls at a steady pace, moves them, draws everything, and checks if the player missed one
function gameLoop() {
    gameContext.clearRect(0, 0, gameCanvas.width, gameCanvas.height);  // wipe the strip to see-through (no background color)

    // Send in the next ball once the last one has moved far enough away, so the spacing stays the same no matter what the player does
    if (gameState === "playing" && kanjiStrokes !== null && nextSpawnStroke < kanjiStrokes.length) 
    {
        const last = balls[balls.length - 1];  // the most recently sent ball (undefined if there are none)
        if (last === undefined || last.x <= gameCanvas.width + BALL_RADIUS - BALL_SPACING) 
        {
            spawnBall();
        }
    }

    for (const ball of balls) {
        if (gameState === "playing") {
            ball.x -= currentSpeed();  // move left a little, but freeze when paused or game over
        }

        gameContext.beginPath();  // draw the ball circle
        gameContext.arc(ball.x, ball.y, BALL_RADIUS, 0, Math.PI * 2);
        gameContext.fillStyle = (ball.state === "cleared") ? "rgba(216, 245, 216, 0.85)" : "rgba(255, 255, 255, 0.85)";  // see-through light green or white (last number = how see-through, 0 = invisible, 1 = solid)
        gameContext.fill();
        gameContext.lineWidth = 5;
        gameContext.strokeStyle = (ball.state === "cleared") ? "green" : "crimson";  // green = clear!, red = still waiting
        gameContext.stroke();

        const size = BALL_RADIUS * 1.5;  // the kanji picture is a little smaller than the ball so it fits inside
        drawKanji(gameContext, kanjiStrokes, ball.strokeNum, ball.x - size / 2, ball.y - size / 2, size, true);
    }

    // Take out balls that floated off the left side so the list doesn't grow forever
    for (let i = balls.length - 1; i >= 0; i--) {  // go backwards so removing one doesn't skip the next
        if (balls[i].x < -BALL_RADIUS) 
        {
            balls.splice(i, 1);
        }
    }

    // If the ball we need reached the left wall, the player missed it
    const active = getActiveBall();
    if (gameState === "playing" && active !== null && active.x - BALL_RADIUS < 0) 
    {
        loseLife();
    }

    // Red flash after a wrong stroke, fades out over a few frames
    if (flashFrames > 0) 
    {
        gameContext.fillStyle = "rgba(220, 20, 60, " + (flashFrames / 15) * 0.3 + ")";  // see-through red, weaker each frame
        gameContext.fillRect(0, 0, gameCanvas.width, gameCanvas.height);
        flashFrames--;
    }

    // Lives, level, and score in the top left corner of the strip
    gameContext.fillStyle = "cyan";          // text color
    gameContext.font = "35px sans-serif";               // size and font
    gameContext.textAlign = "left";
    gameContext.fillText("Lives: " + "♥".repeat(lives) + "   Level " + level + "   Score " + score, 16, 28);  // last two numbers are x and y, a smaller y moves it up

    // Game over screen on top of everything
    if (gameState === "gameover") 
    {
        gameContext.fillStyle = "rgba(0, 0, 0, 0.6)";  // dark see-through layer over the game
        gameContext.fillRect(0, 0, gameCanvas.width, gameCanvas.height);
        gameContext.fillStyle = "white";
        gameContext.textAlign = "center";
        gameContext.font = "40px sans-serif";
        gameContext.fillText("Game over", gameCanvas.width / 2, gameCanvas.height / 2 - 5);
        gameContext.font = "20px sans-serif";
        gameContext.fillText("Reached level " + level + ". Click here to play again", gameCanvas.width / 2, gameCanvas.height / 2 + 30);
    }

    requestAnimationFrame(gameLoop);  // ask the browser to run this again next frame
}

// Saves the unlocked kanji in the browser so they are still there next time
function saveUnlocked() {
    try {
        localStorage.setItem("kanjiUnlocked", JSON.stringify([...unlocked]));  // a Set can't be saved directly, so turn it into a list first
    } catch (e) {
        console.log("could not save kanji");
    }
}

// The three screens, so we can show one and hide the others
const screens = {
    home: document.getElementById("homeScreen"),
    game: document.getElementById("gameScreen"),
    dict: document.getElementById("dictScreen")
};

// Shows one screen and hides the other two
function showScreen(name) {
    for (const key in screens) {
        screens[key].classList.add("hidden");  // hide everything first
    }
    screens[name].classList.remove("hidden");  // then show the one we want

    document.body.classList.remove("bg-home", "bg-game", "bg-dict");  // take off the old background class
    document.body.classList.add("bg-" + name);                        // add the one for this screen like "bg-dict"

    if (name !== "game") {
        gameState = "paused";  // leaving the game freezes it so balls don't keep moving and costing lives
    }

    if (name === "dict") {
        buildDictionary();  // remake the list every time so it has the latest unlocked kanji
    }
}

// Fills the dictionary page with a card for every kanji: the drawing if unlocked, a ? if not
function buildDictionary() {
    const grid = document.getElementById("dictGrid");
    grid.innerHTML = "";  // empty the old cards first

    for (const ch of KANJI_LIST) {
        const card = document.createElement("div");  // one card
        card.className = "card";

        if (unlocked.has(ch)) 
        {
            const c = document.createElement("canvas");  // a small canvas to draw the kanji on
            c.width = 80;
            c.height = 80;
            const strokes = kanjiLibrary[ch];
            drawKanji(c.getContext("2d"), strokes, strokes.length, 0, 0, 80);  // current = number of strokes, so every stroke counts as finished and draws solid black
            card.appendChild(c);

            const label = document.createElement("div");
            label.textContent = strokes.length + " strokes";  // small label under the drawing
            card.appendChild(label);
        } else {
            card.classList.add("locked");  // faded card
            card.textContent = "?";
        }
        grid.appendChild(card);
    }

    // Count above the cards, ex: Unlocked 3 / 10
    let count = 0;
    for (const ch of KANJI_LIST) {
        if (unlocked.has(ch)) count++;
    }
    document.getElementById("dictCount").textContent = "Unlocked " + count + " / " + KANJI_LIST.length;
}

// Start the music on the first click (browsers block sound until the player has clicked)
document.addEventListener("pointerdown", function () {
    musicWanted = true;
    if (bgm.paused) {
        bgm.play().catch(() => {});  // the catch stops a red error if the browser still refuses
    }
});

// When the track ends, start it over from the beginning (this only fires now that the loop attribute is gone)
bgm.addEventListener("ended", function () {
    console.log("music ended, restarting");  // so you can see in the console that it works
    bgm.currentTime = 0;
    bgm.play().catch(() => {});
});

// Safety net: once a second, if the music should be playing but is stopped, start it again
setInterval(function () {
    if (musicWanted && bgm.paused) {
        bgm.play().catch(() => {});
    }
}, 1000);

// Menu buttons
document.getElementById("playBtn").addEventListener("click", function () {
    if (!kanjiReady) return;  // files still loading, so ignore the click
    showScreen("game");
    restartGame();  // brand new game every time Play is pressed
});
document.getElementById("dictBtn").addEventListener("click", function () {
    showScreen("dict");
});
document.getElementById("gameHomeBtn").addEventListener("click", function () {
    showScreen("home");
});
document.getElementById("dictHomeBtn").addEventListener("click", function () {
    showScreen("home");
});


// Canvas event listeners
canvas.addEventListener("pointerdown", start);  // Touch the screen, run function start
canvas.addEventListener("pointermove", draw);  // Start function draw when the pointer start moving
canvas.addEventListener("pointerup", stop);  // Stop when touch released from screen
canvas.addEventListener("pointercancel", stop);  // Run function stop also for when touch screen gets interrupted for some reason


// Clicking the game canvas on the game over screen starts a new game
gameCanvas.addEventListener("click", function () {
    if (gameState === "gameover") {
        restartGame();
    }
});


// Load every kanji, then show the home screen (the game itself starts when Play is pressed)
loadAllKanji().then(() => {
    kanjiReady = true;
    gameLoop();         // the loop always runs, but nothing moves unless gameState is "playing"
    showScreen("home");
});