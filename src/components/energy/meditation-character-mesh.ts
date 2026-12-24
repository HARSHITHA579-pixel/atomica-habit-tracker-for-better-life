import type { UserGender } from "@/types/atomica";

export const MAT_SKIN = 0;
export const MAT_SHIRT = 1;
export const MAT_BOTTOMS = 2;
export const MAT_HAIR = 3;
export const MAT_TRIM = 4;
export const MAT_FACE_FEATURE = 5;

export interface CharacterMeshData {
  positions: Float32Array;
  normals: Float32Array;
  matIds: Float32Array;
  indices: Uint16Array;
  minY: number;
  maxY: number;
}

type Vec3 = [number, number, number];

interface RingSpec {
  center: Vec3;
  rx: number;
  rz: number;
  matId?: number;
  /** Optional cross-section shape tweaks */
  chestLift?: number;
  backPinch?: number;
  fabricCrease?: number;
}

function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function add(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function scale(a: Vec3, s: number): Vec3 {
  return [a[0] * s, a[1] * s, a[2] * s];
}

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function normalize(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]);
  if (len < 1e-6) return [0, 1, 0];
  return [v[0] / len, v[1] / len, v[2] / len];
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

class MeshAccumulator {
  positions: number[] = [];
  normals: number[] = [];
  matIds: number[] = [];
  indices: number[] = [];

  addSurface(
    verts: Vec3[],
    mats: number[],
    tris: [number, number, number][],
    overrideNormals?: Vec3[]
  ) {
    const baseIndex = this.positions.length / 3;
    const vCount = verts.length;

    const norms: Vec3[] =
      overrideNormals ?? Array.from({ length: vCount }, () => [0, 0, 0]);

    if (!overrideNormals) {
      for (const [i0, i1, i2] of tris) {
        const p0 = verts[i0];
        const p1 = verts[i1];
        const p2 = verts[i2];
        const e1 = sub(p1, p0);
        const e2 = sub(p2, p0);
        const fn = cross(e1, e2);
        norms[i0][0] += fn[0];
        norms[i0][1] += fn[1];
        norms[i0][2] += fn[2];
        norms[i1][0] += fn[0];
        norms[i1][1] += fn[1];
        norms[i1][2] += fn[2];
        norms[i2][0] += fn[0];
        norms[i2][1] += fn[1];
        norms[i2][2] += fn[2];
      }
    }

    for (let i = 0; i < vCount; i++) {
      const p = verts[i];
      const n = normalize(norms[i]);
      this.positions.push(p[0], p[1], p[2]);
      this.normals.push(n[0], n[1], n[2]);
      this.matIds.push(mats[i]);
    }

    for (const [i0, i1, i2] of tris) {
      this.indices.push(baseIndex + i0, baseIndex + i1, baseIndex + i2);
    }
  }

  /**
   * Lofts smooth closed anatomical cross-sections along a 3D spine with
   * parallel-transport frames (U x V = T) so normals wrap continuously around rings.
   */
  addLoft(
    rings: RingSpec[],
    defaultMatId: number,
    segs = 24,
    capStart = true,
    capEnd = true,
    initialRightHint: Vec3 = [1, 0, 0]
  ) {
    if (rings.length < 2) return;
    const verts: Vec3[] = [];
    const mats: number[] = [];
    const tris: [number, number, number][] = [];

    let prevT = normalize(sub(rings[1].center, rings[0].center));
    let u = sub(initialRightHint, scale(prevT, dot(initialRightHint, prevT)));
    if (Math.hypot(u[0], u[1], u[2]) < 1e-4) {
      const alt: Vec3 = Math.abs(prevT[1]) < 0.8 ? [0, 1, 0] : [0, 0, 1];
      u = sub(alt, scale(prevT, dot(alt, prevT)));
    }
    u = normalize(u);
    let v = normalize(cross(prevT, u)); // U x V = prevT

    for (let i = 0; i < rings.length; i++) {
      const ring = rings[i];
      const tVec =
        i === 0
          ? normalize(sub(rings[1].center, rings[0].center))
          : i === rings.length - 1
            ? normalize(sub(rings[i].center, rings[i - 1].center))
            : normalize(sub(rings[i + 1].center, rings[i - 1].center));

      // Parallel transport U so frame never twists abruptly
      u = sub(u, scale(tVec, dot(u, tVec)));
      if (Math.hypot(u[0], u[1], u[2]) < 1e-4) {
        u = normalize(cross(v, tVec));
      } else {
        u = normalize(u);
      }
      v = normalize(cross(tVec, u));
      prevT = tVec;

      const ringMat = ring.matId ?? defaultMatId;
      for (let j = 0; j < segs; j++) {
        const theta = (j / segs) * Math.PI * 2;
        const c = Math.cos(theta);
        const s = Math.sin(theta);

        let rx = ring.rx;
        let rz = ring.rz;

        // Subtle anatomical contour shaping & soft clothing drape folds
        if (ring.chestLift && s > 0) {
          const lobe = Math.pow(s, 1.35) * (0.45 + 0.55 * Math.sin(c * Math.PI) ** 2);
          rz += ring.chestLift * (0.65 + 0.35 * Math.abs(c)) * lobe;
        }
        if (ring.backPinch && s < -0.25) {
          rz -= ring.backPinch * Math.exp(-c * c * 4.5) * (-s);
        }
        if (ring.fabricCrease) {
          const wave = Math.sin(theta * 5 + i * 0.9) * ring.fabricCrease;
          rx += wave;
          rz += wave * 0.7;
        }

        const offset = add(scale(u, c * rx), scale(v, s * rz));
        verts.push(add(ring.center, offset));
        mats.push(ringMat);
      }
    }

    for (let i = 0; i < rings.length - 1; i++) {
      const rowA = i * segs;
      const rowB = (i + 1) * segs;
      for (let j = 0; j < segs; j++) {
        const jNext = (j + 1) % segs;
        const a = rowA + j;
        const b = rowB + j;
        const c = rowB + jNext;
        const d = rowA + jNext;
        // Because U x V = T, (a, d, b) & (d, c, b) point outward
        tris.push([a, d, b], [d, c, b]);
      }
    }

    if (capStart) {
      const startCenterIdx = verts.length;
      verts.push(rings[0].center);
      mats.push(rings[0].matId ?? defaultMatId);
      for (let j = 0; j < segs; j++) {
        const jNext = (j + 1) % segs;
        tris.push([startCenterIdx, jNext, j]);
      }
    }

    if (capEnd) {
      const endCenterIdx = verts.length;
      const last = rings[rings.length - 1];
      verts.push(last.center);
      mats.push(last.matId ?? defaultMatId);
      const lastRow = (rings.length - 1) * segs;
      for (let j = 0; j < segs; j++) {
        const jNext = (j + 1) % segs;
        tris.push([endCenterIdx, lastRow + j, lastRow + jNext]);
      }
    }

    this.addSurface(verts, mats, tris);
  }

