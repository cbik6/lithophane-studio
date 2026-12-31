const surf = { minT: 0.8, maxT: 2.8, overhang: 45 };
const lamp = Object.assign({}, surf, { sides: 4, diameter: 100, taper: 0, waveN: 0, waveSize: -3, height: 100, angle: 360, frame: 'frame', frameH: 10, frameT: 7, borderW: 3, topDisc: true, topShow: true, topClr: 0.5, base: true, dowel: true, cavity: true, wireD: 3, dowelD: 12, dowelH: 35, pocketD: 60, pocketDepth: 8, lipID: 56, lipT: 2, baseT: 8 });
const box = Object.assign({}, surf, { overhang: 60, type: 'back', width: 120, depth: 120, height: 120, frame: 12, bulbD: 36, bulbL: 100, socketOD: 38.5, topClr: 0.5, lithoClr: 0.375, minPost: 4, alignClr: 0.25, lightBaseD: 98.75, cableD: 6 });
const tree = Object.assign({}, surf, { width: 110, height: 140, frameW: 7, frameT: 5, topHole: true, holeD: 5, clamp: true, clampID: 28.5, reflector: true, iface: 'none', teaD: 40, rearDepth: 20, wallT: 2.4, pressClr: 0.3, boxClr: 0.5, stand: 'hinge', angle: 60, standT: 4, extendStand: false, pegs: true, pegCols: 2, pegRows: 3, pegD: 4, pegH: 10, diffuser: true, diffT: 0.6, cableHoles: true, cableD: 5, cableCount: 2 });
module.exports = {
  lamp: { full: lamp, half: Object.assign({}, lamp, { angle: 180, sides: 2, topDisc: false, base: false }), taperWave: Object.assign({}, lamp, { diameter: 90, taper: -20, waveN: 6, waveSize: 4, frame: 'tb' }), plain: Object.assign({}, lamp, { frame: 'none', cavity: false, dowel: false, wireD: 0, sides: 1 }) },
  box: { back: box, battery: Object.assign({}, box, { type: 'battery' }), tunnel: Object.assign({}, box, { type: 'tunnel' }) },
  tree: { classic: tree, tea: Object.assign({}, tree, { iface: 'tea', clamp: false }), box: Object.assign({}, tree, { iface: 'box' }) }
};
