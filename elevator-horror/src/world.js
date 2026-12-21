// Procedural building floor: layout -> meshes -> props -> slots for anomalies
import * as THREE from 'three';
import * as T from './textures.js';
import * as P from './props.js';
import { buildElevator } from './elevator.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const CS = 1.2; // cell size (m)
export const H = 3.0;  // wall height

// ---------------------------------------------------------------------------
// Layout templates (grid of chars): # void, . hall, L lobby, R room, D door, E elevator
// ---------------------------------------------------------------------------
function mk(w, d) { return { w, d, k: new Array(w * d).fill('#') }; }
const fill = (g, x, z, w, d, ch) => { for (let j = z; j < z + d; j++) for (let i = x; i < x + w; i++) g.k[j * g.w + i] = ch; };
const set = (g, x, z, ch) => { g.k[z * g.w + x] = ch; };

const TEMPLATES = {
  ring() {
    const g = mk(36, 28);
    fill(g, 2, 3, 32, 22, '.'); fill(g, 4, 5, 28, 18, '#');
    fill(g, 5, 6, 11, 6, 'R'); fill(g, 20, 6, 11, 6, 'R'); fill(g, 5, 16, 11, 6, 'R'); fill(g, 20, 16, 11, 6, 'R');
    [[9, 5], [25, 5], [9, 22], [25, 22], [4, 8], [4, 18], [31, 8], [31, 18]].forEach(([x, z]) => set(g, x, z, 'D'));
    fill(g, 12, 3, 10, 2, 'L'); fill(g, 16, 1, 2, 2, 'E');
    return g;
  },
  cross() {
    const g = mk(30, 36);
    fill(g, 14, 3, 2, 30, '.'); fill(g, 3, 13, 24, 2, '.'); fill(g, 3, 25, 24, 2, '.');
    fill(g, 4, 4, 9, 7, 'R'); fill(g, 17, 4, 9, 7, 'R'); fill(g, 4, 16, 9, 7, 'R'); fill(g, 17, 16, 9, 7, 'R'); fill(g, 4, 28, 9, 6, 'R'); fill(g, 17, 28, 9, 6, 'R');
    [[13, 7], [16, 7], [13, 19], [16, 19], [8, 27], [21, 27], [8, 15], [21, 15]].forEach(([x, z]) => set(g, x, z, 'D'));
    fill(g, 14, 3, 2, 5, 'L'); fill(g, 14, 1, 2, 2, 'E');
    return g;
  },
  wide() {
    const g = mk(40, 30);
    fill(g, 2, 3, 36, 3, '.'); fill(g, 2, 16, 36, 3, '.'); fill(g, 2, 3, 2, 16, '.'); fill(g, 36, 3, 2, 16, '.');
    [[5, 7], [13, 7], [21, 7], [29, 7]].forEach(([x, z], i) => fill(g, x, z, i === 3 ? 6 : 7, 8, 'R'));
    [[5, 20], [13, 20], [21, 20], [29, 20]].forEach(([x, z], i) => fill(g, x, z, i === 3 ? 6 : 7, 8, 'R'));
    [[8, 6], [16, 6], [24, 6], [31, 6], [8, 15], [24, 15], [8, 19], [16, 19], [24, 19], [31, 19]].forEach(([x, z]) => set(g, x, z, 'D'));
    fill(g, 15, 3, 10, 3, 'L'); fill(g, 19, 1, 2, 2, 'E');
    return g;
  },
};
function mirrorX(g) {
  const o = g.k.slice();
  for (let j = 0; j < g.d; j++) for (let i = 0; i < g.w; i++) g.k[j * g.w + i] = o[j * g.w + (g.w - 1 - i)];
}

const DEADC = new THREE.Color(0x111111);
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // N E S W
const NORMALS = [[0, 1], [-1, 0], [0, -1], [1, 0]]; // into the cell

