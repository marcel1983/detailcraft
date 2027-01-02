/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tool-icons.js — DetailCraft's own drawings for its tools. Original artwork, one family on a 24 x 24 grid: what is modeled is drawn as it is (an I shape, a plate with its
 * holes, concrete with its bars), in ink; what the command adds or changes is blue. Concrete is tinted, steel is line only, so the two materials are told apart at a glance.
 *
 * An icon is named as the others are, by a class: `bi bi-dc-column`. It is drawn with two masks, in the ink and in the blue of the theme, so it follows light and dark
 * and a tool that is off, in every bar and menu that draws `<i class="bi …">`.
 *
 *   ICONS[name] = [ink, blue]   SVG shapes; `class` f = filled, g = the tint of concrete, d = dashed, h = faint (what is there already)
 *   iconCss() → the rules       installIcons(document) puts them in the page, once
 */
const I = {
  // ---- members and plates ----
  column: ['<path d="M8 2.500h8M8 18h8M9 2.500V18M15 2.500V18M12 2.500V18"/>', '<path d="M5 18.500h14v3H5z"/>'],
  beam: ['<path d="M3.500 7h17v2.500h-17zM3.500 14.500h17V17h-17zM3.500 9.500v5M20.500 9.500v5"/>', '<path d="M1.500 4v16M22.500 4v16"/>'],
  brace: ['<path class="h" d="M3.500 2.500v19M20.500 2.500v19M3.500 4h17"/>', '<path d="M4.500 18.500 18 5h2v2L6.500 20.500h-2z"/>'],
  plate: ['<path d="M3 14.500 9.500 6H21l-6.500 8.500zM3 14.500v3h11.500L21 9V6M14.500 14.500v3"/>', '<circle cx="9" cy="12" r="1"/><circle cx="15" cy="8.500" r="1"/>'],
  shape: ['<path d="M4 20V9l6-5.500h10V14l-6 6z"/>', '<path class="f" d="M2.500 18.500h3v3h-3zM2.500 7.500h3v3h-3zM8.500 2h3v3h-3zM18.500 2h3v3h-3zM18.500 12.500h3v3h-3zM12.500 18.500h3v3h-3z"/>'],
  taper: ['<path d="M2.500 5h19M2.500 7.500h19M2.500 5v16.500M21.500 5v9.500"/>', '<path d="M2.500 19 21.500 12M2.500 21.500 21.500 14.500"/>'],
  bolt: ['<path d="M5.500 3h13v5h-13zM10 3v5M14 3v5M9.500 8v13h5V8"/>', '<path d="m9.500 13 5 1.500M9.500 15.500l5 1.500M9.500 18l5 1.500"/>'],
  weld: ['<path d="M2.500 17h19v4h-19zM10 3h4v14h-4z"/>', '<path class="f" d="M14 11.500 19.500 17H14zM10 11.500 4.500 17H10z"/>'],
  handweld: ['<path d="M3 9.500h18v10H3z"/>', '<path d="M3 9.500c1-3 2-3 3 0 1-3 2-3 3 0 1-3 2-3 3 0 1-3 2-3 3 0 1-3 2-3 3 0 1-3 2-3 3 0"/>'],
  grids: ['<path d="M9 7.500V22M17 7.500V22M7.500 11H22M7.500 18H22"/>', '<circle cx="9" cy="4.500" r="2.500"/><circle cx="17" cy="4.500" r="2.500"/><circle cx="4.500" cy="11" r="2.500"/><circle cx="4.500" cy="18" r="2.500"/>'],
  // ---- concrete ----
  rccolumn: ['<path class="g" d="M6.500 2.500h11v19h-11z"/><path d="M6.500 2.500h11v19h-11z"/>', '<path d="M9.500 2.500v19M14.500 2.500v19M9.500 7h5M9.500 12h5M9.500 17h5"/>'],
  rcbeam: ['<path class="g" d="M1.500 6.500h21v11h-21z"/><path d="M1.500 6.500h21v11h-21z"/>', '<path d="M1.500 9.500h21M1.500 14.500h21M6 9.500v5M12 9.500v5M18 9.500v5"/>'],
  footing: ['<path class="g" d="M2.500 15h19v6.500h-19zM8.500 8h7v7h-7z"/><path d="M8.500 15V8h7v7M2.500 15h19v6.500h-19z"/>', '<path d="M4.500 19h15M10.500 3.500V17M13.500 3.500V17"/>'],
  wall: ['<path class="g" d="M3 9l5.500-5H21v11.500L15.500 21H3z"/><path d="M3 9h12.500v12H3zM3 9l5.500-5H21L15.500 9M21 4v11.500L15.500 21"/>', '<path d="M6 12v6M9.250 12v6M12.500 12v6M5 15h8.500"/>'],
  slab: ['<path class="g" d="M1.500 12.500 8.500 6h14v4l-7 6.500h-14z"/><path d="M1.500 12.500 8.500 6h14l-7 6.500zM1.500 12.500v4h14l7-6.500V6M15.500 12.500v4"/>', '<path d="m6 11 4-3.500M10 11l4-3.500M14 11l4-3.500"/>'],
  opening: ['<path class="g" d="M2.500 4h19v17H16V8.500H8V21H2.500z"/><path d="M8 21H2.500V4h19v17H16"/>', '<path d="M8 21V8.500h8V21"/><circle class="f" cx="13.200" cy="15" r="1.200"/>'],
  gwall: ['<path class="d" d="M3 9h12.500v12H3zM3 9l5.500-5H21L15.500 9M21 4v11.500L15.500 21"/>', '<path d="M6.500 21v-7h4v7"/>'],
  mwall: ['<path class="g" d="M2.500 4h19v16h-19z"/><path d="M2.500 4h19v16h-19zM2.500 9.330h19M2.500 14.670h19"/>', '<path d="M12 4v5.330M7.250 9.330v5.340M16.750 9.330v5.340M12 14.670V20"/>'],
  mtie: ['<path class="h" d="M8 9.500h13.500M8 15h13.500M14.500 4v5.500M18 9.500V15M14.500 15v5"/><path d="M8 4h13.500v16H8"/>', '<path d="M2.500 2.500H8v19H2.500zM2.500 7H8M2.500 12H8M2.500 17H8"/>'],
  gwallsee: ['<path class="d" d="M3 9V7l5-4h13v9M3 9V7h13v2M16 7l5-4"/>', '<path d="M3 17c4-5 14-5 18 0c-4 5-14 5-18 0zM12 15.200a1.800 1.800 0 1 0 0 3.600a1.800 1.800 0 0 0 0-3.600z"/>'],
  bar: ['<path class="g" d="M2 4h20v16H2z"/><path class="h" d="M2 4h20v16H2z"/>', '<path d="M8 8.500H5.500V16h13V8.500H16"/>'],
  concrete: ['<path class="g" d="M4 3h16v18H4z"/><path d="M4 3h16v18H4z"/>', '<path d="M7 6h10v12H7z"/><circle class="f" cx="8.500" cy="7.500" r="1.200"/><circle class="f" cx="15.500" cy="7.500" r="1.200"/><circle class="f" cx="8.500" cy="16.500" r="1.200"/><circle class="f" cx="15.500" cy="16.500" r="1.200"/><circle class="f" cx="12" cy="16.500" r="1.200"/>'],
  dapped: ['<path class="g" d="M1.500 5h21v6h-7v8h-14z"/><path d="M1.500 5h21v6h-7v8h-14"/>', '<path d="M3 16.500h9.500V8H20M10 8v8.500"/>'],
  corbel: ['<path class="g" d="M3 2h8v5h10v4l-10 7v4H3z"/><path d="M3 2v20M11 2v5h10v4l-10 7v4"/>', '<path d="M5.500 9.500h13v1L9 17"/>'],
  congestion: ['<path class="g" d="M3 3h18v18H3z"/><path d="M3 3h18v18H3z"/>', '<circle class="f" cx="7" cy="8" r="1.600"/><circle class="f" cx="10.500" cy="8" r="1.600"/><circle class="f" cx="14" cy="8" r="1.600"/><circle class="f" cx="17.500" cy="8" r="1.600"/><path d="M7 16h10.500M7 16l2-1.500M7 16l2 1.500M17.500 16l-2-1.500M17.500 16l-2 1.500"/>'],
  // ---- connections: what they join is faint, the connection blue ----
  node: ['<path d="M4 2v20M8 2v20M8 9h14.500M8 16h14.500"/>', '<path class="d" d="M2 5.500h13v14H2z"/>'],
  endplate: ['<path class="h" d="M3 2v20M7 2v20"/><path d="M10.500 8h12M10.500 16.500h12"/>', '<path d="M7.500 4.500h3v15.500h-3z"/><path d="M5 7h7.500M5 17.500h7.500"/>'],
  baseplate: ['<path class="h" d="M8 2v13M16 2v13M12 2v13"/>', '<path d="M3.500 15h17v3h-17zM6.500 12.500V22M17.500 12.500V22"/>'],
  sheartab: ['<path class="h" d="M3 2v20M7 2v20"/><path d="M9.500 5h13M9.500 19h13M9.500 5v14"/>', '<path d="M7 7.500h8.500v9H7z"/><circle class="f" cx="12.500" cy="9.800" r="1.100"/><circle class="f" cx="12.500" cy="14.200" r="1.100"/>'],
  clipangle: ['<path class="h" d="M2 5h20M2 5V2M22 5V2"/><path d="M11 9v13M13 9v13"/>', '<path d="M2.500 6.500h7V17M14.500 17V6.500h7M4.500 5v3M19.500 5v3M7.500 13h9"/>'],
  tee: ['<path class="h" d="M2 5h20M2 5V2M22 5V2"/><path d="M12.500 11v11M15 11v11"/>', '<path d="M4 6.500h15M10.800 6.500V18M6 5v3M17 5v3M9 14h7.500"/>'],
  flangeplate: ['<path class="h" d="M3 2v20M7 2v20"/><path d="M9.500 8.500h13M9.500 16h13M9.500 8.500V16"/>', '<path d="M7 5h11v2H7zM7 17.500h11v2H7zM12 4v4.500M15.500 4v4.500M12 16v4.500M15.500 16v4.500"/>'],
  weldflange: ['<path class="h" d="M3 2v20M7 2v20"/><path d="M8 7h14.500M8 17.500h14.500"/>', '<path class="f" d="M7 2.500 12.500 7H7zM7 22l5.500-4.500H7z"/>'],
  beamplate: ['<path class="h" d="M10 8h4M10 22h4M12 8v14"/><path d="M1.500 9.500H9V17H1.500M22.500 9.500H15V17h7.500"/>', '<path d="M4 5h16v2.500H4zM6.500 4v5M17.500 4v5"/>'],
  capplate: ['<path d="M1.500 5h21M1.500 8.500h21"/><path class="h" d="M8 14.500V22M16 14.500V22M12 14.500V22"/>', '<path d="M4 11h16v3H4zM6.500 7v9M17.500 7v9"/>'],
  hatplate: ['<path class="h" d="M8 9.500V22M16 9.500V22M12 9.500V22"/>', '<path d="M3.500 6h17v3.500h-17z"/><path class="f" d="M8 9.500V13L4.500 9.500zM16 9.500V13l3.500-3.500z"/>'],
  bracing: ['<path class="h" d="M3 2v20M3 12h19"/><path d="M12.500 5.500 18 1.500M14.500 8 21 3.500M12.500 18.500 18 22.500M14.500 16 21 20.500"/>', '<path d="M4 3.500h5L15 9v6l-6 5.500H4z"/>'],
  gusset: ['<path class="h" d="M3 2v20M3 21h19"/><path d="M11 10.500 18 3M14 13.500 21 6"/>', '<path d="M4 7.500 13.500 10.500 17 20H4z"/>'],
  embed: ['<path class="g" d="M2 2h9v20H2z"/><path d="M11 2v20M2 2v20"/><path class="h" d="M15 9h8M15 15.500h8"/>', '<path d="M11 6h3v12.500h-3zM11 9H5M11 15.500H5M5 7.500v3M5 14v3"/>'],
  joistseat: ['<path class="h" d="M5 14.500h14M5 21.500h14M12 14.500v7"/><path d="M1.500 3.500h21M1.500 6h21M15 6l5 5"/>', '<path d="M6 6v8h12M6 14l2.500 0M18 14v-3H8.500V6"/>'],
  purlincleat: ['<path class="h" d="M2 16h20M2 21.500h20"/><path d="M15 3.500h-4v10h4M15 3.500V6M15 13.500V11"/>', '<path d="M8.500 5v11M8.500 16H3.500M8.500 7.500H13M8.500 11.500H13"/>'],
  splice: ['<path d="M11.500 6h-10M11.500 18h-10M11.500 6v12M12.500 6h10M12.500 18h10M12.500 6v12"/>', '<path d="M6 8.500h12v7H6z"/><circle class="f" cx="8.800" cy="12" r="1.200"/><circle class="f" cx="15.200" cy="12" r="1.200"/>'],
  mitre: ['<path d="M2 3.500h19.500V22M2 9.500h13.500V22"/>', '<path d="m15.500 9.500 6-6"/>'],
  tiefooting: ['<path class="g" d="M2 15.500h20V22H2z"/><path d="M2 15.500h20V22H2z"/><path class="h" d="M9 2v7M15 2v7"/>', '<path d="M5 9h14v2.500H5zM7.500 7v11.500H10M16.500 7v11.500H14"/>'],
  tierod: ['<path d="M9 13.500 19.500 3M10.500 15 21 4.500"/>', '<path d="m3 17 4.500-5 4.500 4.500L7 21z"/><circle cx="6.800" cy="17.200" r="1.200"/>'],
  turnbuckle: ['<path d="M1.500 12H8M16 12h6.500"/>', '<path d="M6 8.500h12v7H6zM9 12h6"/>'],
  slot: ['<path d="M2 6h20v12H2zM2 6v12"/>', '<path d="M2 10.500h11a1.500 1.500 0 0 1 0 3H2"/>'],
  thruplate: ['<path class="h" d="M8 2.500h8v19H8z"/><path d="M1.500 8H5v8.500H1.500M22.500 8H19v8.500h3.500"/>', '<path d="M3 10.500h18V14H3z"/>'],
  boltlength: ['<path d="M7 3h10v4H7zM10 7v14h4V7"/>', '<path d="M20 7v14M18 7h4M18 21h4M4.500 10v8M3 11.500 4.500 10 6 11.500M3 16.500 4.500 18 6 16.500"/>'],
  similar: ['<path d="M2 4h9v7H2z"/>', '<path d="M13.500 13h8.500v7h-8.500zM14 7.500h4V11M16.300 9.500 18 11.200l1.700-1.700M6.500 13.500v4H11M9.300 15.800 11 17.500l-1.700 1.700"/>'],
  connectall: ['<path d="M3 5v17M21 5v17M3 7h18M3 14.500h18"/>', '<circle class="f" cx="3" cy="7" r="2.300"/><circle class="f" cx="21" cy="7" r="2.300"/><circle class="f" cx="3" cy="14.500" r="2.300"/><circle class="f" cx="21" cy="14.500" r="2.300"/>'],
  // ---- assistants ----
  portal: ['<path d="M3 22V10l9-6 9 6v12M6 22V12l6-4 6 4v10"/>', '<path d="M1.500 22h6M16.500 22h6M3 10l4 1M21 10l-4 1"/>'],
  truss: ['<path d="M1.500 18.500h21L12 5.500z"/>', '<path d="M12 5.500v13M6.800 12v6.500L12 11.500l5.200 7V12"/>'],
  purlins: ['<path class="h" d="M2.500 21 9 3.500M15 21l6.500-17.500"/>', '<path d="M5 17.500h13M7 12h13M9 6.500h13"/>'],
  deck: ['<path d="M2 10V5h20v5"/>', '<path class="h" d="M2 13h3l1.500 4h3l1.500-4h3l1.500 4h3l1.500-4H22"/><path d="M4 21h16"/>'],
  studribs: ['<path d="M2 20h20M9.500 16.500V6.500M14.500 16.500V6.500M7.500 5.500h4M12.500 5.500h4"/>', '<path class="h" d="M2 11h3l1.500 5.500h11L19 11h3"/>'],
  pourstop: ['<path d="M7 19h10V4h-3.500"/>', '<path class="h" d="M2 4h11.500M2 19h5M14 8.500h-11M14 13.500h-11"/>'],
  gutter: ['<path d="M3 5v6.500h11.500V7.500M7 11.500v5l6 3V23M10.500 11.500v3l6 3V23"/>', '<path class="h" d="M5 2.500 20.500 2M5 5.500h7.500"/>'],
  sheetprofile: ['<path d="M1.500 13.500h3L7 7.500h3l2.500 6h2L17 7.500h3l2.500 6"/>', '<path d="M8.500 17v4M18.500 17v4M8.500 19h10"/>'],
  sheets: ['<path d="M2 15.500 7.500 4H22l-5.500 11.500z"/>', '<path class="h" d="M5.600 15.500 11.100 4M9.200 15.500 14.700 4M12.800 15.500 18.300 4"/><path d="M2 15.500V21M16.500 15.500V21M2 18.500h14.500"/>'],
  platform: ['<path d="M2 12.500h20M2 15h20M4.500 15v7M19.500 15v7"/>', '<path d="M3 12.500V4h18v8.500M3 8h18M9 4v8.500M15 4v8.500"/>'],
  rack: ['<path d="M4 2v20M20 2v20M4 9.500h16M4 17.500h16"/>', '<circle cx="8.500" cy="6.700" r="2"/><circle cx="15" cy="6.700" r="2"/><circle cx="12" cy="14.700" r="2"/>'],
  spiral: ['<path d="M12 2v20"/>', '<path d="M12 20.500c6 0 8.500-1.500 8.500-3S16 15 12 15s-8.500-1-8.500-2.800S8 9.500 12 9.500s8.500-1 8.500-2.800S16 4 12 4"/>'],
  stair: ['<path d="M2.500 21.500H7V17h4.500v-4.500H16V8h5.500"/>', '<path d="M4.500 15.500 18 2.500M7 17v-4M11.500 12.500v-4M16 8V4.500"/>'],
  tank: ['<path d="M4 7.500v12c0 1.400 3.600 2.500 8 2.500s8-1.100 8-2.500v-12M4 13.500c0 1.400 3.600 2.500 8 2.500s8-1.100 8-2.500"/>', '<path d="M4 7.500 12 2l8 5.500c0 1.400-3.600 2.500-8 2.500s-8-1.100-8-2.500z"/>'],
  shell: ['<path d="M5 20.500c-5-8 1-17 9-17M9 22c-3.500-7 1-13.500 9-13.500M5 20.500 9 22M14 3.500l4 5"/>', '<path d="M17 15.500a5 5 0 0 1-5 5M12 18.500v4l-2.500-2zM17 15.500h-2.500M17 15.500h2.500"/>'],
  // ---- changing what is modeled ----
  move: ['<path class="h" d="M2 3.500h11V7H2z"/><path d="M11 17h11v3.500H11z"/>', '<path d="M5.500 9.500v9H9M7 16.500l2 2-2 2"/>'],
  duplicate: ['<path d="M2 4h13v4.500H2z"/>', '<path d="M8 15h14v4.500H8zM19 3.500v7M15.500 7h7"/>'],
  rotate: ['<path class="h" d="M3 17h15v4H3z"/><path d="m4 14.500 10.500-10L17 7.200 6.700 17z"/>', '<path d="M20.500 15.500a13 13 0 0 0-3-8M15.500 13l5 3 2-5"/>'],
  mirror: ['<path d="M9 5v14H2z"/>', '<path class="d" d="M12 2v20"/><path d="M15 5v14h7z"/>'],
  array: ['<path d="M2 3h5v5H2z"/>', '<path d="M9.500 3h5v5h-5zM17 3h5v5h-5zM2 9.700h5v5H2zM9.500 9.700h5v5h-5zM17 9.700h5v5h-5zM2 16.500h5v5H2zM9.500 16.500h5v5h-5zM17 16.500h5v5h-5z"/>'],
  trim: ['<path d="M1.500 9h11M1.500 15h11M1.500 9v6"/><path class="h d" d="M13 9h5M13 15h5"/>', '<path d="M19.500 2v20M12.500 12H17M15 10l2 2-2 2"/>'],
  split: ['<path d="M1.500 9H9v6H1.500zM15 9h7.500v6H15z"/>', '<path class="d" d="M12 2v20"/>'],
  join: ['<path d="M1.500 9H9M1.500 15H9M1.500 9v6M22.500 9H15M22.500 15H15M22.500 9v6"/>', '<path d="M9 9h6M9 15h6M12 2.500v4M10 5l2 2 2-2M12 21.500v-4M10 19l2-2 2 2"/>'],
  holes: ['<path d="M2 4.500h20v15H2z"/>', '<circle cx="6.500" cy="9" r="1.500"/><circle cx="12" cy="9" r="1.500"/><circle cx="17.500" cy="9" r="1.500"/><circle cx="6.500" cy="15" r="1.500"/><circle cx="12" cy="15" r="1.500"/><circle cx="17.500" cy="15" r="1.500"/>'],
  profile: ['<path d="M1.500 4h8M1.500 20h8M5.500 4v16"/>', '<path d="M13.500 8.500H22M19.500 6 22 8.500 19.500 11M22 15.500h-8.500M16 13l-2.500 2.500L16 18"/>'],
  samematerial: ['<path d="M2 3h9v4H2zM2 10h9v4H2zM2 17h9v4H2z"/>', '<path d="M14.500 5h7.500M14.500 12h7.500M14.500 19h7.500"/>'],
  samephase: ['<path d="M2 20h5v-5H2zM9.500 20h5V9.500h-5z"/>', '<path d="M17 20h5V3h-5z"/>'],
  samemark: ['<path d="M2 12V3h9l11 11-8.500 8.500z"/>', '<circle class="f" cx="6.500" cy="7.500" r="1.600"/><path d="m11 14 4-4M13.500 16.500l4-4"/>'],
  // ---- looking and checking ----
  plan: ['<path d="M3 3h18v18H3z"/>', '<path d="M3 12h18M12 3v18"/><path class="f" d="M1.500 1.500h3v3h-3zM10.500 1.500h3v3h-3zM19.500 1.500h3v3h-3zM1.500 10.500h3v3h-3zM19.500 10.500h3v3h-3zM1.500 19.500h3v3h-3zM10.500 19.500h3v3h-3zM19.500 19.500h3v3h-3z"/>'],
  elevation: ['<path d="M4 4v17M12 4v17M20 4v17M4 5h16M4 12h16"/>', '<path d="M1 21.500h22"/>'],
  clash: ['<path d="M1.500 9h21M1.500 15h21"/><path d="M9 1.500v21M15 1.500v21"/>', '<path class="f" d="M9 9h6v6H9z"/>'],
  measure: ['<path class="h" d="M3 4v7M21 4v7M3 20h18"/>', '<path d="M3 13.500h18M6 10.800l-3 2.700 3 2.700M18 10.800l3 2.700-3 2.700"/>'],
  // ---- drawings, lists and files ----
  ga: ['<path d="M2 3h20v18H2z"/><path d="M5.500 6v9.500M10.500 6v9.500M15.500 6v5M4 8.500h14M4 13h9"/>', '<path d="M14 14.500h8M14 14.500V21"/>'],
  shop: ['<path d="M2 3h20v18H2z"/><path d="M5 7h14v4.500H5z"/>', '<path d="M5 16h14M5 14.500v3M19 14.500v3"/>'],
  rcsheet: ['<path d="M2 3h20v18H2z"/><path class="g" d="M5 6.500h14v7H5z"/>', '<path d="M5 8.500h14M5 11.500h14M8.500 8.500v3M12 8.500v3M15.500 8.500v3M5 17h9"/>'],
  sheetlist: ['<path d="M2 9 5.500 3H21l-3.500 6zM2 13.500h20M2 18h20M2 22h20"/>', '<path class="h" d="M6.500 9 10 3M11 9l3.500-6"/><path d="M7.500 13.500V22"/>'],
  bom: ['<path d="M2 3h20v18H2zM2 8h20M2 14.500h20M8.500 3v18"/>', '<path d="M3.800 10h3M3.800 12.500h3M5.300 10v2.500M3.800 16.500h3M3.800 19h3M5.300 16.500V19"/>'],
  takeout: ['<path d="M13 6V2H2v20h11v-4M5 7h5M5 11h4M5 15h5"/>', '<path d="M12 12h9.500M18 8.500 21.500 12 18 15.500"/>'],
  steelfill: ['<path class="h" d="M2 21.500h20"/>', '<path class="f" d="M5 3h14v3.500h-5v10h5V20H5v-3.500h5v-10H5z"/>'],
  steelxray: ['<path d="M5 3h14v3.500h-5v10h5V20H5v-3.500h5v-10H5z"/>', '<path class="d" d="M2 8 22 8M2 15 22 15"/>'],
  steelwire: ['<path class="h" d="M8.500 2h13v3M21.500 5v12h-3"/>', '<path d="M3 5h13v3h-5v9h5v3H3v-3h5V8H3zM3 5l5.500-3M16 5l5.500-3M16 20l5.500-3"/>'],
  concretefill: ['<path class="g" d="M4 7h12v13H4z"/><path d="M4 7l4-4h12v13l-4 4"/>', '<path class="f" d="M4 7h12v13H4z"/>'],
  concretexray: ['<path class="g" d="M4 7h12v13H4z"/><path d="M4 7h12v13H4zM4 7l4-4h12l-4 4M20 3v13l-4 4"/>', '<path class="d" d="M8 3v13h12M8 16l-4 4"/>'],
  concretewire: ['<path class="h" d="M8 3v13h12M8 16l-4 4"/>', '<path d="M4 7h12v13H4zM4 7l4-4h12l-4 4M20 3v13l-4 4"/>'],
  numbering: ['<path d="M11 2.500h10.500V13L12 22 2.500 12.500z"/><circle cx="17.500" cy="6.500" r="1.500"/>', '<path d="m8.500 12 1.500-1v5.500M8.500 16.500h3"/>'],
  bomcsv: ['<path d="M4 2h11l5 5v6M4 2v20h7M15 2v5h5M7.500 11h8M7.500 15H12"/>', '<path d="M17.500 14v7.500M14.500 18.500l3 3 3-3"/>'],
  bending: ['<path d="M2 3h20v18H2z"/>', '<path d="M5 6.500v4.500h7V6.500M14.500 9H19M5 14v3h5M14.500 16H19"/>'],
  mesh: ['<path class="g" d="M3 3h18v18H3z"/>', '<path d="M6 2v20M12 2v20M18 2v20M2 6h20M2 12h20M2 18h20"/>'],
  weldlist: ['<path d="M2 3h20v18H2zM12 7.500h7M12 16.500h7"/>', '<path d="M4.500 9.500h5L4.500 5zM4.500 18.500h5L4.500 14z"/>'],
  cutfile: ['<path d="M2 5h20v14H2z"/>', '<path class="d" d="M5.500 8h7v8h-7z"/><circle cx="17.500" cy="12" r="2.200"/>'],
  nccheck: ['<path d="M2 6h13v6H2zM2 6v6M5.500 9h.1M9 9h.1"/>', '<path d="m11.500 17.500 3.500 3.500 7-8"/>'],
};
export const ICONS = Object.freeze(I);

