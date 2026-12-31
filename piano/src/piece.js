// piece.js — where each bar of a piece falls. Bars need not be the same length.

/** Give every bar its metre, its length and its place, in sixteenths. */
export function layOut(piece) {
  let start = 0;
  for (const bar of piece.bars) {
    bar.meter ||= piece.meter;
    bar.len = (bar.meter[0] / bar.meter[1]) * 16;
    bar.start = start;
    start += bar.len;
  }
  piece.total = start;
  return piece;
}
