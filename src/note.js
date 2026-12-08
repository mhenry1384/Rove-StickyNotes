import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";

// The note grows and shrinks to fit its lines, up to this many by default; after that the text
// scrolls. Dragging the bottom edge of a scrolling note changes that limit for the note.
const MAX_AUTO_LINES = 10;
// Top + bottom window border (see body in note.css).
const BORDER = 2;

const appWindow = getCurrentWindow();
const id = appWindow.label.replace(/^note-/, "");

const titlebar = document.getElementById("titlebar");
const pin = document.getElementById("pin");
const closeButton = document.getElementById("close");
const text = document.getElementById("text");
const measure = document.getElementById("measure");
const bottomEdge = document.getElementById("edge-bottom");

const css = getComputedStyle(document.documentElement);
const px = (name) => parseFloat(css.getPropertyValue(name));
const lineHeight = px("--line-height");
const titlebarHeight = px("--titlebar-height");
const padY = px("--pad-y");

let onTop = false;
// Tallest the text area may grow before it scrolls; null means MAX_AUTO_LINES lines.
let maxTextHeight = null;

const defaultMaxHeight = () => MAX_AUTO_LINES * lineHeight + 2 * padY;
const minMaxHeight = () => lineHeight + 2 * padY;

function setPin(value) {
  onTop = value;
  pin.classList.toggle("on", onTop);
  pin.title = onTop ? "Pinned on top (click to unpin)" : "Pin on top";
}

// Size the window to fit the text (up to MAX_AUTO_LINES lines).
async function fitToText() {
  // Measure at the textarea's full, unrounded width. clientWidth is rounded to whole pixels
  // and shrinks when a scrollbar shows, and either can make the measured wrapping differ from
  // the real wrapping. That made the note flicker a line taller and shorter in a loop when a
  // word sat right at the wrap point.
  measure.style.width = `${text.getBoundingClientRect().width}px`;
  measure.value = text.value;
  const contentHeight = measure.scrollHeight;
  const maxHeight = maxTextHeight ?? defaultMaxHeight();
  const textHeight = Math.min(contentHeight, maxHeight);
  // Only allow a scrollbar once the note has stopped growing; below that the text always fits.
  const scrolls = contentHeight > maxHeight;
  text.style.overflowY = scrolls ? "auto" : "hidden";
  // While it scrolls, the bottom edge can be dragged to make the note taller (or shorter).
  document.body.classList.toggle("scrolls", scrolls);
  // Size the textarea right away so it never has to scroll while the window catches up;
  // otherwise the text jumps up past the top margin for a frame on each new line.
  text.style.height = `${textHeight}px`;
  const wanted = Math.ceil(titlebarHeight + textHeight + BORDER);
  if (Math.abs(window.innerHeight - wanted) >= 1) {
    await invoke("fit_note_height", { height: wanted });
  }
}

text.addEventListener("input", () => {
  invoke("update_note_text", { id, text: text.value });
  fitToText();
});

// Drag the left or right edge to change the width.
for (const edge of document.querySelectorAll(".edge")) {
  edge.addEventListener("pointerdown", async (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    edge.setPointerCapture(e.pointerId);
    const startX = e.screenX;
    const startWidth = window.innerWidth;
    // Ask the native window for its right edge: on macOS window.screenX isn't the window's
    // real screen position, so using it made the note jump to the left of the screen.
    const right = edge.id === "edge-left" ? await invoke("note_right_edge") : null;
    if (edge.id === "edge-left" && right == null) return;
    // The button may have been released while waiting for the right edge.
    if (!edge.hasPointerCapture(e.pointerId)) return;
    const onMove = (e) => {
      const dx = e.screenX - startX;
      const width = right === null ? startWidth + dx : startWidth - dx;
      invoke("resize_note_width", { width, right });
    };
    const onUp = () => {
      edge.removeEventListener("pointermove", onMove);
      edge.removeEventListener("lostpointercapture", onUp);
    };
    edge.addEventListener("pointermove", onMove);
    edge.addEventListener("lostpointercapture", onUp);
  });
}

// Drag the bottom edge of a scrolling note to change how tall it may grow.
bottomEdge.addEventListener("pointerdown", async (e) => {
  if (e.button !== 0) return;
  e.preventDefault();
  bottomEdge.setPointerCapture(e.pointerId);
  const startY = e.screenY;
  const startHeight = text.getBoundingClientRect().height;
  // Keep the top edge where it is: the note may only grow down to the bottom of the screen's
  // usable area. Growing past it would make fit_note_height push the whole note up. Ask the
  // native window how much room is below its top: on macOS window.screenY isn't the window's
  // real screen position, so using it made the note snap to a single line.
  const room = await invoke("note_room_below");
  // The button may have been released while waiting for the answer.
  if (!bottomEdge.hasPointerCapture(e.pointerId)) return;
  const limit = room == null ? Infinity : room - titlebarHeight - BORDER;
  const onMove = (e) => {
    const height = startHeight + e.screenY - startY;
    maxTextHeight = Math.max(minMaxHeight(), Math.min(limit, height));
    fitToText();
  };
  const onUp = () => {
    bottomEdge.removeEventListener("pointermove", onMove);
    bottomEdge.removeEventListener("lostpointercapture", onUp);
    if (maxTextHeight !== null) {
      invoke("set_max_text_height", { height: maxTextHeight });
    }
  };
  bottomEdge.addEventListener("pointermove", onMove);
  bottomEdge.addEventListener("lostpointercapture", onUp);
});

// Belt and braces for overflow: clip in note.css; the page itself should never scroll.
window.addEventListener("scroll", () => window.scrollTo(0, 0));

// Changing the width re-wraps the text, so the number of lines may change.
window.addEventListener("resize", fitToText);

titlebar.addEventListener("mousedown", (e) => {
  if (e.button === 0 && !e.target.closest("button")) {
    appWindow.startDragging();
  }
});

pin.addEventListener("click", async () => {
  setPin(!onTop);
  await invoke("set_on_top", { onTop });
  text.focus();
});

closeButton.addEventListener("click", async () => {
  await invoke("update_note_text", { id, text: text.value });
  await appWindow.close();
});

// Suppress the browser context menu everywhere except the text area (which keeps cut/copy/paste).
document.addEventListener("contextmenu", (e) => {
  if (e.target !== text) e.preventDefault();
});

invoke("get_note", { id }).then((note) => {
  if (note) {
    text.value = note.text;
    setPin(note.on_top);
    maxTextHeight = note.max_text_height ?? null;
  }
  text.focus();
  text.setSelectionRange(text.value.length, text.value.length);
  fitToText();
});