  /**
   * Builds a smooth anatomical tapered capsule along an arbitrary 3D curve.
   */
  addTaperedCurve(
    points: Vec3[],
    radii: [number, number][],
    matId: number,
    segs = 18,
    capStart = true,
    capEnd = true,
    rightHint: Vec3 = [1, 0, 0]
  ) {
    const rings: RingSpec[] = points.map((center, i) => ({
      center,
      rx: radii[i][0],
      rz: radii[i][1],
      matId,
    }));
    this.addLoft(rings, matId, segs, capStart, capEnd, rightHint);
  }

  addEllipsoid(
    center: Vec3,
    radii: Vec3,
    matId: number,
    stacks = 12,
    slices = 18
  ) {
    const verts: Vec3[] = [];
    const mats: number[] = [];
    const tris: [number, number, number][] = [];

    for (let i = 0; i <= stacks; i++) {
      const phi = (i / stacks) * Math.PI;
      const y = Math.cos(phi);
      const rRing = Math.sin(phi);
      for (let j = 0; j < slices; j++) {
        const theta = (j / slices) * Math.PI * 2;
        const x = Math.cos(theta) * rRing;
        const z = Math.sin(theta) * rRing;
        verts.push([
          center[0] + x * radii[0],
          center[1] + y * radii[1],
          center[2] + z * radii[2],
        ]);
        mats.push(matId);
      }
    }

    for (let i = 0; i < stacks; i++) {
      const rowA = i * slices;
      const rowB = (i + 1) * slices;
      for (let j = 0; j < slices; j++) {
        const jNext = (j + 1) % slices;
        const a = rowA + j;
        const b = rowB + j;
        const c = rowB + jNext;
        const d = rowA + jNext;
        if (i > 0) tris.push([a, d, b]);
        if (i < stacks - 1) tris.push([d, c, b]);
      }
    }

    this.addSurface(verts, mats, tris);
  }

  toMeshData(): CharacterMeshData {
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 1; i < this.positions.length; i += 3) {
      const y = this.positions[i];
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    return {
      positions: new Float32Array(this.positions),
      normals: new Float32Array(this.normals),
      matIds: new Float32Array(this.matIds),
      indices: new Uint16Array(this.indices),
      minY,
      maxY,
    };
  }
}

/**
 * Generates a realistic sculpted human head (skull, temples, orbital eye sockets,
 * nose bridge, nostrils, cheekbones, lips, chin, jaw) for calm meditation posture.
 */
