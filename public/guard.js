/*
 * Discourages inspecting the site (17 Dec 2026, the owner's request): no right-click menu, no developer-tools,
 * view-source or save shortcuts, no dragging images or video out, and the page is covered while developer tools are
 * open. A deterrent only: what a browser shows was downloaded to it, and can still be fetched without a browser.
 * Kept as a plain file (not bundled): the production build strips `debugger`, which the detection needs.
 * Off on the owner's own machine (localhost).
 */
(function () {
  "use strict";
  var host = location.hostname;
  if (host === "localhost" || host === "127.0.0.1" || host === "[::1]") return;

  function editable(t) {
    return t && t.closest && t.closest("input, textarea, select, [contenteditable='true']");
  }

  // The right-click menu (kept in text fields, so pasting still works).
  document.addEventListener("contextmenu", function (e) {
    if (!editable(e.target)) e.preventDefault();
  }, true);

  // Dragging images, video and the 3D canvas out of the page.
  document.addEventListener("dragstart", function (e) {
    if (e.target && /^(IMG|VIDEO|AUDIO|CANVAS)$/.test(e.target.tagName)) e.preventDefault();
  }, true);

  // F12; Ctrl+Shift+I/J/C/K (Windows, Linux); Cmd+Option+I/J/C/U (Mac); Ctrl/Cmd+U (view source); Ctrl/Cmd+S (save).
  document.addEventListener("keydown", function (e) {
    var c = e.code, mod = e.ctrlKey || e.metaKey;
    var tools = c === "F12"
      || (mod && e.shiftKey && (c === "KeyI" || c === "KeyJ" || c === "KeyC" || c === "KeyK"))
      || (e.metaKey && e.altKey && (c === "KeyI" || c === "KeyJ" || c === "KeyC" || c === "KeyU"))
      || (mod && !e.shiftKey && !e.altKey && (c === "KeyU" || c === "KeyS"));
    if (tools) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);

  // Developer tools open: a `debugger` statement pauses only then, so the time across it gives them away. The page is
  // covered while they are open (and keeps pausing them), and comes back when they close.
  var cover = null;
  function covered(open) {
    if (open && !cover) {
      cover = document.createElement("div");
      cover.setAttribute("role", "alert");
      cover.style.cssText = "position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;" +
        "justify-content:center;padding:24px;background:#0b0b0c;color:#ececec;text-align:center;" +
        "font:16px/1.5 system-ui,-apple-system,sans-serif";
      cover.textContent = "Developer tools aren't allowed on this site. Close them to continue.";
      document.documentElement.appendChild(cover);
      document.documentElement.style.overflow = "hidden";
    } else if (!open && cover) {
      cover.remove();
      cover = null;
      document.documentElement.style.overflow = "";
    }
  }
  setInterval(function () {
    var start = performance.now();
    debugger;
    covered(performance.now() - start > 200);
  }, 1000);
})();