// geometry accumulator
class Acc {
  constructor() { this.p = []; this.n = []; this.u = []; this.i = []; }
  quad(a, b, c, d, nx, ny, nz, uv) { // a,b,c,d vertices CCW seen from normal
    const base = this.p.length / 3;
    [a, b, c, d].forEach((v) => { this.p.push(v[0], v[1], v[2]); this.n.push(nx, ny, nz); });
    this.u.push(...uv);
    this.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  mesh(material) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    geo.setIndex(this.i);
    geo.computeBoundingSphere(); geo.computeBoundingBox();
    return new THREE.Mesh(geo, material);
  }
}

// ---------------------------------------------------------------------------
export function buildFloor({ map, floorLabel, floorNo, rng, quality = 'medium', wantMemento = false }) {
  const theme = map.theme;
  const tname = map.templates[Math.floor(rng() * map.templates.length)];
  const grid = TEMPLATES[tname]();
  if (rng() < 0.5) mirrorX(grid);
  const { w, d } = grid;
  const at = (i, j) => (i < 0 || j < 0 || i >= w || j >= d ? '#' : grid.k[j * w + i]);
  const walk = (i, j) => at(i, j) !== '#';

  // locate elevator block top-left
  let ex = 0, ez = 0;
  outer: for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) if (at(i, j) === 'E') { ex = i; ez = j; break outer; }

  // rooms flood fill
  const rid = new Int16Array(w * d).fill(-1);
  const rooms = [];
  for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
    if (at(i, j) === 'R' && rid[j * w + i] < 0) {
      const id = rooms.length, cells = [], q = [[i, j]]; rid[j * w + i] = id;
      while (q.length) {
        const [a, b] = q.pop(); cells.push([a, b]);
        DIRS.forEach(([dx, dz]) => { const na = a + dx, nb = b + dz; if (at(na, nb) === 'R' && rid[nb * w + na] < 0) { rid[nb * w + na] = id; q.push([na, nb]); } });
      }
      rooms.push({ id, cells, doors: [] });
    }
  }

  const root = new THREE.Group();
  const world = {
    group: root, grid, w, d, rooms, tname, theme, map,
    colliders: [], fixtures: [], animated: [], props: { paintings: [], clocks: [], plates: [], doors: [], plants: [], seats: [], windows: [], exits: [], fixtures: [], furn: [] },
    decorUsed: [], floorUsed: [], doorsClosed: false, memento: null,
  };

  // --- meshes -----------------------------------------------------------------
  const wallA = new Acc(), floorA = new Acc(), ceilA = new Acc();
  const slots = [];
  const doorCells = [];
  for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
    const k = at(i, j);
    if (k === '#' || k === 'E') continue;
    const x0 = i * CS, x1 = x0 + CS, z0 = j * CS, z1 = z0 + CS;
    floorA.quad([x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0], 0, 1, 0, [x0 / 2.4, z1 / 2.4, x1 / 2.4, z1 / 2.4, x1 / 2.4, z0 / 2.4, x0 / 2.4, z0 / 2.4]);
    ceilA.quad([x0, H, z0], [x1, H, z0], [x1, H, z1], [x0, H, z1], 0, -1, 0, [x0 / 2.4, z0 / 2.4, x1 / 2.4, z0 / 2.4, x1 / 2.4, z1 / 2.4, x0 / 2.4, z1 / 2.4]);
    if (k === 'D') doorCells.push([i, j]);
    for (let dir = 0; dir < 4; dir++) {
      const ni = i + DIRS[dir][0], nj = j + DIRS[dir][1];
      if (at(ni, nj) !== '#') continue;
      let a, b, c, e, uv;
      if (dir === 0) { a = [x0, 0, z0]; b = [x1, 0, z0]; c = [x1, H, z0]; e = [x0, H, z0]; uv = [x0 / 2.4, 0, x1 / 2.4, 0, x1 / 2.4, 1, x0 / 2.4, 1]; }
      else if (dir === 2) { a = [x1, 0, z1]; b = [x0, 0, z1]; c = [x0, H, z1]; e = [x1, H, z1]; uv = [x1 / 2.4, 0, x0 / 2.4, 0, x0 / 2.4, 1, x1 / 2.4, 1]; }
      else if (dir === 3) { a = [x0, 0, z1]; b = [x0, 0, z0]; c = [x0, H, z0]; e = [x0, H, z1]; uv = [z1 / 2.4, 0, z0 / 2.4, 0, z0 / 2.4, 1, z1 / 2.4, 1]; }
      else { a = [x1, 0, z0]; b = [x1, 0, z1]; c = [x1, H, z1]; e = [x1, H, z0]; uv = [z0 / 2.4, 0, z1 / 2.4, 0, z1 / 2.4, 1, z0 / 2.4, 1]; }
      wallA.quad(a, b, c, e, NORMALS[dir][0], 0, NORMALS[dir][1], uv);
      if (k === 'D') continue;
      const nx = NORMALS[dir][0], nz = NORMALS[dir][1];
      const cx = dir === 0 || dir === 2 ? (i + 0.5) * CS : dir === 1 ? (i + 1) * CS : i * CS;
      const cz = dir === 1 || dir === 3 ? (j + 0.5) * CS : dir === 0 ? j * CS : (j + 1) * CS;
      slots.push({ i, j, dir, x: cx, z: cz, nx, nz, yaw: Math.atan2(nx, nz), region: k === 'R' ? 'room' : k === 'L' ? 'lobby' : 'hall', room: rid[j * w + i], near: false, straight: false });
    }
  }
  const wallMat = new THREE.MeshLambertMaterial({ map: T.wallTexture(theme.wall) });
  const floorMat = new THREE.MeshLambertMaterial({ map: T.floorTexture(theme.floor) });
  const ceilMat = new THREE.MeshLambertMaterial({ map: T.ceilTexture(theme.ceil) });
  const wallMesh = wallA.mesh(wallMat), floorMesh = floorA.mesh(floorMat), ceilMesh = ceilA.mesh(ceilMat);
  root.add(wallMesh, floorMesh, ceilMesh);
  world.wallMesh = wallMesh;

  // slot flags
  const nearSpecial = (i, j, r) => {
    for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const c = at(i + a, j + b); if (c === 'D' || c === 'E') return true; }
    return false;
  };
  const wallEdge = (i, j, dir) => at(i, j) !== '#' && at(i, j) !== 'D' && at(i + DIRS[dir][0], j + DIRS[dir][1]) === '#';
  slots.forEach((s) => {
    s.near = nearSpecial(s.i, s.j, 1);
    s.nearWide = nearSpecial(s.i, s.j, 2);
    const pa = s.dir % 2 === 0 ? [1, 0] : [0, 1];
    s.straight = wallEdge(s.i + pa[0], s.j + pa[1], s.dir) && wallEdge(s.i - pa[0], s.j - pa[1], s.dir);
  });
  world.slots = slots;

  // --- door frames & plates --------------------------------------------------------
  let roomNo = 0;
  const doorColor = theme.door;
  doorCells.forEach(([i, j]) => {
    const ns = at(i, j - 1) === '#' && at(i, j + 1) === '#'; // walls north & south -> passage along x
    const vertical = !ns; // passage along z
    const cx = (i + 0.5) * CS, cz = (j + 0.5) * CS;
    const frame = new THREE.Group();
    const jam = (x, z) => { const m = P.box(0.12, 2.3, 0.12, '#1a1008', x, 1.15, z); frame.add(m); };
    const sx = vertical ? 0.6 : 0, sz = vertical ? 0 : 0.6;
    // jambs lie on the two sides of the passage
    if (vertical) { jam(-0.6, 0); jam(0.6, 0); frame.add(P.box(1.32, 0.12, 0.12, '#1a1008', 0, 2.25, 0)); frame.rotation.y = 0; }
    else { jam(0, -0.6); jam(0, 0.6); frame.add(P.box(0.12, 0.12, 1.32, '#1a1008', 0, 2.25, 0)); }
    frame.position.set(cx, 0, cz); frame.userData.type = 'doorframe';
    // vertical passage (along z) has side walls at x => jambs should be at x offsets: done above
    root.add(frame);
    // which side is the hall / which is the room
    const nbrs = vertical ? [[0, -1], [0, 1]] : [[-1, 0], [1, 0]];
    let hallN = null, roomN = null;
    nbrs.forEach(([a, b]) => { const c = at(i + a, j + b); if (c === 'R') roomN = [a, b]; else if (c === '.' || c === 'L') hallN = [a, b]; });
    if (!hallN || !roomN) return;
    const room = rooms[rid[(j + roomN[1]) * w + (i + roomN[0])]];
    if (room) room.doors.push({ i, j, hall: hallN, room: roomN });
    roomNo++;
    const text = String(floorNo * 100 + roomNo);
    // plate on hall-side wall next to the door
    const hi = i + hallN[0], hj = j + hallN[1];
    const side = vertical ? [[1, 0], [-1, 0]] : [[0, 1], [0, -1]];
    for (const [sa, sb] of side) {
      const ci = hi + sa, cj = hj + sb;
      if (at(ci, cj) !== '#' && at(ci, cj) !== 'D' && at(ci + roomN[0], cj + roomN[1]) === '#') {
        const slot = slots.find((s) => s.i === ci && s.j === cj && s.dir === DIRS.findIndex((v) => v[0] === roomN[0] && v[1] === roomN[1]));
        if (slot) {
          const pl = P.plate(text); pl.position.set(slot.x, 1.65, slot.z); pl.rotation.y = slot.yaw; root.add(pl);
          pl.userData.num = roomNo; world.props.plates.push(pl); slot.plated = true;
          break;
        }
      }
    }
  });

  // --- spawn / elevator -----------------------------------------------------------------
  const ecx = (ex + 1) * CS, ecz = (ez + 1) * CS;
  const elevator = buildElevator(floorLabel);
  elevator.group.position.set(ecx, 0, ecz);
  root.add(elevator.group);
  world.elevator = elevator; world.elevRect = { x0: ex * CS, x1: (ex + 2) * CS, z0: ez * CS, z1: (ez + 2) * CS };
  world.spawn = { x: ecx, z: ecz, yaw: Math.PI };
  world.doorLineZ = (ez + 2) * CS;

  // --- grid helpers -----------------------------------------------------------------------
  world.cellAt = (x, z) => [Math.floor(x / CS), Math.floor(z / CS)];
  world.kindAt = (x, z) => { const [i, j] = world.cellAt(x, z); return at(i, j); };
  world.walkable = (x, z) => at(Math.floor(x / CS), Math.floor(z / CS)) !== '#';
  world.inElevator = (x, z) => x > world.elevRect.x0 && x < world.elevRect.x1 && z > world.elevRect.z0 && z < world.doorLineZ - 0.05;
  world.region = (x, z) => { const k = world.kindAt(x, z); return k === 'R' ? 'room' : k === 'L' ? 'lobby' : k === 'E' ? 'elev' : k === 'D' ? 'door' : 'hall'; };

  // circle collision
  const r0 = 0.3;
  const blockedPoint = (x, z) => {
    if (!world.walkable(x, z)) return true;
    for (const c of world.colliders) if (x > c.x - c.hw && x < c.x + c.hw && z > c.z - c.hd && z < c.z + c.hd) return true;
    return false;
  };
  const blockedCircle = (x, z, r) => blockedPoint(x - r, z - r) || blockedPoint(x + r, z - r) || blockedPoint(x - r, z + r) || blockedPoint(x + r, z + r) || blockedPoint(x, z);
  world.move = (pos, dx, dz, r = r0) => {
    let nx = pos.x + dx, nz = pos.z;
    if (!blockedCircle(nx, nz, r)) pos.x = nx;
    nz = pos.z + dz;
    if (world.doorsClosed && pos.x > world.elevRect.x0 && pos.x < world.elevRect.x1 && pos.z < world.doorLineZ + 0.2 && nz > world.doorLineZ - r - 0.06) nz = Math.min(nz, world.doorLineZ - r - 0.06);
    if (!blockedCircle(pos.x, nz, r)) pos.z = nz;
  };

  // --- BFS pathing for entity -------------------------------------------------------------------
  world.bfs = (si, sj, ti, tj) => {
    const prev = new Int32Array(w * d).fill(-2); const q = [[si, sj]]; prev[sj * w + si] = -1;
    while (q.length) {
      const [a, b] = q.shift();
      if (a === ti && b === tj) break;
      for (const [dx, dz] of DIRS) { const na = a + dx, nb = b + dz; if (at(na, nb) !== '#' && at(na, nb) !== 'E' && prev[nb * w + na] === -2) { prev[nb * w + na] = b * w + a; q.push([na, nb]); } }
    }
    if (prev[tj * w + ti] === -2) return null;
    const path = []; let cur = tj * w + ti;
    while (cur >= 0) { path.push([cur % w, Math.floor(cur / w)]); cur = prev[cur]; }
    return path.reverse();
  };

  // --- slot pickers --------------------------------------------------------------------------------
  world.takeWall = (rg, { regions = ['hall', 'lobby', 'room'], gap = 2.2, need = 'any' } = {}) => {
    const c = slots.filter((s) => regions.includes(s.region) && !s.near && !s.plated && !world.decorUsed.some((u) => (u.x - s.x) ** 2 + (u.z - s.z) ** 2 < gap * gap));
    if (!c.length) return null;
    const s = c[Math.floor(rg() * c.length)]; world.decorUsed.push({ x: s.x, z: s.z }); return s;
  };
  world.takeFloorWall = (rg, { regions = ['room'], gap = 1.6, width = 1, depth = 0.5, room = null } = {}) => {
    const c = slots.filter((s) => regions.includes(s.region) && (room === null || s.room === room) && !s.nearWide && (width <= 1.3 || s.straight) && !world.floorUsed.some((u) => (u.x - s.x) ** 2 + (u.z - s.z) ** 2 < gap * gap));
    if (!c.length) return null;
    const s = c[Math.floor(rg() * c.length)]; world.floorUsed.push({ x: s.x, z: s.z });
    return { ...s, px: s.x + s.nx * (depth / 2 + 0.04), pz: s.z + s.nz * (depth / 2 + 0.04) };
  };
  world.takeSpot = (rg, { regions = ['hall'], minDist = 6, maxDist = 999 } = {}) => {
    const cells = [];
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
      const k = at(i, j); const reg = k === 'R' ? 'room' : k === 'L' ? 'lobby' : k === '.' ? 'hall' : null;
      if (!reg || !regions.includes(reg)) continue;
      const x = (i + 0.5) * CS, z = (j + 0.5) * CS, dd = Math.hypot(x - world.spawn.x, z - world.spawn.z);
      if (dd < minDist || dd > maxDist) continue;
      if (world.colliders.some((c) => Math.abs(x - c.x) < c.hw + 0.6 && Math.abs(z - c.z) < c.hd + 0.6)) continue;
      if (world.floorUsed.some((u) => (u.x - x) ** 2 + (u.z - z) ** 2 < 2.2)) continue;
      cells.push([x, z]);
    }
    if (!cells.length) return null;
    const [x, z] = cells[Math.floor(rg() * cells.length)]; world.floorUsed.push({ x, z }); return { x, z };
  };

  function addCollider(x, z, hw, hd) { world.colliders.push({ x, z, hw, hd }); }
  function placeWallProp(obj, s, y, off = 0) { obj.position.set(s.x + s.nx * off, y, s.z + s.nz * off); obj.rotation.y = s.yaw; root.add(obj); return obj; }
  world.placeWallProp = placeWallProp;
  function placeFloorProp(obj, s, size) {
    obj.position.set(s.px, 0, s.pz); obj.rotation.y = s.yaw; root.add(obj);
    const alongX = Math.abs(s.nx) > 0.5;
    addCollider(s.px, s.pz, (alongX ? size.d : size.w) / 2, (alongX ? size.w : size.d) / 2);
    return obj;
  }
  world.placeFloorProp = placeFloorProp;

  // --- ceiling lights ------------------------------------------------------------------------------------
  const fixtureShape = theme.lightShape === 'panel' ? 'panel' : 'round';
  const addFixture = (x, z) => {
    const f = P.fixture(fixtureShape, theme.light); f.position.set(x, H, z); root.add(f);
    const rec = { obj: f, x, z, y: H - 0.2, phase: rng() * 100, mat: f.userData.bulbMat, base: new THREE.Color(theme.light), dead: false, flickerRate: 0.15 + rng() * 0.2, glitch: 0 };
    world.fixtures.push(rec); world.props.fixtures.push(f); f.userData.rec = rec; return rec;
  };
  // hall lights every 3 cells along hall cells (greedy)
  const lightCells = [];
  for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
    const k = at(i, j); if (k !== '.' && k !== 'L') continue;
    if ((i + (j % 2 ? 1 : 0)) % 3 === 1 && (j % 3 === 1 || at(i, j - 1) === '#' || at(i, j + 1) === '#') && !lightCells.some(([a, b]) => Math.abs(a - i) < 3 && Math.abs(b - j) < 3)) lightCells.push([i, j]);
  }
  lightCells.forEach(([i, j]) => addFixture((i + 0.5) * CS, (j + 0.5) * CS));
  rooms.forEach((rm) => {
    const xs = rm.cells.map((c) => c[0]), zs = rm.cells.map((c) => c[1]);
    rm.x0 = Math.min(...xs); rm.x1 = Math.max(...xs); rm.z0 = Math.min(...zs); rm.z1 = Math.max(...zs);
    const cw = rm.x1 - rm.x0 + 1, cd = rm.z1 - rm.z0 + 1;
    const nx = cw > 8 ? 2 : 1, nz = cd > 8 ? 2 : 1;
    for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) addFixture((rm.x0 + (cw * (a + 0.5)) / nx) * CS, (rm.z0 + (cd * (b + 0.5)) / nz) * CS);
  });

  // --- dressing ----------------------------------------------------------------------------------------------
  // portraits first (needed by anomalies), then landscapes/abstract
  const nPortrait = 3 + Math.floor(rng() * 2);
  for (let i = 0; i < nPortrait; i++) {
    const s = world.takeWall(rng, { gap: 2.6 }); if (!s) break;
    const p = P.painting('portrait', Math.floor(rng() * 12), 0.7, 0.9); placeWallProp(p, s, 1.7); world.props.paintings.push(p); p.userData.slot = s;
  }
  for (let i = 0; i < 5; i++) {
    const s = world.takeWall(rng, { gap: 2.6 }); if (!s) break;
    const kind = rng() < 0.7 ? 'landscape' : 'abstract';
    const p = P.painting(kind, Math.floor(rng() * 12), 1.1, 0.8); placeWallProp(p, s, 1.7); world.props.paintings.push(p); p.userData.slot = s;
  }
  for (let i = 0; i < 3; i++) {
    const s = world.takeWall(rng, { gap: 3 }); if (!s) break;
    const c = P.clock(); placeWallProp(c, s, 2.35); world.props.clocks.push(c); c.userData.slot = s;
  }
  for (let i = 0; i < 3; i++) {
    const s = world.takeWall(rng, { regions: ['room'], gap: 3 }); if (!s) break;
    const wn = P.windowProp(false); placeWallProp(wn, s, 1.6); world.props.windows.push(wn); wn.userData.slot = s;
  }
  // exit signs: one on lobby wall, others at hall dead ends
  for (let i = 0; i < 4; i++) {
    const s = world.takeWall(rng, { regions: ['hall', 'lobby'], gap: 6 }); if (!s) break;
    const e = P.exitSign('EXIT'); placeWallProp(e, s, 2.62); world.props.exits.push(e); e.userData.slot = s;
  }
  // decorative closed doors in halls
  for (let i = 0; i < 4; i++) {
    const s = world.takeWall(rng, { regions: ['hall', 'lobby'], gap: 3.4 }); if (!s) break;
    const cd = P.closedDoor(doorColor, String(floorNo * 100 + 50 + i + 1)); placeWallProp(cd, s, 0, 0.0); world.props.doors.push(cd); cd.userData.slot = s;
  }
  for (let i = 0; i < 2; i++) {
    const s = world.takeWall(rng, { regions: ['hall', 'lobby'], gap: 4 }); if (!s) break;
    const e = P.extinguisher(); placeWallProp(e, s, 1.3);
  }
  // floor props: hall plants/benches, room furniture
  for (let i = 0; i < 3; i++) {
    const s = world.takeFloorWall(rng, { regions: ['hall', 'lobby'], width: 0.5, depth: 0.5, gap: 4 }); if (!s) break;
    const pl = P.plant(); placeFloorProp(pl, s, { w: 0.5, d: 0.5 }); world.props.plants.push(pl);
  }
  for (let i = 0; i < 2; i++) {
    const s = world.takeFloorWall(rng, { regions: ['hall', 'lobby'], width: 1.4, depth: 0.5, gap: 4 }); if (!s) break;
    const b = P.bench(); placeFloorProp(b, s, { w: 1.4, d: 0.5 }); world.props.seats.push(b);
  }
  for (let i = 0; i < 2; i++) {
    const s = world.takeFloorWall(rng, { regions: ['hall'], width: 0.5, depth: 0.5, gap: 4 }); if (!s) break;
    const t = P.trash(); placeFloorProp(t, s, { w: 0.45, d: 0.45 });
  }
  rooms.forEach((rm) => {
    const cap = Math.min(5, 2 + Math.floor(rm.cells.length / 18));
    for (let i = 0; i < cap; i++) {
      const name = theme.furniture[Math.floor(rng() * theme.furniture.length)];
      const obj = P.FURN[name](); const size = obj.userData.size;
      const s = world.takeFloorWall(rng, { regions: ['room'], width: size.w, depth: size.d, gap: Math.max(size.w, 1.4) + 0.6, room: rm.id });
      if (!s) continue;
      placeFloorProp(obj, s, size); world.props.furn.push(obj);
      if (obj.userData.type === 'seat') world.props.seats.push(obj);
    }
    // a chair in the open
    if (rng() < 0.6) {
      const cx = (rm.x0 + rm.x1 + 1) / 2 * CS + (rng() - 0.5) * 2, cz = (rm.z0 + rm.z1 + 1) / 2 * CS + (rng() - 0.5) * 2;
      const ch = P.chair(); ch.position.set(cx, 0, cz); ch.rotation.y = rng() * Math.PI * 2; root.add(ch); addCollider(cx, cz, 0.3, 0.3);
      world.props.seats.push(ch); world.floorUsed.push({ x: cx, z: cz });
    }
  });

  // memento
  if (wantMemento) {
    const s = world.takeSpot(rng, { regions: ['room'], minDist: 10 });
    if (s) {
      const g = new THREE.Group(); g.position.set(s.x, 0, s.z);
      const item = P.box(0.28, 0.02, 0.2, '#e8dcc0', 0, 0.78, 0, P.basic(0xfff0c0)); g.add(item);
      const table = P.box(0.7, 0.75, 0.7, '#3a2a1c', 0, 0.375, 0); g.add(table);
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), new THREE.MeshBasicMaterial({ map: T.decalTexture('glow'), color: 0xffe08a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      glow.position.y = 0.95; g.add(glow);
      const pl = new THREE.PointLight(0xffd37a, 3, 5, 2); pl.position.y = 1.1; g.add(pl);
      root.add(g); addCollider(s.x, s.z, 0.38, 0.38);
      world.memento = { obj: g, x: s.x, z: s.z, glow, item, taken: false };
      world.animated.push((dt, t, cam) => { if (!world.memento.taken) { glow.lookAt(cam.position); glow.material.opacity = 0.55 + Math.sin(t * 2.5) * 0.2; item.rotation.y = t; } });
    }
  }

  // --- merge static geometry to cut draw calls ------------------------------------------------
  {
    const MERGE = new Set(['furn', 'trash', 'extinguisher', 'doorframe']);
    const buckets = new Map(); const dead = [];
    root.children.forEach((c) => { if (c.isGroup && MERGE.has(c.userData.type)) dead.push(c); });
    root.updateMatrixWorld(true);
    dead.forEach((g) => g.traverse((m) => {
      if (!m.isMesh) return;
      const geo = m.geometry.clone(); geo.applyMatrix4(m.matrixWorld);
      if (!buckets.has(m.material)) buckets.set(m.material, []);
      buckets.get(m.material).push(geo);
    }));
    dead.forEach((g) => { root.remove(g); P.disposeTree(g); });
    buckets.forEach((geos, material) => {
      const merged = mergeGeometries(geos, false);
      if (merged) { const mesh = new THREE.Mesh(merged, material); mesh.userData.merged = true; root.add(mesh); }
      geos.forEach((g) => g.dispose());
    });
    wallMesh.userData.noCull = floorMesh.userData.noCull = ceilMesh.userData.noCull = true; elevator.group.userData.noCull = true;
    world.cullList = root.children.filter((c) => (c.isGroup || c.isMesh) && !c.userData.noCull);
  }

  // --- lighting rig ---------------------------------------------------------------------------------------------------
  world.ambient = new THREE.AmbientLight(theme.ambient, 1.6);
  root.add(world.ambient);
  const poolN = quality === 'low' ? 2 : 3;
  world.pool = [];
  for (let i = 0; i < poolN; i++) { const l = new THREE.PointLight(theme.light, 9, 11, 2); root.add(l); world.pool.push(l); }

  let flickerBoost = 0;
  world.setFlicker = (v) => { flickerBoost = v; };
  world.update = (dt, t, cam, tension = 0) => {
    // choose nearest fixtures
    const px = cam.position.x, pz = cam.position.z;
    const cand = world.fixtures.map((f) => ({ f, d: (f.x - px) ** 2 + (f.z - pz) ** 2 })).sort((a, b) => a.d - b.d);
    for (let i = 0; i < world.pool.length; i++) {
      const c = cand[i]; if (!c) { world.pool[i].intensity = 0; continue; }
      const f = c.f;
      let k = 1;
      if (f.dead) k = 0;
      else {
        const fr = f.flickerRate + flickerBoost * 0.5 + tension * 0.25;
        const n = Math.sin(t * 17 + f.phase) * Math.sin(t * 5.3 + f.phase * 2);
        if (n > 1 - fr * 0.45 && Math.sin(t * 3.1 + f.phase) > 1 - fr) k = 0.08 + Math.abs(Math.sin(t * 60)) * 0.3;
        if (f.glitch > 0) { f.glitch -= dt; k *= Math.random() > 0.5 ? 0.2 : 1; }
      }
      world.pool[i].position.set(f.x, f.y, f.z);
      world.pool[i].color.copy(f.mat.color).multiplyScalar(1);
      world.pool[i].intensity = 9 * k * (f.redBoost || 1);
    }
    world.fixtures.forEach((f) => {
      const near = (f.x - px) ** 2 + (f.z - pz) ** 2 < 100;
      if (!near) return;
      const n = Math.sin(t * 17 + f.phase) * Math.sin(t * 5.3 + f.phase * 2);
      const on = !f.dead && !(n > 1 - (f.flickerRate + flickerBoost * 0.5 + tension * 0.25) * 0.45 && Math.sin(t * 3.1 + f.phase) > 1 - (f.flickerRate + flickerBoost * 0.5 + tension * 0.25));
      f.mat.color.copy(f.dead ? DEADC : f.base).multiplyScalar(on ? 1 : 0.15);
    });
    world.cullT = (world.cullT || 0) - dt;
    if (world.cullT <= 0) { world.cullT = 0.25; world.cullList.forEach((o) => { o.visible = o.userData.keep || (o.position.x - px) ** 2 + (o.position.z - pz) ** 2 < 900 || o.userData.merged; }); }
    world.animated.forEach((fn) => fn(dt, t, cam));
    // ticking clocks
    world.props.clocks.forEach((c) => { if (!c.userData.override) c.userData.sec.rotation.z = -Math.floor(t) / 60 * Math.PI * 2; });
  };
  world.dispose = () => { P.disposeTree(root); };

  return world;
}