function buildSculptedHead(
  acc: MeshAccumulator,
  gender: UserGender,
  headCenter: Vec3
) {
  const isFemale = gender === "female";
  const isMale = gender === "male";

  const rx = isFemale ? 0.068 : isMale ? 0.074 : 0.071;
  const ry = isFemale ? 0.094 : isMale ? 0.100 : 0.097;
  const rz = isFemale ? 0.082 : isMale ? 0.088 : 0.085;

  const stacks = 30;
  const slices = 38;
  const verts: Vec3[] = [];
  const mats: number[] = [];
  const tris: [number, number, number][] = [];

  for (let i = 0; i <= stacks; i++) {
    const phi = (i / stacks) * Math.PI;
    const ny = Math.cos(phi); // +1 crown, -1 chin
    const sinPhi = Math.sin(phi);

    for (let j = 0; j < slices; j++) {
      const theta = (j / slices) * Math.PI * 2;
      // Put +Z face forward (theta = PI/2)
      const nx = Math.cos(theta) * sinPhi;
      const nz = Math.sin(theta) * sinPhi;

      let px = nx * rx;
      const py = ny * ry;
      let pz = nz * rz;

      // Subtle downward serene meditation head tilt
      // Taper lower jaw & sculpt clean chin contour
      if (ny < 0) {
        const jawT = smoothstep(-0.05, -0.92, ny);
        const taper = isFemale ? 0.56 : isMale ? 0.68 : 0.62;
        px *= lerp(1.0, taper, jawT * 0.85);
        // Subtle jawline crispness for male, softer curve for female
        if (nz > -0.1 && ny > -0.68 && Math.abs(nx) > 0.48) {
          px += Math.sign(nx) * (isMale ? 0.0045 : 0.0018) * smoothstep(-0.68, -0.22, ny);
        }
        // Forward chin projection
        if (nz > 0.2 && ny < -0.52) {
          pz += 0.011 * smoothstep(-0.52, -0.88, ny) * smoothstep(0.2, 0.85, nz);
        }
        // Occipital base tuck at back of head
        if (nz < -0.2 && ny < -0.25) {
          pz += 0.016 * smoothstep(-0.25, -0.75, ny) * smoothstep(-0.2, -0.9, nz);
        }
      }

      // Forehead slight fullness & cranium back curve
      if (ny > 0.15 && nz > 0.35) {
        pz += 0.004 * smoothstep(0.15, 0.65, ny) * smoothstep(0.35, 0.9, nz);
      }
      if (nz < -0.25 && ny > -0.1) {
        pz -= 0.007 * smoothstep(-0.25, -0.9, nz);
      }

      // Facial features on front hemisphere (+Z)
      if (nz > 0.35) {
        const frontMask = smoothstep(0.35, 0.85, nz);

        // Cheekbones
        const cheekL = Math.exp(-((Math.abs(nx) - 0.44) ** 2 * 18 + (ny + 0.08) ** 2 * 20));
        pz += cheekL * (isFemale ? 0.0065 : 0.0052) * frontMask;

        // Brow ridge
        const brow = Math.exp(-((ny - 0.18) ** 2 * 45)) * smoothstep(0.55, 0.0, Math.abs(nx));
        pz += brow * (isMale ? 0.0065 : 0.0038) * frontMask;

        // Soft orbital eye hollows
        const eyeSocket = Math.exp(-((Math.abs(nx) - 0.28) ** 2 * 36 + (ny - 0.06) ** 2 * 44));
        pz -= eyeSocket * 0.0075 * frontMask;

        // Sculpted gentle closed eyelid mound inside socket
        const eyelid = Math.exp(-((Math.abs(nx) - 0.28) ** 2 * 56 + (ny - 0.055) ** 2 * 95));
        pz += eyelid * 0.0038 * frontMask;

        // Nose bridge + tip + soft nostrils
        const noseBridge = Math.exp(-(nx * nx * 130)) * smoothstep(-0.22, 0.05, ny) * smoothstep(0.24, 0.04, ny);
        const noseTip = Math.exp(-(nx * nx * 95 + (ny + 0.155) ** 2 * 65));
        const nostril = Math.exp(-((Math.abs(nx) - 0.10) ** 2 * 160 + (ny + 0.19) ** 2 * 110));
        pz += (noseBridge * 0.013 + noseTip * 0.017 + nostril * 0.0045) * frontMask;

        // Calm lips (upper Cupid's bow + fuller lower lip)
        const mouthSpan = smoothstep(0.26, 0.02, Math.abs(nx));
        const upperLip = Math.exp(-((ny + 0.355) ** 2 * 240)) * mouthSpan * (0.85 + 0.15 * Math.cos(nx * 24));
        const lowerLip = Math.exp(-((ny + 0.415) ** 2 * 195)) * mouthSpan;
        pz += (upperLip * 0.0055 + lowerLip * 0.0065) * frontMask;
      }

      verts.push([headCenter[0] + px, headCenter[1] + py, headCenter[2] + pz]);
      mats.push(MAT_SKIN);
    }
  }

  for (let i = 0; i < stacks; i++) {
    const rowA = i * slices;
    const rowB = (i + 1) * slices;
    for (let j = 0; j < slices; j++) {
      const jNext = (j + 1) % slices;
      const a = rowA + j;
      const b = rowB + j;
      const c = rowB + jNext;
      const d = rowA + jNext;
      if (i > 0) tris.push([a, d, b]);
      if (i < stacks - 1) tris.push([d, c, b]);
    }
  }

  acc.addSurface(verts, mats, tris);

  // Ears
  for (const side of [-1, 1] as const) {
    acc.addEllipsoid(
      [headCenter[0] + side * (rx + 0.004), headCenter[1] - 0.008, headCenter[2] - 0.008],
      [0.0085, 0.021, 0.014],
      MAT_SKIN,
      8,
      12
    );
  }

  // Serene closed eyelashes/eyelid arc + soft eyebrows + subtle lip line
  for (const side of [-1, 1] as const) {
    const lidPts: Vec3[] = [];
    const lidRadii: [number, number][] = [];
    const browPts: Vec3[] = [];
    const browRadii: [number, number][] = [];

    for (let k = 0; k <= 5; k++) {
      const t = k / 5;
      const xOff = lerp(0.012, 0.036, t) * side;
      const archDown = Math.sin(t * Math.PI) * 0.0038;
      const zCurve = rz * Math.sqrt(Math.max(0.1, 1 - (xOff / rx) ** 2)) - 0.002;
      lidPts.push([headCenter[0] + xOff, headCenter[1] + 0.004 - archDown, headCenter[2] + zCurve]);
      lidRadii.push([0.0018, 0.0015]);

      const browArch = Math.sin(t * Math.PI) * 0.0048;
      browPts.push([
        headCenter[0] + lerp(0.009, 0.039, t) * side,
        headCenter[1] + 0.021 + browArch,
        headCenter[2] + zCurve + 0.003,
      ]);
      const browW = isMale ? 0.0028 : 0.0020;
      browRadii.push([browW * (1 - 0.35 * t), browW * 0.85]);
    }
    acc.addTaperedCurve(lidPts, lidRadii, MAT_FACE_FEATURE, 8, true, true, [0, 1, 0]);
    acc.addTaperedCurve(browPts, browRadii, MAT_HAIR, 8, true, true, [0, 1, 0]);
  }
}

