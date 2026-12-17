/* 
Author: Aika Voo
Major: Computer Science
Creation date: Dec 5, 2026
Due date: Dec 28, 2026
Filename: kanji-game.js
Purpose: Write here
*/

"use strict";  // to catch mistakes in code

// Variables, constants, structs
const canvas = document.getElementById("drawingCanvas"); 
canvas.width = 150;
canvas.height = 150;   // change these whenever you want a different size
const points = [];     // trail of points, for recording the n points; for comparing drawn kanji to reference
const N = 32;          // how many points every stroke gets resampled to
let template = null;   // first stroke drawn, saved as the reference to compare against, null for initial empty/nothing

// Setup the inside of canvas
let context = canvas.getContext("2d");  // for drawing lines on the canvas
context.fillStyle = "ivory";
context.fillRect(0, 0, canvas.width, canvas.height);

// Brushstroke
let brush_color = "black";
let draw_width = 4;
let is_drawing = false;  // set initially to false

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

// Stop when drawing is false
function stop() {
    if (is_drawing === false)
    {
        return;  // return nothing if drawing no more
    }

    is_drawing = false;
    const resampled = resample(points, N);  // call in the resample func

    if (resampled.length === 0) // if it is an empty array
    {
        return;  // return blank w. nothing to compare
    }

    console.log("resampled count:", resampled.length);  // output check for the counts equal N
    drawDots(resampled);                                // visual check evenly spaced?

    const normalized = normalize(resampled);

    if (template === null) // if no template yet
    {
        template = normalized;  // save the stroke
        console.log("Saved as template");
    } else {
        console.log("distance from template:", strokeDistance(template, normalized));  // log the distance to the template
    }
}

// Gets brushstroke length number from any array with n points
function getLength(pts) {
    let total = 0;  // initial total length of a brushstroke

    for (let i = 0; i < pts.length - 1; i++) {
        const x_diff = pts[i + 1].x - pts[i].x;  // find the two points' x axis distances from one another
        const y_diff = pts[i + 1].y - pts[i].y;  // same thing but for y axis
        total += Math.hypot(x_diff, y_diff);  // use pythagorean theorem to calculate  the distance btw two points
    }                                         // and add it to the total

    return total; // return the entire length of line    
}

// Replace a stroke with n points spaced evenly along its path
function resample(rawPoints, n) {
    if (rawPoints.length < 2) {
        return [];  // need at least 2 points to make a line, so a single tap gives nothing
    }
    const total = getLength(rawPoints);  // whole length of the stroke
    if (total === 0) {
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
    if (size === 0) {
        return centered;  // all points are the same spot, dividing by 0 would give NaN
    }
    return centered.map(p => ({ x: p.x / size, y: p.y / size }));  // divide both by size so the longest side is 1 (small or big drawings now match)
}


// Canvas event listeners
canvas.addEventListener("pointerdown", start);  // Touch the screen, run function start
canvas.addEventListener("pointermove", draw);  // Start function draw when the pointer start moving
canvas.addEventListener("pointerup", stop);  // Stop when touch released from screen
canvas.addEventListener("pointercancel", stop);  // Run function stop also for when touch screen gets interrupted for some reason