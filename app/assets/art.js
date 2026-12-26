if (!String.prototype.replaceAll)
  String.prototype.replaceAll = function (a, b) {
    return a instanceof RegExp ? this.replace(a, b) : this.split(a).join(b)
  }
const paths = {
  new: 'M12 5v14M5 12h14',
  menu: 'M4 7h16M4 12h12M4 17h16',
  back: 'M15 5l-7 7 7 7',
  down: 'M6 9l6 6 6-6',
  chat: 'M4 4h16v13H9l-5 4zM8 9h8M8 13h5',
  models: 'M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
  history: 'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v6l4 2',
  stats: 'M11 3a9 9 0 1 0 10 10H11zM15 2v7h7a8 8 0 0 0-7-7',
  assist: 'M10 3Q9 11 2 12q7 1 8 9 1-8 8-9-7-1-8-9M19 2v6M16 5h6',
  settings:
    'M3 7h5m5 0h8M3 17h10m5 0h3M8 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M13 17a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0',
  mic: 'M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v4',
  check: 'M4 12l5 5L20 6',
  globe:
    'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3c-5 5-5 13 0 18 5-5 5-13 0-18',
  copy: 'M9 8h10a1 1 0 0 1 1 1v11H9zM15 5V3H4v12h2',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6',
  archive: 'M3 4h18v5H3zM5 9v11h14V9M10 13h4',
  home: 'M3 11l9-8 9 8M5 10v11h14V10',
  more: 'M5 12h.2M12 12h.2M19 12h.2',
}
const icon = (k) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' +
  (k == 'more' ? 4 : 1.8) +
  '" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  paths[k] +
  '"/></svg>'
function wave() {
  let s =
    '<svg class="wave" viewBox="0 0 420 122"><defs><linearGradient id="ice"><stop stop-color="#3b72ff" stop-opacity="0"/><stop offset=".32" stop-color="#508eff"/><stop offset=".55" stop-color="#d4faff"/><stop offset=".76" stop-color="#80abff"/><stop offset="1" stop-color="#326eff" stop-opacity="0"/></linearGradient></defs>'
  for (let i = 0; i < 42; i++) {
    let t = i / 41
    s +=
      '<path d="M0 65 C95 65 90 ' +
      (8 + 108 * t) +
      ' 155 ' +
      (40 + 45 * t) +
      ' S228 ' +
      (144 - 182 * t) +
      ' 279 ' +
      (69 - 25 * t) +
      ' S350 66 420 61" fill="none" stroke="url(#ice)" opacity=".64"/>'
  }
  return s + '</svg>'
}
