// star-battle v0.2.12 Star Wars style units (procedural canvas drawing).
// Local space: origin = feet, facing +x, sprite box x -42..42, y -40..20.
const SW = {};

  const OL = "#14181d";
  function P(e, d, fill, stroke = OL, lw = 0.8) {
    const p = new Path2D(d);
    if (fill) { e.fillStyle = fill; e.fill(p); }
    if (stroke) { e.strokeStyle = stroke; e.lineWidth = lw; e.lineJoin = "round"; e.lineCap = "round"; e.stroke(p); }
  }
  function EL(e, fill, x, y, rx, ry, rot = 0, stroke = null, lw = 0.6) {
    e.beginPath(); e.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    if (fill) { e.fillStyle = fill; e.fill(); }
    if (stroke) { e.strokeStyle = stroke; e.lineWidth = lw; e.stroke(); }
  }
  function LN(e, color, lw, pts, dash) {
    e.save(); e.strokeStyle = color; e.lineWidth = lw; e.lineCap = "round"; e.lineJoin = "round";
    if (dash) e.setLineDash(dash);
    e.beginPath(); e.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) e.lineTo(pts[i], pts[i + 1]);
    e.stroke(); e.restore();
  }
  function LIMB(e, color, lw, pts, outline = OL) {
    LN(e, outline, lw + 1.5, pts);
    LN(e, color, lw, pts);
  }
  function GR(e, y0, y1, ...stops) {
    const g = e.createLinearGradient(0, y0, 0, y1);
    stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
    return g;
  }
  function RR(e, x, y, w, h, r) { e.beginPath(); e.roundRect(x, y, w, h, r); }

  // ---------------- Rebel trooper ----------------
  const RB = {
    helm: "#8a5a30", helmHi: "#a9744a", helmDk: "#5e3a1c",
    suit: "#d9c9a3", suitHi: "#ece0c2", suitDk: "#b3a07c",
    vest: "#6f7a55", vestDk: "#4e583b",
    boot: "#4a3422", skin: "#d9a57a", glove: "#2b2b2e",
  };
  function rebelLegs(e, walk) {
    const w = walk || 0;
    // back leg
    LIMB(e, RB.suitDk, 3.0, [-1.2, -12.5, -3.0 - w * 2.2, -6.8, -4.4 - w * 3.6, -1.6]);
    P(e, "M" + (-6.6 - w * 3.6) + " -2.4 L" + (-3.2 - w * 3.6) + " -2.8 L" + (-2.9 - w * 3.6) + " 0 L" + (-7 - w * 3.6) + " 0 Z", RB.boot, OL, 0.6);
    // front leg
    LIMB(e, RB.suit, 3.2, [1.2, -12.5, 2.4 + w * 2.4, -6.6, 3.2 + w * 3.8, -1.6]);
    P(e, "M" + (1.3 + w * 3.8) + " -2.6 L" + (4.2 + w * 3.8) + " -2.6 L" + (6.0 + w * 3.8) + " -0.9 L" + (6.0 + w * 3.8) + " 0 L" + (1.0 + w * 3.8) + " 0 Z", RB.boot, OL, 0.6);
  }
  function rebelBody(e) {
    // backpack
    P(e, "M-6.6 -19.6 L-4.2 -20 L-4.0 -11.6 L-6.8 -11.4 Q-7.8 -15.5 -6.6 -19.6Z", "#5b4630", OL, 0.7);
    LN(e, "#3a2c1e", 0.5, [-6.9, -15.6, -4.1, -15.8]);
    // torso jumpsuit
    P(e, "M-4.6 -20.4 Q0 -21.6 4.2 -20.2 L4.6 -12.4 Q4.4 -11.2 3.2 -11.2 L-3.6 -11.2 Q-4.8 -11.4 -4.8 -12.6Z",
      GR(e, -21, -11, RB.suitHi, RB.suit, RB.suitDk), OL, 0.8);
    // vest
    P(e, "M-4.5 -20.2 Q0 -21.3 4.1 -20 L3.9 -14.6 L-4.5 -14.6Z", RB.vest, OL, 0.6);
    LN(e, RB.vestDk, 0.5, [-0.2, -20.6, -0.2, -14.6]);
    P(e, "M-4.4 -18.4 L-2.2 -18.4 L-2.2 -16.4 L-4.4 -16.4Z", RB.vestDk, null);
    P(e, "M1.4 -18.4 L3.8 -18.4 L3.8 -16.4 L1.4 -16.4Z", RB.vestDk, null);
    // belt
    P(e, "M-4.8 -13.4 L4.6 -13.4 L4.6 -11.6 L-4.8 -11.6Z", "#4a3522", OL, 0.5);
    P(e, "M-0.8 -13.3 L0.8 -13.3 L0.8 -11.7 L-0.8 -11.7Z", "#b9b2a0", null);
    // hip flap
    P(e, "M-4.4 -11.4 L3.8 -11.4 L3.4 -9.6 L-4.2 -9.6Z", RB.suitDk, OL, 0.5);
  }
  function rebelHead(e) {
    // neck
    P(e, "M-2.2 -21.8 L3.0 -21.8 L3.0 -19.8 L-2.2 -19.8Z", RB.skin, OL, 0.45);
    // helmet shell: full rounded combat helmet with back skirt
    P(e, "M-5.6 -22.6 Q-6.2 -29.6 -0.8 -30.6 Q4.6 -31.0 5.6 -26.6 L5.8 -25.4 L4.6 -25.2 L4.8 -23.0 Q4.4 -22.2 3.2 -22.2 L-4.4 -22.0 Q-5.6 -22.0 -5.6 -22.6Z",
      GR(e, -31, -22, RB.helmHi, RB.helm, RB.helmDk), OL, 0.8);
    // face opening (skin) at front-lower
    P(e, "M1.2 -25.0 L5.2 -25.0 L5.4 -23.6 L5.9 -22.8 L5.0 -22.4 L5.0 -21.6 Q4.4 -20.8 3.2 -20.9 L1.4 -21.0Z", RB.skin, OL, 0.4);
    // goggles: black visor band across the front
    P(e, "M0.4 -27.2 L5.7 -27.0 Q6.1 -26.0 5.6 -25.0 L0.6 -25.1 Q-0.1 -26.1 0.4 -27.2Z", "#111316", OL, 0.4);
    LN(e, "#4b5560", 0.35, [1.6, -26.6, 4.8, -26.4]);
    // strap
    LN(e, "#2a2118", 0.65, [0.2, -26.3, -2.6, -26.8, -5.4, -25.8]);
    // rim line
    LN(e, RB.helmDk, 0.5, [-5.2, -23.0, -1.0, -22.6]);
    // chin strap
    LN(e, "#3a2614", 0.5, [-3.4, -22.2, -0.6, -21.0, 3.0, -21.2]);
    // highlight
    LN(e, "#c08c5e", 0.55, [-3.2, -28.8, -0.8, -29.8, 1.8, -29.4]);
  }
  function rebelRifle(e) {
    // arms
    LIMB(e, RB.suit, 2.4, [1.6, -19.4, 4.0, -16.6, 7.0, -16.0]);
    // blaster: A280-like
    P(e, "M5.4 -17.6 L8.2 -17.8 L8.6 -15.0 L6.2 -14.0 L5.2 -15.2Z", "#3a3d42", OL, 0.5);
    P(e, "M8.0 -17.9 L17.6 -17.9 L17.6 -16.4 L14.0 -16.4 L13.6 -15.6 L10.4 -15.6 L9.8 -16.4 L8.0 -16.4Z",
      GR(e, -18, -15.5, "#6d7278", "#3b3f45", "#1e2126"), OL, 0.55);
    P(e, "M17.4 -18.2 L19.4 -18.2 L19.4 -16.0 L17.4 -16.0Z", "#1b1d21", OL, 0.4);
    P(e, "M9.6 -19.0 L12.4 -19.0 L12.4 -17.9 L9.6 -17.9Z", "#2a2d31", OL, 0.4);
    LN(e, "#8d939a", 0.4, [10.0, -17.3, 16.8, -17.3]);
    EL(e, RB.glove, 7.2, -16.2, 1.3, 1.1);
  }
  function detonator(e, x, y) {
    P(e, "M" + (x - 1.3) + " " + (y - 2.2) + " L" + (x + 1.3) + " " + (y - 2.2) + " L" + (x + 1.3) + " " + (y + 2.2) + " L" + (x - 1.3) + " " + (y + 2.2) + "Z",
      GR(e, y - 2.2, y + 2.2, "#e3e6ea", "#a7adb4", "#5f656c"), OL, 0.5);
    LN(e, "#c8322c", 0.6, [x - 1.2, y, x + 1.2, y]);
    EL(e, "#e23b34", x, y - 2.4, 0.7, 0.5);
  }
  function throwArm(e, ph, sleeve, hand) {
    // ph 0 cocked behind head, 0.5 overhead, 1 released forward
    const pts = [[-7.2, -24.0, -5.0, -21.0], [-1.0, -31.0, -0.2, -24.6], [8.6, -23.6, 4.6, -19.6]];
    const seg = ph < 0.5 ? 0 : 1;
    const t = ph < 0.5 ? ph * 2 : (ph - 0.5) * 2;
    const A = pts[seg], B = pts[seg + 1];
    const hx = A[0] + (B[0] - A[0]) * t, hy = A[1] + (B[1] - A[1]) * t;
    const ex = A[2] + (B[2] - A[2]) * t, ey = A[3] + (B[3] - A[3]) * t;
    LIMB(e, sleeve, 2.4, [0.4, -19.4, ex, ey, hx, hy]);
    EL(e, hand, hx, hy, 1.3, 1.2);
    if (ph < 0.92) detonator(e, hx + (ph < 0.5 ? -0.4 : 0.8), hy - 2.0);
    LIMB(e, sleeve, 2.2, [-1.6, -19.0, 2.0, -17.4, 4.8, -16.4]);
  }
  function rebelThrow(e, ph) { throwArm(e, ph, RB.suit, RB.glove); }
  function rebelTrooper(e, walk, throwPh) {
    e.save();
    e.translate(-(walk || 0) * 0.4, Math.abs(walk || 0) * -0.4);
    rebelLegs(e, walk);
    rebelBody(e);
    if (throwPh === undefined) rebelRifle(e);
    rebelHead(e);
    if (throwPh !== undefined) rebelThrow(e, throwPh);
    e.restore();
  }

  // ---------------- Stormtrooper ----------------
  const ST = {
    white: "#f1f3f5", whiteHi: "#ffffff", shade: "#c3cad1", dark: "#8d969f",
    black: "#111418",
  };
  function stormLegs(e, walk) {
    const w = walk || 0;
    // back leg
    LIMB(e, ST.shade, 3.0, [-1.2, -12.2, -3.0 - w * 2.2, -7.0, -4.2 - w * 3.6, -2.0]);
    EL(e, ST.black, -3.0 - w * 2.2, -7.0, 1.5, 1.2); // knee joint black
    P(e, "M" + (-6.4 - w * 3.6) + " -2.6 L" + (-3.0 - w * 3.6) + " -3.0 L" + (-2.8 - w * 3.6) + " 0 L" + (-6.8 - w * 3.6) + " 0Z", ST.white, OL, 0.6);
    LN(e, ST.black, 0.6, [-6.7 - w * 3.6, -0.3, -2.9 - w * 3.6, -0.3]);
    // front leg
    LIMB(e, ST.white, 3.2, [1.2, -12.2, 2.4 + w * 2.4, -6.8, 3.2 + w * 3.8, -2.0]);
    EL(e, ST.black, 2.4 + w * 2.4, -6.8, 1.5, 1.2);
    P(e, "M" + (1.4 + w * 3.8) + " -2.8 L" + (4.4 + w * 3.8) + " -2.8 L" + (6.2 + w * 3.8) + " -1.0 L" + (6.2 + w * 3.8) + " 0 L" + (1.2 + w * 3.8) + " 0Z", ST.white, OL, 0.6);
    LN(e, ST.black, 0.6, [1.3 + w * 3.8, -0.3, 6.1 + w * 3.8, -0.3]);
    // thigh plates
    P(e, "M-3.6 -12.4 L0.2 -12.4 L-0.4 -8.8 L-4.2 -8.8Z", ST.shade, OL, 0.45);
    P(e, "M0.4 -12.4 L4.0 -12.4 L4.2 -8.8 L0.8 -8.8Z", ST.white, OL, 0.45);
  }
  function stormBody(e) {
    // backpack
    P(e, "M-7.0 -19.8 L-4.4 -20.2 L-4.2 -12.8 L-7.0 -12.6Z", ST.shade, OL, 0.7);
    LN(e, ST.dark, 0.5, [-6.8, -16.4, -4.3, -16.6]);
    // black undersuit at waist gap
    P(e, "M-4.6 -13.6 L4.4 -13.6 L4.4 -11.6 L-4.6 -11.6Z", ST.black, null);
    // torso armor
    P(e, "M-4.6 -20.6 Q0 -21.8 4.4 -20.4 L4.8 -13.6 L-4.8 -13.6Z",
      GR(e, -21, -13.6, ST.whiteHi, ST.white, ST.shade), OL, 0.8);
    // chest detail: two small boxes
    P(e, "M-3.4 -19.2 L-1.2 -19.2 L-1.2 -17.8 L-3.4 -17.8Z", "#3d6fa8", null);
    P(e, "M-0.4 -19.2 L1.2 -19.2 L1.2 -17.8 L-0.4 -17.8Z", "#8b9097", null);
    LN(e, ST.dark, 0.45, [-3.6, -16.4, 3.6, -16.4]);
    // abdomen plate with ridges
    P(e, "M-4.2 -15.4 L4.2 -15.4 L4.4 -13.6 L-4.4 -13.6Z", ST.white, OL, 0.4);
    for (const x of [-2.6, -0.9, 0.8, 2.5]) LN(e, ST.dark, 0.4, [x, -15.2, x, -13.8]);
    // belt
    P(e, "M-4.8 -13.0 L4.6 -13.0 L4.6 -11.6 L-4.8 -11.6Z", ST.black, OL, 0.4);
    P(e, "M-1.2 -13.0 L1.2 -13.0 L1.2 -11.6 L-1.2 -11.6Z", "#9aa1a8", null);
    P(e, "M2.4 -12.9 L3.8 -12.9 L3.8 -11.0 L2.4 -11.0Z", ST.shade, OL, 0.35);
    // codpiece
    P(e, "M-2.6 -11.6 L2.6 -11.6 L2.0 -9.4 L-2.0 -9.4Z", ST.white, OL, 0.45);
  }
  function stormHead(e) {
    // neck black
    P(e, "M-2.6 -21.8 L3.0 -21.8 L3.0 -20.0 L-2.6 -20.0Z", ST.black, null);
    // helmet: rounded dome, slightly tapered chin, flared rear skirt
    P(e, "M-5.8 -23.4 Q-6.2 -27.6 -4.0 -29.6 Q-1.8 -31.0 1.0 -30.8 Q4.8 -30.4 5.6 -26.8 L5.7 -24.4 Q5.6 -22.4 4.2 -21.6 Q2.6 -21.0 0.4 -21.0 L-3.6 -21.2 Q-5.4 -21.4 -5.8 -23.4Z",
      GR(e, -31, -21, ST.whiteHi, ST.white, ST.shade), OL, 0.85);
    // brow
    P(e, "M-1.0 -28.2 Q2.4 -28.8 5.4 -27.4 L5.4 -26.8 Q2.4 -28.0 -1.0 -27.6Z", "#d3d9de", null);
    // eye lenses: black angular visor
    P(e, "M-0.6 -27.2 L5.5 -27.0 L5.4 -25.3 L3.4 -25.0 L2.5 -25.9 L1.6 -25.0 L-0.4 -25.3Z", ST.black, null);
    // nose
    LN(e, "#5d656d", 0.4, [2.5, -25.3, 2.5, -24.2]);
    // cheek tube line
    LN(e, "#7a828a", 0.45, [-1.8, -24.4, 4.4, -23.9]);
    // frown
    P(e, "M1.0 -23.9 L4.8 -23.6 L4.6 -22.3 Q2.9 -21.6 1.2 -22.3Z", ST.black, null);
    LN(e, "#8a929a", 0.28, [2.0, -23.6, 2.0, -22.2]);
    LN(e, "#8a929a", 0.28, [2.9, -23.6, 2.9, -22.0]);
    LN(e, "#8a929a", 0.28, [3.8, -23.5, 3.8, -22.2]);
    // side aerator disc
    EL(e, "#dfe4e8", -2.4, -25.8, 1.35, 1.55, 0, "#7a828a", 0.4);
    EL(e, "#8a929a", -2.4, -25.8, 0.5, 0.6);
    // rear trap line
    LN(e, "#a3abb3", 0.4, [-4.8, -27.6, -4.6, -22.6]);
    // chin band
    LN(e, "#9aa3ab", 0.4, [-3.4, -21.8, 3.8, -21.6]);
  }
  function stormRifle(e) {
    LIMB(e, ST.white, 2.4, [1.6, -19.4, 4.0, -16.6, 7.0, -16.0]);
    EL(e, ST.black, 4.0, -16.6, 1.0, 0.9); // elbow black
    // E-11
    P(e, "M5.6 -17.8 L8.0 -18.0 L8.4 -15.0 L6.4 -13.8 L5.2 -15.0Z", ST.black, OL, 0.45);
    P(e, "M7.8 -18.0 L18.6 -18.0 L18.6 -16.6 L15.0 -16.6 L14.6 -15.8 L11.0 -15.8 L10.4 -16.6 L7.8 -16.6Z", "#1c1f24", OL, 0.5);
    P(e, "M18.4 -18.4 L20.2 -18.4 L20.2 -16.2 L18.4 -16.2Z", "#0b0d10", OL, 0.4);
    P(e, "M12.6 -19.4 L14.8 -19.4 L14.8 -18.0 L12.6 -18.0Z", "#2a2e34", OL, 0.35);
    LN(e, "#5b6169", 0.4, [9.2, -17.3, 17.6, -17.3]);
    EL(e, ST.black, 7.2, -16.2, 1.3, 1.1);
  }
  function stormThrow(e, ph) { throwArm(e, ph, ST.white, ST.black); }
  function stormtrooper(e, walk, throwPh) {
    e.save();
    e.translate(-(walk || 0) * 0.4, Math.abs(walk || 0) * -0.4);
    stormLegs(e, walk);
    stormBody(e);
    if (throwPh === undefined) stormRifle(e);
    stormHead(e);
    if (throwPh !== undefined) stormThrow(e, throwPh);
    e.restore();
  }

  Object.assign(SW, { P, EL, LN, LIMB, GR, rebelTrooper, stormtrooper, detonator, OL });


  // ---------- T-47 snowspeeder (rebel armor) ----------
  function snowspeeder(e, fire) {
    e.save();
    // rear fins: swept back, blade shaped
    P(e, "M-9 -6 L-19 -14.5 L-21.5 -13.2 L-13 -5.2Z", "#d9dee2", OL, 0.6);
    P(e, "M-18.6 -13.6 L-17.2 -14.3 L-16.2 -13.2 L-17.6 -12.5Z", "#e0762a", null);
    P(e, "M-6 -6.4 L-14 -13.6 L-16 -12.6 L-9.5 -5.6Z", "#b7bfc6", OL, 0.5);
    // rear harpoon gun
    LN(e, OL, 2.0, [-10, -8.2, -17.5, -9.6]);
    LN(e, "#454b52", 0.9, [-10, -8.2, -17.5, -9.6]);
    // hull: wedge, pointed nose, flat bottom
    P(e, "M-14.5 -4.6 L-14.8 -8.2 Q-14.6 -9.4 -13 -9.5 L-3 -9.8 L6 -9.4 Q12 -8.6 17 -6.2 Q20.5 -4.6 21 -3.6 Q18.5 -2.2 13 -2.0 L-11.5 -2.0 Q-14.6 -2.2 -14.5 -4.6Z",
      GR(e, -9.8, -2.0, "#fbfcfd", "#e3e7ea", "#a6aeb6"), OL, 0.8);
    // engine pod on flank, long
    P(e, "M-13.2 -7.6 L-4.5 -7.8 Q-3.2 -7.8 -3.2 -6.6 L-3.4 -5.2 Q-3.6 -4.6 -4.8 -4.6 L-13.2 -4.5 Q-14.4 -5 -14.4 -6.1 Q-14.4 -7.2 -13.2 -7.6Z",
      GR(e, -7.8, -4.5, "#c8cfd4", "#949da5", "#656e76"), OL, 0.5);
    EL(e, "#2f353b", -14.0, -6.1, 0.7, 1.2);
    LN(e, "#4b535b", 0.4, [-11.5, -6.2, -5, -6.2]);
    // cockpit canopy
    P(e, "M-1.5 -9.6 Q0.5 -13.8 5.5 -13.4 Q9.4 -12.8 10.2 -9.2 L10 -8.4 L-1.2 -8.6Z",
      GR(e, -13.8, -8.4, "#86a6bd", "#344b5e", "#1a2833"), OL, 0.6);
    LN(e, "#cfe2ee", 0.45, [1.8, -12.4, 3.8, -10.2]);
    LN(e, "#2a333b", 0.45, [5.2, -13.5, 5.0, -8.5]);
    // side laser cannon running forward along flank
    LN(e, OL, 2.0, [2, -5.2, 19.5, -4.6]);
    LN(e, "#5a626a", 0.9, [2, -5.2, 19.5, -4.6]);
    // orange markings: nose chevron + stripe
    P(e, "M14.5 -7.2 L19.6 -4.6 L18.6 -3.4 L13.6 -6.0Z", "#e0762a", null);
    P(e, "M-2 -3.6 L10.5 -3.6 L10 -2.6 L-2 -2.6Z", "#e0762a", null);
    P(e, "M-12 -3.5 L-6 -3.5 L-6.2 -2.6 L-12 -2.6Z", "#e0762a", null);
    if (fire) EL(e, "#ff5a4a", 20.6, -4.6, 1.6, 1.0);
    e.restore();
  }

  // ---------- Rebel heavy combat speeder (artillery) ----------
  function rebelHeavy(e, fire) {
    e.save();
    // rear fins
    P(e, "M-13 -8 L-24 -18.5 L-27 -17 L-18 -6.6Z", "#c9d0d5", OL, 0.6);
    P(e, "M-23.6 -17.2 L-22 -17.8 L-21 -16.4 L-22.6 -15.8Z", "#e0762a", null);
    P(e, "M-9 -8.4 L-18 -17 L-20.4 -15.8 L-13 -7.4Z", "#a9b2b9", OL, 0.5);
    // armored hull: angular, heavier
    P(e, "M-20 -5.5 L-20.4 -11 Q-20.2 -12.8 -18 -13 L-6 -13.8 L8 -13.6 L17 -12.2 L24.5 -8.2 Q27 -6.6 26.6 -4.4 Q25.6 -2.2 22 -1.8 L-16 -1.8 Q-20.2 -2 -20 -5.5Z",
      GR(e, -13.8, -1.8, "#c9c2ad", "#a39b84", "#6b6554"), OL, 0.9);
    // armor plates
    P(e, "M-18 -11.6 L-8 -12.4 L-8 -6.2 L-18.4 -5.8Z", "#847d6a", OL, 0.45);
    for (const x of [-15.5, -12]) LN(e, "#56503f", 0.4, [x, -12, x + 0.2, -6]);
    P(e, "M-19.8 -6 L-17.6 -6 L-17.4 -3.2 L-19.8 -3.0Z", "#343a40", null);
    // cockpit
    P(e, "M0 -13.5 Q2 -18 7 -17.4 Q10.4 -16.8 11 -13.2Z", GR(e, -17.8, -13.2, "#86a6bd", "#344b5e", "#1a2833"), OL, 0.6);
    LN(e, "#2a333b", 0.4, [5.6, -17.5, 5.6, -13.3]);
    // dorsal heavy turret with twin barrels
    P(e, "M-8.5 -13.6 L-8 -17.4 Q-7.6 -18.4 -6.2 -18.4 L-1.6 -18.2 L-0.8 -13.6Z", "#b5ae99", OL, 0.55);
    LN(e, OL, 2.6, [-2.5, -17.2, 11, -18.4]);
    LN(e, "#3a4048", 1.3, [-2.5, -17.2, 11, -18.4]);
    LN(e, OL, 2.6, [-2.5, -15.6, 10.5, -16.6]);
    LN(e, "#3a4048", 1.3, [-2.5, -15.6, 10.5, -16.6]);
    // nose armor block
    P(e, "M17.5 -11.6 L25 -7.6 L25.6 -3.4 L18 -2.6Z", "#7b7462", OL, 0.5);
    // twin heavy nose cannons
    LN(e, OL, 3.2, [23.5, -7.6, 33, -7.4]);
    LN(e, "#383e45", 1.7, [23.5, -7.6, 33, -7.4]);
    LN(e, OL, 3.2, [23.5, -4.4, 32, -4.2]);
    LN(e, "#383e45", 1.7, [23.5, -4.4, 32, -4.2]);
    P(e, "M31.6 -8.8 L33.6 -8.8 L33.6 -6.0 L31.6 -6.0Z", "#1c2024", null);
    P(e, "M30.6 -5.6 L32.6 -5.6 L32.6 -2.8 L30.6 -2.8Z", "#1c2024", null);
    if (fire) { EL(e, "#ff5a4a", 34.6, -7.4, 2.0, 1.3); EL(e, "#ff5a4a", 33.6, -4.2, 2.0, 1.3); }
    // orange markings
    P(e, "M-5 -3.8 L16 -3.8 L15.2 -2.5 L-5 -2.5Z", "#e0762a", null);
    P(e, "M19.5 -10.4 L24 -8.0 L23.8 -6.6 L19.5 -9.0Z", "#e0762a", null);
    e.restore();
  }

  // ---------- AT-ST ----------
  const IMP = { hi: "#e3e7ea", mid: "#b9c0c6", lo: "#8b949c", dk: "#5d666e", ddk: "#3c444b" };
  function atstLeg(e, dx, shade, kneeShift) {
    const hipX = dx, hipY = -17.4;
    const kneeX = dx - 3.4 + kneeShift, kneeY = -9.6;
    const ankleX = dx + 0.6, ankleY = -2.2;
    LIMB(e, shade, 3.4, [hipX, hipY, kneeX, kneeY]);
    LIMB(e, shade, 2.7, [kneeX, kneeY, ankleX, ankleY]);
    EL(e, IMP.dk, kneeX, kneeY, 2.1, 2.1, 0, OL, 0.5);
    EL(e, IMP.mid, kneeX, kneeY, 0.8, 0.8);
    // ankle joint
    EL(e, IMP.dk, ankleX, ankleY, 1.3, 1.1, 0, OL, 0.4);
    // foot: toes forward, small heel back
    P(e, "M" + (ankleX - 3.0) + " -1.6 L" + (ankleX + 3.6) + " -1.8 L" + (ankleX + 4.6) + " 0 L" + (ankleX - 3.6) + " 0Z", shade, OL, 0.55);
  }
  function atst(e, fire) {
    e.save();
    // far leg
    atstLeg(e, -1.6, IMP.lo, -0.6);
    // near leg
    atstLeg(e, 1.4, IMP.mid, 0.4);
    // hip joint
    EL(e, IMP.dk, 0, -17.4, 3.4, 2.0, 0, OL, 0.5);
    // neck
    P(e, "M-2.6 -18 L2.8 -18 L2.4 -20.6 L-2.2 -20.6Z", IMP.dk, OL, 0.5);
    // head
    P(e, "M-11.0 -21 L-10.2 -28.8 Q-10.0 -30.6 -8.0 -30.8 L8.4 -30.8 Q10.6 -30.6 10.8 -28.6 L11.6 -22.4 Q11.6 -20.4 9.6 -20.2 L-9.0 -20.2 Q-10.9 -20.2 -11.0 -21Z",
      GR(e, -30.8, -20.2, IMP.hi, IMP.mid, IMP.lo), OL, 0.85);
    LN(e, IMP.dk, 0.45, [-6, -29.6, 6, -29.6]);
    // front viewport windows
    P(e, "M4.4 -29.0 L9.8 -29.0 L10.2 -25.4 L4.6 -25.4Z", "#1d242b", OL, 0.45);
    LN(e, "#6f7d8a", 0.35, [7.1, -29.0, 7.3, -25.4]);
    // side panel
    LN(e, IMP.dk, 0.45, [-8.8, -28.0, -8.4, -21.4]);
    P(e, "M-6.8 -27.0 L-2.2 -27.0 L-2.2 -23.2 L-6.8 -23.2Z", IMP.lo, OL, 0.4);
    LN(e, IMP.dk, 0.35, [-6.4, -25.2, -2.6, -25.2]);
    // cheek blaster
    P(e, "M10.8 -25.2 L12.8 -25.2 L12.8 -23.2 L10.8 -23.2Z", IMP.dk, OL, 0.45);
    LN(e, OL, 1.6, [12.6, -24.2, 15.6, -24.2]);
    LN(e, "#2c3138", 0.7, [12.6, -24.2, 15.6, -24.2]);
    // chin guns
    P(e, "M6.6 -20.4 L10.6 -20.4 L10.4 -18.4 L6.8 -18.4Z", IMP.dk, OL, 0.45);
    LN(e, OL, 1.9, [10.0, -19.6, 16.4, -19.4]);
    LN(e, "#2c3138", 0.9, [10.0, -19.6, 16.4, -19.4]);
    LN(e, OL, 1.5, [9.8, -18.6, 15.0, -18.4]);
    LN(e, "#2c3138", 0.7, [9.8, -18.6, 15.0, -18.4]);
    if (fire) EL(e, "#ff4a3a", 17.2, -19.4, 1.6, 1.0);
    e.restore();
  }

  // ---------- AT-AT ----------
  function atatLeg(e, x, shade, ph) {
    const k = ph || 0;
    // upper leg
    LIMB(e, shade, 3.6, [x, -20, x + 1.2 + k, -12]);
    // knee
    EL(e, IMP.dk, x + 1.2 + k, -12, 2.2, 1.8, 0, OL, 0.5);
    // lower leg slight forward
    LIMB(e, shade, 3.0, [x + 1.2 + k, -12, x + 0.4, -2.4]);
    // foot pad
    P(e, "M" + (x - 3.2) + " -2.8 L" + (x + 3.4) + " -2.8 L" + (x + 4.2) + " 0 L" + (x - 4.0) + " 0Z", shade, OL, 0.55);
    LN(e, IMP.dk, 0.4, [x - 3.4, -1.2, x + 3.6, -1.2]);
  }
  function atat(e, fire) {
    e.save();
    // match old AT-AT height (~25 units) so it does not cover the current price
    e.scale(0.7, 0.7);
    // far legs
    atatLeg(e, -15, IMP.lo, 0.6);
    atatLeg(e, 6.5, IMP.lo, 0.6);
    // body
    P(e, "M-23 -22.5 L-22 -33.5 Q-21.6 -35.4 -19.4 -35.6 L9 -35.6 Q11.4 -35.4 12 -33.2 L13.2 -23.6 Q13.2 -21.4 11 -21 L-20.6 -21 Q-23 -21.2 -23 -22.5Z",
      GR(e, -35.6, -21, IMP.hi, IMP.mid, IMP.lo), OL, 0.9);
    // body panel lines
    LN(e, IMP.dk, 0.45, [-22.2, -31.6, 11.8, -31.6]);
    LN(e, IMP.dk, 0.4, [-21.8, -24.4, 12.4, -24.4]);
    for (const x of [-16, -9, -2, 5]) LN(e, IMP.dk, 0.4, [x, -35.2, x + 0.4, -21.4]);
    // rear vent
    P(e, "M-22.4 -30 L-19.4 -30 L-19.2 -26 L-22.2 -26Z", IMP.dk, null);
    // belly
    P(e, "M-20 -21 L11 -21 L10.4 -19.6 L-19.4 -19.6Z", IMP.dk, OL, 0.45);
    // neck: from front of body down-forward to head
    P(e, "M11.5 -31.5 L15 -31 L22.5 -27.6 L22 -23.4 L14.5 -25.2 L11 -25.5Z",
      GR(e, -31.5, -23.4, IMP.mid, IMP.lo, IMP.dk), OL, 0.7);
    LN(e, IMP.ddk, 0.4, [13.5, -29.6, 20.5, -26.6]);
    LN(e, IMP.ddk, 0.4, [13, -27.4, 20, -25.0]);
    // head
    P(e, "M21.5 -28.8 L28.5 -29.2 Q31.5 -29 31.8 -26.4 L31.4 -23.2 Q30.8 -21.4 28 -21.4 L22.6 -21.8 Q20.8 -22.2 20.8 -24.4 L21 -27.2Z",
      GR(e, -29.2, -21.4, IMP.hi, IMP.mid, IMP.lo), OL, 0.8);
    // head viewport
    P(e, "M26.4 -28.0 L30.6 -28.0 L30.8 -25.8 L26.4 -25.8Z", "#1d242b", OL, 0.4);
    LN(e, "#6f7d8a", 0.3, [28.5, -28.0, 28.6, -25.8]);
    // temple guns (side)
    LN(e, OL, 1.6, [25.5, -25.0, 31.5, -24.6]);
    LN(e, "#2c3138", 0.7, [25.5, -25.0, 31.5, -24.6]);
    // chin guns
    LN(e, OL, 2.0, [28.5, -22.4, 35, -22.0]);
    LN(e, "#2c3138", 0.9, [28.5, -22.4, 35, -22.0]);
    LN(e, OL, 1.6, [28.2, -21.6, 33.6, -21.2]);
    LN(e, "#2c3138", 0.7, [28.2, -21.6, 33.6, -21.2]);
    if (fire) EL(e, "#ff4a3a", 36, -22.0, 1.8, 1.1);
    // near legs
    atatLeg(e, -10.5, IMP.mid, -0.4);
    atatLeg(e, 10.5, IMP.mid, -0.4);
    e.restore();
  }

  // ---------- X-wing (side, S-foils open) ----------
  function xwing(e, fire) {
    e.save();
    const RED = "#c8322c";
    // far upper wing
    P(e, "M-8 -3 L-24 -12.5 L-21.5 -14.2 L-5 -5.5Z", "#b9c0c6", OL, 0.6);
    // far lower wing
    P(e, "M-8 2 L-24 11.5 L-21.5 13.2 L-5 4.5Z", "#b9c0c6", OL, 0.6);
    // engines (rear cylinders) 
    P(e, "M-17 -6.6 L-8 -6.8 L-8 -3.4 L-17 -3.2Z", GR(e, -6.8, -3.2, "#e9ecef", "#a7afb6", "#6d767e"), OL, 0.55);
    EL(e, "#ff8a6a", -17, -5, 0.9, 1.5);
    P(e, "M-17 2.6 L-8 2.8 L-8 6.2 L-17 6.0Z", GR(e, 2.6, 6.2, "#e9ecef", "#a7afb6", "#6d767e"), OL, 0.55);
    EL(e, "#ff8a6a", -17, 4.4, 0.9, 1.5);
    // fuselage
    P(e, "M-16 -3.2 L-4 -4.2 L10 -3.6 Q17 -3.2 22 -1.2 Q24 -0.4 22 0.6 Q16 2.6 8 2.8 L-6 3.2 L-16 2.4Z",
      GR(e, -4.2, 3.2, "#f4f6f7", "#d6dbdf", "#9aa3ab"), OL, 0.75);
    // nose red stripe
    P(e, "M13 -3.2 L17 -2.6 L17 1.8 L13 2.2Z", RED, null);
    P(e, "M19.5 -1.9 L22.6 -0.6 L22.4 0.4 L19.5 1.4Z", RED, null);
    // cockpit
    P(e, "M-2 -3.8 Q1 -7.6 6 -6.8 Q8.6 -6 9 -3.6Z", GR(e, -7.4, -3.6, "#8fb0c6", "#36536a", "#1b2a36"), OL, 0.55);
    LN(e, "#cfe2ee", 0.4, [1.4, -6.2, 3.4, -4.6]);
    // astromech
    P(e, "M-6.4 -4 L-3.4 -4 L-3.4 -3.4 L-6.4 -3.4Z", "#3a6ea5", null);
    EL(e, "#dfe6ea", -4.9, -4.4, 1.6, 1.3, 0, OL, 0.4);
    EL(e, "#2b5c8a", -4.9, -4.6, 0.6, 0.5);
    // near upper wing
    P(e, "M-6 -2.5 L-22 -13.5 L-19 -15.4 L-2.5 -5Z", GR(e, -15, -2, "#f4f6f7", "#dde2e6", "#b3bbc2"), OL, 0.65);
    P(e, "M-17.5 -12.6 L-15.4 -13.9 L-14 -12.9 L-16 -11.7Z", RED, null);
    // near lower wing
    P(e, "M-6 1.8 L-22 12.8 L-19 14.7 L-2.5 4.4Z", GR(e, 2, 15, "#dde2e6", "#c9d0d6", "#a3abb3"), OL, 0.65);
    P(e, "M-17.5 11.9 L-15.4 13.2 L-14 12.2 L-16 11.0Z", RED, null);
    // wingtip laser cannons
    LN(e, OL, 1.6, [-21, -14.4, -8, -15.8]);
    LN(e, "#c9ced3", 0.7, [-21, -14.4, -8, -15.8]);
    LN(e, OL, 1.6, [-21, 13.7, -8, 15.1]);
    LN(e, "#c9ced3", 0.7, [-21, 13.7, -8, 15.1]);
    LN(e, OL, 1.4, [-8, -15.8, 2, -16.6]);
    LN(e, "#e9ecef", 0.6, [-8, -15.8, 2, -16.6]);
    LN(e, OL, 1.4, [-8, 15.1, 2, 15.9]);
    LN(e, "#e9ecef", 0.6, [-8, 15.1, 2, 15.9]);
    if (fire) { EL(e, "#ff4a3a", 3, -16.7, 1.4, 0.9); EL(e, "#ff4a3a", 3, 16, 1.4, 0.9); }
    e.restore();
  }

  // ---------- TIE fighter (front view) ----------
  function tiePanel(e, cx) {
    const w = 6.2, h = 13;
    const pts = [[cx - w, -h * 0.55], [cx - w * 0.45, -h], [cx + w * 0.45, -h], [cx + w, -h * 0.55],
      [cx + w, h * 0.55], [cx + w * 0.45, h], [cx - w * 0.45, h], [cx - w, h * 0.55]];
    let d = "M" + pts[0][0] + " " + pts[0][1];
    for (let i = 1; i < pts.length; i++) d += " L" + pts[i][0] + " " + pts[i][1];
    d += "Z";
    P(e, d, GR(e, -h, h, "#3b4652", "#232c36", "#151c24"), "#8d99a6", 0.7);
    // frame inner
    e.save();
    const inner = pts.map(([x, y]) => [cx + (x - cx) * 0.8, y * 0.82]);
    let d2 = "M" + inner[0][0] + " " + inner[0][1];
    for (let i = 1; i < inner.length; i++) d2 += " L" + inner[i][0] + " " + inner[i][1];
    d2 += "Z";
    P(e, d2, "#1a222b", "#5d6a78", 0.4);
    // radial struts
    for (const [x, y] of inner) LN(e, "#4b5765", 0.35, [cx, 0, x, y]);
    LN(e, "#4b5765", 0.35, [cx - w * 0.8, 0, cx + w * 0.8, 0]);
    e.restore();
  }
  function tie(e, fire) {
    e.save();
    tiePanel(e, -12.5);
    tiePanel(e, 12.5);
    // pylons
    P(e, "M-7 -1.6 L-4.5 -2 L-4.5 2 L-7 1.6Z", "#7d8791", OL, 0.4);
    P(e, "M7 -1.6 L4.5 -2 L4.5 2 L7 1.6Z", "#7d8791", OL, 0.4);
    // ball cockpit
    EL(e, GR(e, -7, 7, "#c9d0d6", "#8d969e", "#4f585f"), 0, 0, 7.2, 7.2, 0, OL, 0.8);
    // window
    EL(e, "#0f151b", 0, 0, 4.4, 4.4, 0, "#2b333b", 0.5);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      LN(e, "#9aa6b2", 0.45, [Math.cos(a) * 1.2, Math.sin(a) * 1.2, Math.cos(a) * 4.3, Math.sin(a) * 4.3]);
    }
    EL(e, "#1d252d", 0, 0, 1.3, 1.3, 0, "#9aa6b2", 0.4);
    // chin guns
    LN(e, "#2c3138", 0.9, [-1.6, 6.4, -1.6, 8.4]);
    LN(e, "#2c3138", 0.9, [1.6, 6.4, 1.6, 8.4]);
    if (fire) { EL(e, "#6dff6a", -1.6, 9.2, 0.9, 1.2); EL(e, "#6dff6a", 1.6, 9.2, 0.9, 1.2); }
    // highlight
    EL(e, "#eef2f5", -3.2, -3.6, 1.4, 0.8, -0.7);
    e.restore();
  }

  Object.assign(SW, { snowspeeder, rebelHeavy, atst, atat, xwing, tie });


  function rebelEmblem(e, x, y, s, color) {
    e.save(); e.translate(x, y); e.scale(s, s);
    // starbird-like: tall central crest, wings sweeping up and out, tail feathers down
    P(e, "M0 -7.5 Q1.3 -4 1.0 -1.2 L1.6 1.0 L0.9 4.8 L0 3.6 L-0.9 4.8 L-1.6 1.0 L-1.0 -1.2 Q-1.3 -4 0 -7.5Z", color, null);
    P(e, "M-1.0 -2.2 Q-4.5 -6.8 -10.5 -7.2 Q-7.0 -4.2 -5.6 -1.6 Q-8.2 -1.4 -10.2 0.4 Q-6.0 0.8 -2.2 0.6Z", color, null);
    P(e, "M1.0 -2.2 Q4.5 -6.8 10.5 -7.2 Q7.0 -4.2 5.6 -1.6 Q8.2 -1.4 10.2 0.4 Q6.0 0.8 2.2 0.6Z", color, null);
    e.restore();
  }
  function rebelHQ(e) {
    e.save();
    // rocky outcrop / hangar mound
    P(e, "M-40 1 L-36 -8 Q-30 -15 -20 -16 L14 -16 Q26 -15 32 -8 L38 1Z",
      GR(e, -16, 1, "#b9a27c", "#8f7a58", "#5e4f38"), OL, 0.9);
    // stone texture
    LN(e, "#6e5c40", 0.5, [-30, -6, -22, -7]);
    LN(e, "#6e5c40", 0.5, [18, -5, 28, -4]);
    LN(e, "#6e5c40", 0.5, [-26, -11, -18, -12]);
    // hangar door (arched, dark) facing right
    P(e, "M14 -1 L14 -9 Q21 -14 28 -9 L28 -1Z", "#1c2226", OL, 0.7);
    P(e, "M16 -1.5 L16 -8.4 Q21 -12 26 -8.4 L26 -1.5Z", "#2c3a40", null);
    LN(e, "#d8a23a", 0.6, [16.5, -3.2, 25.5, -3.2]);
    // emblem on rock face
    rebelEmblem(e, -8, -8.5, 0.8, "#c8402f");
    // command tower
    P(e, "M-30 -15 L-29 -30 L-21 -30 L-20 -15Z", GR(e, -30, -15, "#c9c2b0", "#9a927e", "#6a6352"), OL, 0.7);
    P(e, "M-32 -30 L-31 -35 L-19 -35 L-18 -30Z", GR(e, -35, -30, "#e3ded0", "#aaa28e", "#6f6858"), OL, 0.7);
    P(e, "M-29.5 -33.6 L-20.5 -33.6 L-20.5 -31.6 L-29.5 -31.6Z", "#1d2a33", null);
    LN(e, "#6fd3ff", 0.5, [-28.5, -32.6, -21.5, -32.6]);
    // antenna
    LN(e, "#4a4f55", 0.8, [-25, -35, -25, -40]);
    EL(e, "#e04a3a", -25, -40.4, 0.8, 0.8);
    // dish
    LN(e, "#4a4f55", 0.8, [-12, -16, -12, -21]);
    P(e, "M-17 -22 Q-12 -26 -7 -22 Q-12 -20.5 -17 -22Z", "#d5dbe0", OL, 0.5);
    e.restore();
  }

  function imperialCog(e, x, y, r, color) {
    e.save(); e.translate(x, y);
    for (let i = 0; i < 6; i++) {
      e.save(); e.rotate((i * Math.PI) / 3);
      P(e, "M-0.9 " + (-r) + " L0.9 " + (-r) + " L0.6 " + (-r * 0.45) + " L-0.6 " + (-r * 0.45) + "Z", color, null);
      e.restore();
    }
    EL(e, null, 0, 0, r * 0.62, r * 0.62, 0, color, r * 0.22);
    EL(e, color, 0, 0, r * 0.2, r * 0.2);
    e.restore();
  }
  function imperialHQ(e) {
    e.save();
    // angular bunker base
    P(e, "M-40 1 L-36 -10 L-26 -14 L20 -14 L30 -9 L38 1Z",
      GR(e, -14, 1, "#8d979f", "#5c666e", "#333b42"), OL, 0.9);
    // sloped armor plates
    P(e, "M-34 -9 L-25 -13 L-8 -13 L-10 -9Z", "#a3adb5", null);
    P(e, "M4 -13 L20 -13 L28 -8.6 L22 -8.6Z", "#a3adb5", null);
    // gate facing left
    P(e, "M-30 -1 L-30 -7 L-20 -7 L-20 -1Z", "#141a1f", OL, 0.6);
    LN(e, "#e04a3a", 0.6, [-29, -4, -21, -4]);
    // emblem
    imperialCog(e, -4, -7.5, 4.2, "#c9d1d7");
    // command tower, tapered
    P(e, "M14 -14 L16 -32 L26 -32 L28 -14Z", GR(e, -32, -14, "#9aa4ac", "#667079", "#3a434a"), OL, 0.8);
    LN(e, "#3a434a", 0.45, [15.4, -22, 26.8, -22]);
    // tower head
    P(e, "M12 -32 L14 -38 L28 -38 L30 -32Z", GR(e, -38, -32, "#b4bdc4", "#6f7981", "#3d464d"), OL, 0.8);
    P(e, "M15 -36.4 L27 -36.4 L27 -34.2 L15 -34.2Z", "#10161b", null);
    LN(e, "#ff6a5a", 0.5, [16, -35.3, 26, -35.3]);
    // twin antennae
    LN(e, "#3a434a", 0.7, [18, -38, 17, -42]);
    LN(e, "#3a434a", 0.7, [24, -38, 25, -42]);
    e.restore();
  }
  Object.assign(SW, { rebelHQ, imperialHQ });


// Draw a unit in sprite-local coordinates (already translated to feet, facing +x).
// kind: infantry | grenade | armor | artillery | air ; walk: -1..1 ; phase: grenade throw 0..1 or fire flag
export function drawSWUnit(e, side, kind, walk, phase) {
  const fire = phase > 0.4;
  if (side === "buy") {
    if (kind === "infantry") SW.rebelTrooper(e, walk);
    else if (kind === "grenade") SW.rebelTrooper(e, 0, phase);
    else if (kind === "armor") SW.snowspeeder(e, fire);
    else if (kind === "artillery") SW.rebelHeavy(e, fire);
    else if (kind === "air") SW.xwing(e);
  } else {
    if (kind === "infantry") SW.stormtrooper(e, walk);
    else if (kind === "grenade") SW.stormtrooper(e, 0, phase);
    else if (kind === "armor") SW.atst(e, fire);
    else if (kind === "artillery") SW.atat(e, fire);
    else if (kind === "air") SW.tie(e, fire);
  }
}

// Draw HQ in HQ-local coordinates (facing +x).
export function drawSWHQ(e, side) {
  if (side === "buy") SW.rebelHQ(e);
  else SW.imperialHQ(e);
}