/**
 * Builds realistic sculpted hair corresponding to the user's gender:
 * - Female: sleek swept-back hair cap + hair tie + flowing ponytail over back/shoulder
 * - Male: clean sculpted short athletic crop
 * - Neutral: clean balanced wellness hairstyle
 */
function buildHair(
  acc: MeshAccumulator,
  gender: UserGender,
  headCenter: Vec3
) {
  const isFemale = gender === "female";
  const isMale = gender === "male";

  const rx = isFemale ? 0.0725 : isMale ? 0.0785 : 0.0755;
  const ry = isFemale ? 0.0985 : isMale ? 0.1045 : 0.1015;
  const rz = isFemale ? 0.0865 : isMale ? 0.0925 : 0.0895;

  // Sculpted scalp hair cap covering crown, temples, and nape cleanly above face & ears
  const stacks = 22;
  const slices = 34;
  const verts: Vec3[] = [];
  const mats: number[] = [];
  const tris: [number, number, number][] = [];

  for (let i = 0; i <= stacks; i++) {
    const phi = (i / stacks) * Math.PI * 0.72; // Crown down toward nape
    const ny = Math.cos(phi);
    const sinPhi = Math.sin(phi);

    for (let j = 0; j < slices; j++) {
      const theta = (j / slices) * Math.PI * 2;
      const nx = Math.cos(theta) * sinPhi;
      const nz = Math.sin(theta) * sinPhi;

      // Carve hairline cleanly out of the forehead/face region (+Z and ny < 0.56)
      let yWarp = ny;
      if (nz > 0) {
        const frontFace = smoothstep(0.05, 0.75, nz);
        const minForeheadNy = isFemale ? 0.50 : isMale ? 0.45 : 0.47;
        // Gentle widow's peak / forehead hairline curve
        const templeCurve = 0.08 * (1 - Math.abs(nx));
        const clampedNy = Math.max(yWarp, minForeheadNy - templeCurve);
        yWarp = lerp(yWarp, clampedNy, frontFace);
      } else {
        // Back of head nape extension
        const backMask = smoothstep(0.0, -0.5, nz);
        yWarp -= backMask * (isFemale ? 0.14 : 0.12) * smoothstep(0.6, -0.3, ny);
      }

      // Taper cleanly above ears on sides
      if (Math.abs(nx) > 0.65 && yWarp < 0.25 && nz > -0.35) {
        yWarp = lerp(yWarp, 0.25, smoothstep(-0.35, 0.25, nz) * 0.75);
      }

      let px = nx * rx;
      let py = yWarp * ry;
      let pz = nz * rz;

      // Volume lift: athletic crown volume for male, sleek rounded crown for female, subtle sweep for neutral
      if (yWarp > 0.3) {
        const topLift = isMale ? 0.015 : isFemale ? 0.0085 : 0.011;
        py += topLift * smoothstep(0.3, 0.92, yWarp);
        if (isMale && nz > 0.1) {
          // Subtle modern athletic front hair wave
          py += 0.007 * smoothstep(0.1, 0.65, nz) * smoothstep(0.3, 0.7, yWarp);
          pz += 0.004 * smoothstep(0.3, 0.7, yWarp);
        }
      }

      // Subtle strand texture along hair cap
      const strandGroove = Math.sin(theta * 14) * 0.0012 * sinPhi;
      px += nx * strandGroove;
      pz += nz * strandGroove;

      verts.push([headCenter[0] + px, headCenter[1] + py, headCenter[2] + pz]);
      mats.push(MAT_HAIR);
    }
  }

  for (let i = 0; i < stacks; i++) {
    const rowA = i * slices;
    const rowB = (i + 1) * slices;
    for (let j = 0; j < slices; j++) {
      const jNext = (j + 1) % slices;
      const a = rowA + j;
      const b = rowB + j;
      const c = rowB + jNext;
      const d = rowA + jNext;
      if (i > 0) tris.push([a, d, b]);
      if (i < stacks - 1) tris.push([d, c, b]);
    }
  }

  acc.addSurface(verts, mats, tris);

  // Female Ponytail (distinct hair band + sleek draped ponytail curving gracefully over right back/shoulder)
  if (isFemale) {
    const tiePos: Vec3 = [headCenter[0], headCenter[1] + 0.018, headCenter[2] - 0.088];
    acc.addEllipsoid(tiePos, [0.024, 0.020, 0.018], MAT_TRIM, 10, 16);

    // Primary ponytail curve draping smoothly behind neck & resting slightly right so visible from front 3/4 view
    const tailPts: Vec3[] = [
      tiePos,
      [0.022, headCenter[1] - 0.005, headCenter[2] - 0.125],
      [0.056, headCenter[1] - 0.068, headCenter[2] - 0.140],
      [0.082, headCenter[1] - 0.145, headCenter[2] - 0.126],
      [0.094, headCenter[1] - 0.220, headCenter[2] - 0.098],
      [0.092, headCenter[1] - 0.275, headCenter[2] - 0.072],
    ];
    const tailRadii: [number, number][] = [
      [0.019, 0.019],
      [0.032, 0.027],
      [0.035, 0.028],
      [0.029, 0.024],
      [0.019, 0.016],
      [0.007, 0.006],
    ];
    acc.addTaperedCurve(tailPts, tailRadii, MAT_HAIR, 18, true, true, [1, 0, 0]);

    // Soft side hair locks sweeping over crown toward ponytail tie for realistic volume
    for (const side of [-1, 1] as const) {
      acc.addTaperedCurve(
        [
          [headCenter[0] + side * 0.048, headCenter[1] + 0.045, headCenter[2] + 0.015],
          [headCenter[0] + side * 0.042, headCenter[1] + 0.042, headCenter[2] - 0.045],
          tiePos,
        ],
        [
          [0.018, 0.012],
          [0.022, 0.015],
          [0.014, 0.012],
        ],
        MAT_HAIR,
        10,
        true,
        true,
        [0, 1, 0]
      );
    }
  }
}

