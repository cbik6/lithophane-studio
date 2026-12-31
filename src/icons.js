/* Lithophane Studio icons: authored, 24px grid, 1.5 stroke. */
(function (root) {
const IC = {
  lamp: '<ellipse cx="12" cy="5.5" rx="7" ry="2.5"/><path d="M5 5.5v12.5c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V5.5"/><path d="M9 9.5v7M15 9.5v7" opacity=".55"/>',
  box: '<path d="M12 2.8 20.5 7.2v9.6L12 21.2 3.5 16.8V7.2z"/><path d="M3.5 7.2 12 11.6l8.5-4.4M12 11.6v9.6"/>',
  tree: '<path d="M12 2.6 6.4 9.3h2.8l-4.4 5.9h4.9V21h4.6v-5.8h4.9l-4.4-5.9h2.8z"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  eyeOff: '<path d="M4 4l16 16M9.9 6A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-2.6 3.4M6.5 7.6A15.8 15.8 0 0 0 2.5 12S6 18.5 12 18.5c1.6 0 3-.4 4.3-1.1"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  star: '<path d="M12 3.8l2.5 5.1 5.6.8-4 3.9.9 5.6L12 16.6l-5 2.6.9-5.6-4-3.9 5.6-.8z"/>',
  upload: '<path d="M12 15V4.5M7.5 9 12 4.5 16.5 9M5 15.5v3.5h14v-3.5"/>',
  rotL: '<path d="M4 8.5V4.5M4 8.5h4"/><path d="M4.6 8.4A8 8 0 1 1 4 13"/>',
  rotR: '<path d="M20 8.5V4.5M20 8.5h-4"/><path d="M19.4 8.4A8 8 0 1 0 20 13"/>',
  flip: '<path d="M12 3v18" stroke-dasharray="2 2.5"/><path d="M9 7 4 17h5zM15 7l5 10h-5z"/>',
  trash: '<path d="M4.5 6.5h15M9.5 6.5V4.5h5v2M6.5 6.5l.9 13h9.2l.9-13"/>',
  swap: '<path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5M20 4.5v4h-4M20 12a8 8 0 0 1-13.7 5.6L4 15.5M4 19.5v-4h4"/>',
  open: '<path d="M3.5 6.5a1.5 1.5 0 0 1 1.5-1.5h4.2l2 2.2H19a1.5 1.5 0 0 1 1.5 1.5V17.5A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5z"/>',
  save: '<path d="M5 3.5h11.5L20.5 7.5V19a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V5A1.5 1.5 0 0 1 5 3.5z"/><path d="M7.5 3.5v5h8v-5M7.5 20.5v-6.5h9v6.5"/>',
  doc: '<path d="M6 3.5h8l4.5 4.5V20a.5.5 0 0 1-.5.5H6a.5.5 0 0 1-.5-.5V4a.5.5 0 0 1 .5-.5z"/><path d="M14 3.5V8h4.5"/>',
  down: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>',
  model: '<path d="M12 2.8 20.5 7.2v9.6L12 21.2 3.5 16.8V7.2z"/><path d="M3.5 7.2 12 11.6l8.5-4.4M12 11.6v9.6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
  frame: '<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4"/>',
  explode: '<path d="M9 9 4.5 4.5M15 9l4.5-4.5M9 15l-4.5 4.5M15 15l4.5 4.5"/><rect x="9" y="9" width="6" height="6" rx="1"/>',
  home: '<path d="M4 10.5 12 4l8 6.5M6.5 9v10.5h11V9"/>',
  warn: '<path d="M12 4 21 19.5H3z"/><path d="M12 10v4.5M12 17v.01"/>',
  chev: '<path d="M7 10l5 5 5-5"/>'
};
root.LSIcons = IC;
if (typeof module !== 'undefined' && module.exports) module.exports = IC;
})(typeof self !== 'undefined' ? self : this);
