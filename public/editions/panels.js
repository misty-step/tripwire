// The quiet gap in the middle is the white knockout around the game.
// Keep each row of dots on one path, even on the eight-cover gallery.
const paper = "var(--paper)";
const ink = "var(--ink)";
const red = "var(--a)";
const gold = "var(--b)";
const pink = "var(--c)";

function halftone(x, y, angle, color, width, rows, pitch) {
  const lines = Array.from({ length: rows }, (_, i) => {
    const length = width - Math.floor((width * i) / (rows * 1.42));
    const weight = pitch * 0.8 * (1 - i / rows);
    return `<path d="M${((i % 2) * pitch) / 2} ${i * pitch}h${length}" stroke-width="${weight.toFixed(1)}"/>`;
  });
  return `<g transform="translate(${x} ${y}) rotate(${angle})" stroke="${color}" stroke-linecap="round" stroke-dasharray=".1 ${pitch - 0.1}">${lines.join("")}</g>`;
}

// Slightly slip the outline towards the center of the spread.
function slash(d, color, x, y) {
  return `<path d="${d}" fill="${color}"/><path d="${d}" fill="none" stroke="${ink}" stroke-width="3.5" stroke-linejoin="round" transform="translate(${x} ${y})"/>`;
}

export const pageArt = `
  <path fill="${gold}" d="M-10-10H338L225 18 475 86 197 49 279 113 70 52 115 129 43 107 4 271-10 264Z"/>
  <path fill="${pink}" d="M-12 92 199 162 106 161 118 177 32 151 39 295-12 347Z"/>
  ${halftone(9, -19, 16, red, 365, 10, 14)}
  ${slash("M-12 84 95 135 58 135 159 187 35 163 67 221-12 177Z", gold, 4, 6)}
  <path fill="${red}" d="M-4 101 45 139 19 137 80 168-6 143ZM106 93 213 122 131 90Z"/>
  <path fill="${ink}" d="M-5 263 85 300 43 293 94 332 12 294 29 295-4 278ZM5 242 60 278 32 250ZM331 32 500 89 398 42 402 53Z"/>
  <path fill="${paper}" d="M0 75 103 104 67 81 192 107 110 73 133 89Z"/>

  <path fill="${pink}" d="M1010-8 1198 59 1088 59 1306 117 1193 155 1320 144 1260 245 1398 201 1451 315V-8Z"/>
  ${halftone(1474, 161, 195, red, 418, 11, 15)}
  <path fill="${ink}" d="M1149 2 938 71 1113 27 1102 41ZM1445 85 1211 189 1340 147 1309 177 1450 118Z"/>
  ${slash("M1455 123 1320 219 1385 203 1303 324 1415 235 1388 282 1455 249Z", red, -5, -1)}
  <path fill="${gold}" d="M1448 156 1379 202 1428 180 1368 250 1420 213 1413 233 1448 216Z"/>
  <path fill="${ink}" d="M1443 308 1333 371 1392 352 1385 368 1444 343ZM1428 285 1372 335 1397 302Z"/>
  ${halftone(1474, 338, 107, pink, 214, 8, 13)}

  <path fill="${pink}" d="M-10 398 57 484 35 481 82 600 28 569 161 788 197 759 323 904H-10Z"/>
  ${halftone(-31, 705, -100, red, 283, 9, 14)}
  ${slash("M-9 516 63 581 19 572 100 699 37 662 163 803 53 749 75 785-9 741Z", gold, 5, -4)}
  <path fill="${red}" d="M-6 584 65 659 12 634 104 767 0 692ZM-8 804 46 816 16 781 176 859 142 812 351 912H-8Z"/>
  <path fill="${ink}" d="M-3 408 90 464 32 445 49 465-2 437ZM2 504 74 554 11 487ZM69 699 199 805 139 747 151 748 82 694ZM324 904 198 779 366 904Z"/>
  ${halftone(164, 900, -27, red, 328, 7, 13)}
  <path fill="${gold}" d="M348 902 517 778 475 833 663 765 495 870 566 858 512 902Z"/>
  <path fill="${ink}" d="M422 902 604 808 491 880 534 870 466 902ZM571 902 705 810 597 902Z"/>

  <path fill="${gold}" d="M1452 493 1342 566 1394 561 1266 751 1146 764 1170 793 925 909H1452Z"/>
  ${halftone(1443, 876, 198, red, 379, 10, 15)}
  ${slash("M1454 539 1323 638 1382 622 1215 803 1369 718 1327 777 1454 724Z", pink, -6, -3)}
  <path fill="${red}" d="M1444 571 1360 647 1402 624 1265 770 1399 682 1368 734 1446 683Z"/>
  <path fill="${ink}" d="M1448 439 1327 480 1410 461 1379 483 1449 459ZM1445 481 1354 535 1412 513ZM1425 554 1266 686 1358 626 1352 616ZM1382 776 1311 829 1415 783ZM1281 894 1379 826 1353 860 1430 839 1313 900Z"/>
  <path fill="${paper}" d="M1443 620 1376 679 1443 641ZM1440 750 1340 805 1404 785 1376 815 1440 792Z"/>
  <path fill="${ink}" d="M896 909 1100 810 1008 874 1145 844 1023 907Z"/>
  <path fill="${red}" d="M799 907 1003 839 864 911Z"/>
`;