/**
 * Builds sculpted hands resting naturally on each knee in peaceful Gyan / Chin mudra
 * (upturned open palm with thumb and index fingertip softly touching, other fingers relaxed).
 */
function buildMudraHand(
  acc: MeshAccumulator,
  side: -1 | 1,
  wrist: Vec3,
  kneeTop: Vec3
) {
  const palmCenter = lerpVec3(wrist, kneeTop, 0.55);
  palmCenter[1] = kneeTop[1] + 0.012;
  palmCenter[2] += 0.018;

  // Palm cushion connecting wrist seamlessly to fingers
  acc.addTaperedCurve(
    [
      wrist,
      [palmCenter[0] - side * 0.004, palmCenter[1] - 0.002, palmCenter[2] - 0.012],
      [palmCenter[0] + side * 0.004, palmCenter[1] + 0.002, palmCenter[2] + 0.022],
    ],
    [
      [0.021, 0.015],
      [0.026, 0.013],
      [0.024, 0.011],
    ],
    MAT_SKIN,
    12,
    true,
    true,
    [1, 0, 0]
  );

  // Thumb + Index finger curving lightly toward a serene mudra ring
  const knuckleBase: Vec3 = [
    palmCenter[0] + side * 0.006,
    palmCenter[1] + 0.002,
    palmCenter[2] + 0.024,
  ];
  const mudraTip: Vec3 = [
    knuckleBase[0] - side * 0.010,
    knuckleBase[1] + 0.018,
    knuckleBase[2] + 0.020,
  ];

  // Thumb (inner side toward body)
  acc.addTaperedCurve(
    [
      [palmCenter[0] - side * 0.015, palmCenter[1] + 0.002, palmCenter[2] + 0.002],
      [palmCenter[0] - side * 0.022, palmCenter[1] + 0.010, palmCenter[2] + 0.018],
      mudraTip,
    ],
    [
      [0.0085, 0.0075],
      [0.0072, 0.0068],
      [0.0055, 0.0055],
    ],
    MAT_SKIN,
    8,
    true,
    true,
    [0, 1, 0]
  );

  // Index finger meeting thumb gently
  acc.addTaperedCurve(
    [
      [knuckleBase[0] - side * 0.012, knuckleBase[1] + 0.002, knuckleBase[2]],
      [knuckleBase[0] - side * 0.016, knuckleBase[1] + 0.012, knuckleBase[2] + 0.016],
      mudraTip,
    ],
    [
      [0.0070, 0.0065],
      [0.0060, 0.0058],
      [0.0048, 0.0048],
    ],
    MAT_SKIN,
    8,
    true,
    true,
    [0, 1, 0]
  );

  // Middle, ring, and little fingers softly upturned & relaxed
  const fingerOffsets = [
    { x: -0.002, len: 0.036, curl: 0.010, r: 0.0065 },
    { x: 0.008, len: 0.032, curl: 0.011, r: 0.0060 },
    { x: 0.017, len: 0.025, curl: 0.010, r: 0.0052 },
  ];

  for (const f of fingerOffsets) {
    const start: Vec3 = [knuckleBase[0] + side * f.x, knuckleBase[1], knuckleBase[2]];
    const mid: Vec3 = [
      start[0] + side * 0.002,
      start[1] + f.curl * 0.35,
      start[2] + f.len * 0.55,
    ];
    const tip: Vec3 = [
      mid[0] + side * 0.001,
      start[1] + f.curl,
      start[2] + f.len,
    ];
    acc.addTaperedCurve(
      [start, mid, tip],
      [
        [f.r, f.r * 0.9],
        [f.r * 0.85, f.r * 0.8],
        [f.r * 0.65, f.r * 0.65],
      ],
      MAT_SKIN,
      8,
      true,
      true,
      [0, 1, 0]
    );
  }
}