const LOOK = { f: 'fill="#000" stroke="none"', g: 'fill="#000" fill-opacity=".16" stroke="none"', d: 'stroke-dasharray="2.500 2"', h: 'stroke-opacity=".5"' };
/** One layer as a mask image: only how opaque it is counts, the colour comes from the page. */
function layer(shapes) {
  const s = shapes.replace(/class="([^"]+)"/g, (_, c) => c.split(' ').map((k) => LOOK[k]).join(' '));
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="1.500" stroke-linecap="round" stroke-linejoin="round">${s}</svg>`)}")`;
}
export function iconCss() {
  const each = Object.entries(I).map(([k, [ink, blue]]) => `.bi-dc-${k}{--dc-i:${layer(ink)};--dc-b:${layer(blue)}}`).join('\n');
  return `i.bi[class*="bi-dc-"]{position:relative;display:inline-block;width:1.25em;height:auto;aspect-ratio:1;vertical-align:-.25em}
i.bi[class*="bi-dc-"]::before,i.bi[class*="bi-dc-"]::after{content:"";position:absolute;inset:0;width:100%;height:100%;margin:0;background:var(--ink,currentColor);-webkit-mask:var(--dc-i) center/contain no-repeat;mask:var(--dc-i) center/contain no-repeat}
i.bi[class*="bi-dc-"]::after{background:var(--layer-blue,#1e48c8);-webkit-mask-image:var(--dc-b);mask-image:var(--dc-b)}
:is(.cc-in-tool[aria-pressed="true"],.cc-in-menu>summary:hover,.cc-in-menu[open]>summary) i.bi[class*="bi-dc-"]::before{background:currentColor}
:is(.cc-in-tool[aria-pressed="true"],.cc-in-menu>summary:hover,.cc-in-menu[open]>summary) i.bi[class*="bi-dc-"]::after{background:color-mix(in srgb,currentColor 55%,var(--layer-blue,#1e48c8))}
:is(:disabled,[aria-disabled="true"],.is-disabled)>i.bi[class*="bi-dc-"]{opacity:.4}
.ws-tool>i.ws-icon-bi[class*="bi-dc-"]{display:block;font-size:1.375rem;width:1.75rem}
:is(.ws-stack .ws-tool,.ws-tool.ws-compact)>i.ws-icon-bi[class*="bi-dc-"]{width:1.25rem}
.ws-quick .ws-tool>i.ws-icon-bi[class*="bi-dc-"]{width:1.125rem}
@media (forced-colors:active){i.bi[class*="bi-dc-"]::before,i.bi[class*="bi-dc-"]::after{background:CanvasText;forced-color-adjust:none}}
${each}`;
}
/** Puts the drawings in the page. */
export function installIcons(doc) {
  if (!doc?.head || doc.getElementById('dc-tool-icons')) return;
  const s = doc.createElement('style'); s.id = 'dc-tool-icons'; s.textContent = iconCss(); doc.head.append(s);
}
