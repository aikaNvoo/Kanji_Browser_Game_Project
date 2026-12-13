/* 
Author: Aika Voo
Major: Computer Science
Creation date: Dec 5, 2026
Due date: Dec 28, 2026
Filename: kanji-game.js
Purpose: Write here
*/

"use strict";  // to catch mistakes in code

// Variables
const canvas = document.getElementById("drawingCanvas"); 
canvas.width = 150;
canvas.height = 150;   // change these whenever you want a different size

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
}

function draw(event) {  
    if (is_drawing === false) 
    {  
        return;  // if not drawing, return nothing
    } 

    const pos = getPos(event);
    context.lineTo(pos.x, pos.y);  // follow, extend the line
    context.stroke();  // actually draw in visible stroke
}

// Stop when drawing is false
function stop() {
    is_drawing = false;
}

// Canvas event listeners
canvas.addEventListener("pointerdown", start);  // Touch the screen, run function start
canvas.addEventListener("pointermove", draw);  // Start function draw when the pointer start moving
canvas.addEventListener("pointerup", stop);  // Stop when touch released from screen
canvas.addEventListener("pointercancel", stop);  // Run function stop also for when touch screen gets interrupted for some reason