/**
 * Generates the complete anatomically proportioned, clothed 3D meditating human mesh
 * personalized by gender (`female` | `male` | `unspecified`).
 */
export function buildMeditationCharacterMesh(
  gender: UserGender = "unspecified"
): CharacterMeshData {
  const acc = new MeshAccumulator();
  const isFemale = gender === "female";
  const isMale = gender === "male";

  // Proportions calibrated cleanly in ~1.0m seated figure space
  const headCenter: Vec3 = [0, 0.458, 0.008];
  const halfShoulder = isFemale ? 0.162 : isMale ? 0.194 : 0.178;
  const chestRx = isFemale ? 0.142 : isMale ? 0.168 : 0.154;
  const chestRz = isFemale ? 0.098 : isMale ? 0.106 : 0.099;
  const waistRx = isFemale ? 0.104 : isMale ? 0.128 : 0.118;
  const waistRz = isFemale ? 0.075 : isMale ? 0.092 : 0.084;
  const hipRx = isFemale ? 0.154 : isMale ? 0.146 : 0.148;
  const hipRz = isFemale ? 0.112 : isMale ? 0.104 : 0.107;

  // 1. Sculpted Head, Facial Features & Gender-Specific Hair
  buildSculptedHead(acc, gender, headCenter);
  buildHair(acc, gender, headCenter);

  // 2. Neck & Upper Chest/Collarbone Skin (inside T-shirt crew neckline)
  const neckR = isFemale ? 0.042 : isMale ? 0.052 : 0.046;
  acc.addTaperedCurve(
    [
      [0, 0.375, 0.005],
      [0, 0.325, -0.004],
      [0, 0.285, -0.008],
      [0, 0.250, -0.006],
    ],
    [
      [neckR, neckR],
      [neckR * 1.04, neckR * 1.02],
      [neckR * 1.32, neckR * 1.15],
      [0.095, 0.068],
    ],
    MAT_SKIN,
    18,
    true,
    true,
    [1, 0, 0]
  );

  // 3. Fitted T-Shirt Torso + Crisp Crew Collar + Defined Bottom Hem
  // Crew-neck collar ring hugging base of neck
  acc.addLoft(
    [
      { center: [0, 0.286, -0.006], rx: 0.072, rz: 0.064, matId: MAT_TRIM },
      { center: [0, 0.273, -0.002], rx: 0.084, rz: 0.072, matId: MAT_TRIM },
      { center: [0, 0.262, 0.000], rx: 0.094, rz: 0.076, matId: MAT_SHIRT },
    ],
    MAT_TRIM,
    22,
    false,
    false
  );

  const shirtRings: RingSpec[] = [
    {
      center: [0, 0.270, -0.008],
      rx: halfShoulder * 0.80,
      rz: chestRz * 0.78,
      matId: MAT_SHIRT,
    },
    {
      center: [0, 0.215, 0.004],
      rx: chestRx * 1.02,
      rz: chestRz * 0.98,
      chestLift: isFemale ? 0.022 : isMale ? 0.016 : 0.011,
      backPinch: 0.008,
    },
    {
      center: [0, 0.145, 0.012],
      rx: chestRx,
      rz: chestRz,
      chestLift: isFemale ? 0.025 : isMale ? 0.012 : 0.008,
      backPinch: 0.010,
      fabricCrease: 0.0018,
    },
    {
      center: [0, 0.065, 0.004],
      rx: lerp(chestRx, waistRx, 0.65),
      rz: lerp(chestRz, waistRz, 0.65),
      backPinch: 0.009,
      fabricCrease: 0.0022,
    },
    {
      center: [0, -0.015, -0.008],
      rx: waistRx + 0.006,
      rz: waistRz + 0.006,
      backPinch: 0.007,
      fabricCrease: 0.0025,
    },
    {
      center: [0, -0.095, -0.006],
      rx: lerp(waistRx, hipRx, 0.62) + 0.008,
      rz: lerp(waistRz, hipRz, 0.62) + 0.008,
      fabricCrease: 0.0022,
    },
    // Defined T-shirt bottom hem lip resting over pants/shorts waistband
    {
      center: [0, -0.148, -0.004],
      rx: lerp(waistRx, hipRx, 0.82) + 0.011,
      rz: lerp(waistRz, hipRz, 0.82) + 0.011,
      matId: MAT_TRIM,
    },
  ];
  acc.addLoft(shirtRings, MAT_SHIRT, 28, true, true);

  // 4. Arms: Fitted Short Sleeves + Bare Forearms + Resting Mudra Hands
  for (const side of [-1, 1] as const) {
    const shoulder: Vec3 = [side * (halfShoulder - 0.012), 0.242, -0.012];
    const deltoid: Vec3 = [side * (halfShoulder + 0.016), 0.205, -0.006];
    const sleeveEnd: Vec3 = [side * (halfShoulder + 0.044), 0.112, 0.006];
    const elbow: Vec3 = [side * (halfShoulder + 0.066), 0.008, 0.024];
    const forearmMid: Vec3 = [side * (halfShoulder + 0.096), -0.102, 0.088];
    const wrist: Vec3 = [side * (halfShoulder + 0.125), -0.194, 0.146];

    const bicepR = isFemale ? 0.041 : isMale ? 0.050 : 0.045;
    const forearmR = isFemale ? 0.032 : isMale ? 0.039 : 0.035;
    const wristR = isFemale ? 0.023 : isMale ? 0.027 : 0.025;

    // Fitted Short Sleeve wrapping shoulder cap down mid-bicep with cuff lip
    acc.addLoft(
      [
        { center: [shoulder[0] - side * 0.018, shoulder[1] + 0.012, shoulder[2]], rx: bicepR * 1.15, rz: bicepR * 1.12, matId: MAT_SHIRT },
        { center: shoulder, rx: bicepR * 1.24, rz: bicepR * 1.18, matId: MAT_SHIRT },
        { center: deltoid, rx: bicepR * 1.18, rz: bicepR * 1.14, matId: MAT_SHIRT, fabricCrease: 0.0014 },
        { center: sleeveEnd, rx: bicepR * 1.14, rz: bicepR * 1.12, matId: MAT_SHIRT },
        { center: lerpVec3(sleeveEnd, elbow, 0.06), rx: bicepR * 1.16, rz: bicepR * 1.14, matId: MAT_TRIM },
      ],
      MAT_SHIRT,
      18,
      true,
      true,
      [0, 0, 1]
    );

    // Bare lower bicep -> elbow -> forearm -> wrist
    acc.addTaperedCurve(
      [
        lerpVec3(deltoid, sleeveEnd, 0.65),
        sleeveEnd,
        elbow,
        forearmMid,
        wrist,
      ],
      [
        [bicepR * 0.98, bicepR * 0.96],
        [bicepR * 0.95, bicepR * 0.93],
        [forearmR * 1.04, forearmR * 1.00],
        [forearmR * 0.96, forearmR * 0.92],
        [wristR, wristR * 0.84],
      ],
      MAT_SKIN,
      16,
      true,
      true,
      [0, 0, 1]
    );

    // Hand in serene Gyan mudra resting cleanly atop each knee
    const kneePos: Vec3 = [side * 0.352, -0.258, 0.148];
    buildMudraHand(acc, side, wrist, [kneePos[0] - side * 0.008, kneePos[1] + 0.044, kneePos[2] + 0.015]);
  }

  // 5. Pelvis Waistband + Clothing Bottoms (Track Pants vs Sports Shorts vs Neutral Joggers)
  // Waistband tucked slightly under T-shirt hem + pelvis/seat base
  acc.addLoft(
    [
      { center: [0, -0.132, -0.004], rx: hipRx * 0.88, rz: hipRz * 0.88, matId: MAT_TRIM },
      { center: [0, -0.165, -0.002], rx: hipRx * 0.98, rz: hipRz * 0.96, matId: MAT_TRIM },
      { center: [0, -0.215, 0.006], rx: hipRx * 1.06, rz: hipRz * 1.06, matId: MAT_BOTTOMS },
      { center: [0, -0.285, 0.012], rx: hipRx * 1.02, rz: hipRz * 1.08, matId: MAT_BOTTOMS },
    ],
    MAT_BOTTOMS,
    24,
    true,
    true
  );

  // Crossed Lotus Legs & Ankles/Feet (Right leg rests slightly over Left leg)
  const hipSocketY = -0.238;
  const thighR = isFemale ? 0.072 : isMale ? 0.078 : 0.074;
  const kneeR = isFemale ? 0.052 : isMale ? 0.056 : 0.054;
  const calfR = isFemale ? 0.048 : isMale ? 0.054 : 0.050;
  const ankleR = isFemale ? 0.031 : isMale ? 0.034 : 0.032;

  for (const side of [-1, 1] as const) {
    const isRight = side === 1;
    const hipOrigin: Vec3 = [side * (hipRx * 0.56), hipSocketY, 0.008];
    const thighMid: Vec3 = [side * 0.225, -0.252, 0.088];
    const knee: Vec3 = [side * 0.352, isRight ? -0.258 : -0.268, isRight ? 0.152 : 0.140];

    // Crossed shin sweeping inward across front
    const shinMid: Vec3 = [side * 0.135, isRight ? -0.278 : -0.305, isRight ? 0.218 : 0.192];
    const ankle: Vec3 = [-side * 0.095, isRight ? -0.296 : -0.326, isRight ? 0.222 : 0.184];
    const footMid: Vec3 = [-side * 0.135, isRight ? -0.292 : -0.324, isRight ? 0.205 : 0.172];
    const footToe: Vec3 = [-side * 0.168, isRight ? -0.288 : -0.322, isRight ? 0.184 : 0.154];

    if (isMale) {
      // MALE: Fitted athletic sports shorts covering upper-to-mid thigh with flared hem cuff
      const shortsEnd = lerpVec3(hipOrigin, knee, 0.62);
      acc.addLoft(
        [
          { center: hipOrigin, rx: thighR * 1.14, rz: thighR * 1.12, matId: MAT_BOTTOMS },
          { center: lerpVec3(hipOrigin, shortsEnd, 0.5), rx: thighR * 1.10, rz: thighR * 1.08, matId: MAT_BOTTOMS, fabricCrease: 0.0022 },
          { center: shortsEnd, rx: thighR * 1.12, rz: thighR * 1.10, matId: MAT_BOTTOMS },
          { center: lerpVec3(shortsEnd, knee, 0.08), rx: thighR * 1.15, rz: thighR * 1.12, matId: MAT_TRIM },
        ],
        MAT_BOTTOMS,
        18,
        true,
        true,
        [0, 1, 0]
      );

      // Bare athletic lower thigh -> knee -> muscular calf -> ankle -> foot
      acc.addTaperedCurve(
        [
          lerpVec3(hipOrigin, shortsEnd, 0.72),
          shortsEnd,
          knee,
          shinMid,
          ankle,
        ],
        [
          [thighR * 0.94, thighR * 0.92],
          [thighR * 0.88, thighR * 0.86],
          [kneeR, kneeR],
          [calfR, calfR * 0.94],
          [ankleR, ankleR * 0.90],
        ],
        MAT_SKIN,
        18,
        true,
        true,
        [0, 1, 0]
      );
    } else {
      // FEMALE (Track Pants) & NEUTRAL (Joggers): full pants down to ribbed ankle cuff
      const cuffPos = lerpVec3(shinMid, ankle, 0.72);
      const pantsR = thighR * 1.12;
      const pantsKneeR = kneeR * 1.14;
      const pantsCalfR = calfR * 1.12;

      acc.addLoft(
        [
          { center: hipOrigin, rx: pantsR, rz: pantsR * 0.98, matId: MAT_BOTTOMS },
          { center: thighMid, rx: lerp(pantsR, pantsKneeR, 0.55), rz: lerp(pantsR, pantsKneeR, 0.55), matId: MAT_BOTTOMS, fabricCrease: 0.0024 },
          { center: knee, rx: pantsKneeR, rz: pantsKneeR, matId: MAT_BOTTOMS, fabricCrease: 0.0020 },
          { center: shinMid, rx: pantsCalfR, rz: pantsCalfR, matId: MAT_BOTTOMS, fabricCrease: 0.0022 },
          { center: cuffPos, rx: ankleR * 1.24, rz: ankleR * 1.22, matId: MAT_BOTTOMS },
          // Distinct jogger ankle cuff band
          { center: lerpVec3(cuffPos, ankle, 0.35), rx: ankleR * 1.28, rz: ankleR * 1.26, matId: MAT_TRIM },
          { center: lerpVec3(cuffPos, ankle, 0.55), rx: ankleR * 1.12, rz: ankleR * 1.10, matId: MAT_TRIM },
        ],
        MAT_BOTTOMS,
        18,
        true,
        true,
        [0, 1, 0]
      );

      // Bare ankle peeking cleanly from track pant cuff into lotus foot
      acc.addTaperedCurve(
        [cuffPos, ankle],
        [
          [ankleR * 1.02, ankleR * 0.96],
          [ankleR, ankleR * 0.90],
        ],
        MAT_SKIN,
        14,
        true,
        true,
        [0, 1, 0]
      );
    }

    // Bare relaxed lotus foot (instep, arch & rounded toe)
    acc.addTaperedCurve(
      [ankle, footMid, footToe],
      [
        [ankleR * 0.98, ankleR * 0.88],
        [ankleR * 0.96, ankleR * 0.62],
        [ankleR * 0.72, ankleR * 0.42],
      ],
      MAT_SKIN,
      14,
      true,
      true,
      [0, 1, 0]
    );
  }

  return acc.toMeshData();
}
