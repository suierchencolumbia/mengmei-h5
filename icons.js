'use strict'
const strokes = {
  message:
    'M4 3h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-5l-4 4v-4H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM7 9h10M7 13h6',
  spark: 'M10 3Q11 12 20 13Q11 14 10 23Q9 14 1 13Q9 12 10 3ZM19 1v6M16 4h6',
  shield: 'M12 2 3.5 5.5V12Q4 18 12 22Q20 18 20.5 12V5.5ZM8 12l3 3 5-6',
  mic: 'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0ZM5 10v2a7 7 0 0 0 14 0v-2M12 19v3',

  home: 'M3 10 12 2.8 21 10v10A1 1 0 0 1 20 21H4a1 1 0 0 1-1-1ZM12 14v4',
  trade: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM6 15.5 10 11l3 2.5 5-6m-4 0h4v4',
  map: 'm2.5 5 6-2.5 7 2.5 6-2.5V19l-6 2.5-7-2.5-6 2.5Zm6-2.5V19m7-14v16.5',
  services:
    'M3 6a3 3 0 0 1 3-3h1a3 3 0 0 1 3 3v1a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3Zm11 0a3 3 0 0 1 3-3h1a3 3 0 0 1 3 3v1a3 3 0 0 1-3 3h-1a3 3 0 0 1-3-3ZM3 17a3 3 0 0 1 3-3h1a3 3 0 0 1 3 3v1a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3ZM14 17.5h7M17.5 14v7',
  me: 'M16.5 7a4.5 4.5 0 1 0-9 0 4.5 4.5 0 1 0 9 0ZM3.5 21c0-9.7 17-9.7 17 0Z',
  bell: 'M12 3a6 6 0 0 0-6 6v3l-2 4c-.4.9.1 1.5 1 1.5h14c.9 0 1.4-.6 1-1.5l-2-4V9a6 6 0 0 0-6-6m-2 17a2.5 2.5 0 0 0 4 0M12 2v1',
  search: 'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 5.8 5.8',
  back: 'm15 4-8 8 8 8',
  right: 'm9 5 7 7-7 7',
  down: 'm6 9 6 6 6-6',
  close: 'm6 6 12 12M18 6 6 18',
  pin: 'M20 10q0 5-8 12Q4 15 4 10a8 8 0 1 1 16 0Zm-5.5 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
  filter:
    'M3 6h8m5 0h5M3 17h3m5 0h10M16 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Zm-5 11a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
  heart: 'M12 21 3.7 13A6 6 0 1 1 12 4.7 6 6 0 1 1 20.3 13Z',
  history: 'M4 6a9.2 9.2 0 1 1-1 10M4 2v5h5m3 0v5l3 2',
  doc: 'M5 2.5h10l4 4v15H5zM14 3v5h5M9 12h6m-6 4h4',
  chart: 'M3 3v18h18M7 16v-5m5 5V6m5 10V9',
  truck:
    'M2 6h12v11H8m-5 0H2V6m12 3h4l4 5v3h-2m-6 0h1M8 17a2.5 2.5 0 1 0-5 0 2.5 2.5 0 1 0 5 0Zm12 0a2.5 2.5 0 1 0-5 0 2.5 2.5 0 1 0 5 0Z',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5m0-9v.3',
  check: 'm4 12 5 5L20 6',
  circle: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 3c10 7-10 11 0 18M12 7v.1m0 10v.1',
  swap: 'M7 20V4L3 8m14-4v16l4-4',
}
function icon(k, size = 21, filled = false) {
  return `<svg class="lineicon" width="${size}" height="${size}" aria-hidden="true" viewBox="0 0 24 24" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${strokes[k] || strokes.info}"/></svg>`
}
function jewel(k) {
  const id = 'j' + k,
    r = 'fill="url(#' + id + 'r)"',
    y = 'fill="url(#' + id + 'y)"',
    s = 'stroke="#fff" stroke-width="4.6" fill="none" stroke-linecap="round" stroke-linejoin="round"'
  const shapes = {
    trade: `<path ${y} d="M27 36h12v11l11 5v4H16v-4l11-5Z"/><rect x="6" y="9" width="52" height="37" rx="10" ${r}/><path ${s} d="m16 34 11-11 8 7 12-12"/>`,
    map: `<path ${y} d="m5 23 17-6 20 6 17-6v33l-17 6-20-6-17 6Z"/><path fill="#ffefe0" d="m22 17 20 6v33l-20-6Z"/><path ${r} d="M48 20q0 10-16 25Q16 30 16 20a16 16 0 0 1 32 0Z"/><circle cx="32" cy="20" r="6" fill="white"/>`,
    cost: `<rect x="8" y="8" width="41" height="46" rx="9" ${y}/><rect x="17" y="14" width="39" height="42" rx="8" ${r}/><rect fill="#fff" x="23" y="21" width="27" height="8" rx="2"/><path ${s} d="M25 37h3m8 0h2m9 0v9m-22 0h3m8 0h2"/>`,
    transport: `<rect x="6" y="10" width="36" height="34" rx="6" ${r}/><path ${y} d="M42 18h9l10 14v13H42Z"/><path fill="#fff" d="M46 23h4l6 9H46Z"/><path ${s} d="M5 25h18M5 33h11"/><circle cx="18" cy="46" r="8" ${y}/><circle cx="49" cy="46" r="8" ${r}/><path ${s} d="M18 46h.1m31 0h.1"/>`,
    index: `<rect x="7" y="13" width="43" height="40" rx="9" transform="rotate(-10 28 33)" ${y}/><rect x="15" y="9" width="41" height="46" rx="9" ${r}/><path ${s} d="M25 43V33m10 10V20m10 23V27"/>`,
    capacity: `<path ${y} d="M7 20 29 8v10L45 8v40H7Z"/><rect x="12" y="23" width="45" height="31" rx="7" ${r}/><path ${s} d="M23 33h23l-6-6m6 16H23l6 6"/>`,
    rules: `<path ${y} d="M13 5h26l11 12v32H13Z"/><rect x="8" y="13" width="36" height="42" rx="6" ${r}/><path ${s} d="M17 24h16m-16 9h10m-10 9h8"/><path ${y} d="m33 42 18-23q4-5 8 0l1 3-20 25-10 4Z"/>`,
    news: `<rect x="14" y="6" rx="5" width="42" height="43" ${y}/><path ${r} d="M6 16q0-4 5-4h31q5 0 5 5v30h10v-9h3v9q0 8-8 8H15q-9 0-9-9Z"/><path ${s} d="M16 24h21M16 33h21M16 42h10"/>`,
    chem: `<path ${r} d="M18 7h24v5h-4v13l16 23q3 7-5 7H10q-7-1-4-7l16-23V12h-4Z"/><path fill="#fff" d="M27 12h6v16l6 8H21l6-8Z"/><circle cx="48" cy="25" r="6" ${y}/><circle cx="56" cy="10" r="4" ${y}/><circle cx="23" cy="45" r="3" fill="white"/>`,
  }
  return `<svg class="jewel" viewBox="0 0 66 64" aria-hidden="true"><defs><linearGradient id="${id}r" x1=".3" x2=".8" y2="1"><stop stop-color="#ff9353"/><stop offset=".54" stop-color="#ff5426"/><stop offset="1" stop-color="#f22522"/></linearGradient><linearGradient id="${id}y" x2=".5" y2="1"><stop stop-color="#ffe48b"/><stop offset="1" stop-color="#ff922b"/></linearGradient></defs>${shapes[k]}</svg>`
}
