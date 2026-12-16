import * as THREE from 'three';

const palettes = [
  { skin: 0x53dc96, muzzle: 0x88ecaa, crest: 0xff7442, wing: 0xffb455 },
  { skin: 0x59baff, muzzle: 0x90e3ff, crest: 0xff825c, wing: 0xffcd61 },
  { skin: 0xff83af, muzzle: 0xffaec5, crest: 0xb66af5, wing: 0xffc172 },
  { skin: 0xad8bff, muzzle: 0xceafff, crest: 0x37d8c4, wing: 0x80f0de },
];
const ivory = 0xfff1c4, butter = 0xffdf84;
const v = (x, y, z) => new THREE.Vector3(x, y, z);

function oval(color, [x, y, z], scale, rotation = [0, 0, 0], segments = 16) {
  const shape = new THREE.SphereGeometry(1, segments, Math.round(segments * .7));
  shape.scale(...scale);
  shape.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rotation, 'YXZ')));
  return { shape: shape.translate(x, y, z), color };
}

// Tapered forms for horns, spines, and the wing edges. Control points include radius.
function sweep(color, points, rings = 12, sides = 10) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => v(x, y, z)));
  const frames = curve.computeFrenetFrames(rings, false);
  const shape = new THREE.PlaneGeometry(1, 1, sides - 1, rings);
  // Join the last edge to the first so the seam shares smooth normals.
  const indices = [...shape.index.array];
  for (let j = 0; j < rings; j++) {
    const start = j * sides, end = start + sides - 1;
    indices.push(end, end + sides, start, start, end + sides, start + sides);
  }
  shape.setIndex(indices);
  const positions = shape.attributes.position;
  for (let j = 0; j <= rings; j++) {
    const t = j / rings;
    const center = curve.getPointAt(t);
    const k = curve.getUtoTmapping(t) * (points.length - 1);
    const i = Math.min(points.length - 2, Math.floor(k));
    const radius = THREE.MathUtils.lerp(points[i][3], points[i + 1][3], k - i);
    for (let n = 0; n < sides; n++) {
      const a = n * 2 * Math.PI / sides;
      const p = center.clone()
        .addScaledVector(frames.normals[j], Math.cos(a) * radius)
        .addScaledVector(frames.binormals[j], Math.sin(a) * radius);
      positions.setXYZ(j * sides + n, p.x, p.y, p.z);
    }
  }
  shape.computeVertexNormals();
  return { shape, color };
}

function surface(color, cols, rows, point) {
  const shape = new THREE.PlaneGeometry(1, 1, cols, rows);
  for (let y = 0; y <= rows; y++) {
    for (let x = 0; x <= cols; x++) {
      shape.attributes.position.setXYZ(y * (cols + 1) + x, ...point(x / cols, y / rows));
    }
  }
  shape.computeVertexNormals();
  return { shape, color };
}

export function createDragon() {
  const group = new THREE.Group();
  const finish = new THREE.MeshPhongMaterial({
    vertexColors: true, side: THREE.DoubleSide, shininess: 28, specular: 0x242424,
  });
  const enamel = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const paint = [];

  // Pack the little details of each moving part into a single draw call.
  function assemble(parts, material = finish, shade) {
    const shape = new THREE.BufferGeometry();
    const positions = [], normals = [], indices = [], ranges = [];
    for (const { shape: part, color } of parts) {
      const start = positions.length / 3;
      positions.push(...part.attributes.position.array);
      normals.push(...part.attributes.normal.array);
      for (const index of part.index.array) indices.push(index + start);
      ranges.push({ start, end: positions.length / 3, color });
    }
    shape.setIndex(indices);
    shape.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    shape.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    const colors = new THREE.BufferAttribute(new Float32Array(positions.length), 3);
    shape.setAttribute('color', colors);
    paint.push(palette => {
      for (const { start, end, color } of ranges) {
        const c = new THREE.Color(palette[color] ?? color);
        for (let i = start; i < end; i++) {
          const light = shade ? shade(positions[3 * i], positions[3 * i + 1], positions[3 * i + 2]) : 1;
          colors.setXYZ(i, c.r * light, c.g * light, c.b * light);
        }
      }
      colors.needsUpdate = true;
    });
    return new THREE.Mesh(shape, material);
  }

  function setColor(index) {
    paint.forEach(apply => apply(palettes[index] ?? palettes[0]));
  }

  function pair(parent, mesh, x, y, z) {
    const other = mesh.clone();
    other.scale.x = -1;
    mesh.position.set(x, y, z);
    other.position.set(-x, y, z);
    parent.add(mesh, other);
    return [mesh, other];
  }

  const face = [
    oval('skin', [0, 0, 0], [1, .845, .835], undefined, 40),
    oval(ivory, [0, -.426, .59], [.56, .264, .357], undefined, 28),
    oval('muzzle', [0, -.23, .659], [.63, .407, .442], undefined, 36),
    // The crest runs from the forehead all the way down the nape.
    oval('crest', [0, .81, -.022], [.157, .285, .213], [-.46, 0, 0], 22),
    oval('crest', [0, .685, -.468], [.152, .27, .201], [-.78, 0, 0], 22),
    oval('crest', [0, .35, -.77], [.143, .253, .188], [-1.18, 0, 0]),
    oval('crest', [0, -.057, -.816], [.128, .212, .17], [-1.64, 0, 0]),
  ];
  for (const s of [-1, 1]) {
    face.push(
      // Curved ivory horns and leaf-shaped ears.
      sweep(ivory, [
        [s * .553, .49, -.083, .196], [s * .646, .77, -.106, .175],
        [s * .724, 1.006, -.205, .112], [s * .73, 1.177, -.35, .055],
        [s * .729, 1.207, -.383, 0],
      ], 20, 18),
      oval('skin', [s * .969, .296, -.117], [.4, .194, .148], [.2, s * .35, s * .49], 22),
      oval('muzzle', [s * 1.039, .331, -.045], [.274, .118, .09], [.2, s * .35, s * .49], 18),
      oval(0xff8796, [s * .66, -.129, .606], [.166, .088, .038], [.16, s * .626, s * .11]),
      oval(0x226058, [s * .203, -.112, 1.059], [.052, .069, .026], [-.32, s * .236, s * .21]),
      // A little constellation of lighter scales across the brow.
      oval('muzzle', [s * .203, .558, .606], [.068, .092, .018], [-.731, s * .21, s * -.47]),
    );
  }
  face.push(oval('muzzle', [0, .629, .564], [.095, .127, .019], [-.83, 0, 0]));
  const head = assemble(face);
  group.add(head);

  // The smile and tongue follow the surface of the round muzzle.
  function onMuzzle(x, y, lift) {
    const height = 1 - (x / .63) ** 2 - ((y + .23) / .407) ** 2;
    return [x, y, .659 + .442 * Math.sqrt(height) + lift];
  }
  const smile = assemble([
    surface(0x562440, 24, 6, (u, t) => {
      const a = 2 * u - 1;
      return onMuzzle(.309 * a, -.256 - (.068 + .184 * t) * (1 - a * a), .009);
    }),
    surface(0xff7489, 18, 4, (u, t) => {
      const a = 2 * u - 1;
      return onMuzzle(.184 * a, -.442 - .065 * t * (1 - a * a) + .043 * (1 - t) * (1 - a * a), .015);
    }),
    ...[-1, 1].map(s => surface(0xfff9e6, 7, 4, (u, t) => {
      const x = s * (.186 + (u - .5) * .086 * (1 - t * .93) - .007 * t);
      return onMuzzle(x, -.323 + .067 * (x / .309) ** 2 - .073 * t, .015);
    })),
  ], enamel);
  head.add(smile);

  const eyes = pair(head, assemble([
    oval(0x1e193b, [0, 0, 0], [.181, .232, .099], undefined, 26),
    oval(0x515690, [0, -.113, .023], [.132, .101, .066], undefined, 20),
    oval(0x201d3e, [0, .018, .024], [.164, .194, .087], undefined, 22),
  ], enamel), .449, .151, .731);
  const shine = assemble([
    oval(0xffffff, [-.052, .076, .103], [.058, .065, .025]),
    oval(0xffffff, [.074, -.034, .101], [.028, .028, .014], undefined, 10),
  ], enamel);
  eyes[0].add(shine);
  const reflection = shine.clone();
  reflection.scale.x = -1;
  eyes[1].add(reflection);
  eyes[0].rotation.y = .377;
  eyes[1].rotation.y = -.377;

  const torso = assemble([
    oval('skin', [0, -.589, -.057], [.722, .841, .663], undefined, 30),
    oval(butter, [0, -.685, .242], [.531, .686, .439], [.112, 0, 0], 30),
    oval('crest', [0, -.444, -.686], [.118, .222, .18], [-1.64, 0, 0]),
    oval('crest', [0, -.801, -.676], [.105, .21, .165], [-1.91, 0, 0]),
  ], finish, (x, y) => {
    // Soft contact shadows under the chin and beside the paws.
    const chin = THREE.MathUtils.smoothstep(y, -.57, -.21);
    const paw = Math.exp(-((Math.abs(x) - .59) ** 2 + (y + .62) ** 2) * 27);
    return 1 - .45 * chin - .31 * paw;
  });
  group.add(torso);
  const hands = pair(torso, assemble([
    oval('skin', [.144, -.159, .19], [.245, .369, .219], [-.798, 0, .426], 22),
    ...[-1, 0, 1].map(i => oval(ivory, [.249 + i * .108, -.343 - i * .012, .441 - i * i * .025 - .02 * i],
      [.048, .066, .089], [.354, i * .27, 0], 12)),
  ]), .529, -.335, .092);
  const feet = pair(torso, assemble([
    oval('skin', [.071, -.166, -.07], [.328, .37, .314], [.4, 0, .3], 22),
    oval('skin', [.194, -.412, .084], [.266, .252, .369], [.318, .271, 0], 22),
    oval('muzzle', [.207, -.516, .145], [.211, .17, .28], [.512, .271, 0], 18),
    ...[-1, 0, 1].map(i => oval(ivory, [.282 + i * .122, -.448, .407 - .047 * i - i * i * .036],
      [.055, .071, .109], [0, .271 + i * .169, 0], 14)),
  ]), .404, -.94, -.067);

  const tail = assemble([
    sweep('skin', [
      [0, 0, .082, .382], [0, -.084, -.393, .321], [0, -.113, -.924, .235],
      [0, .011, -1.455, .144], [0, .253, -1.812, .073], [0, .523, -1.859, 0],
    ], 28, 18),
    oval('crest', [0, .18, -.54], [.088, .187, .14], [-.47, 0, 0]),
    oval('crest', [0, .088, -.926], [.085, .152, .13], [-.301, 0, 0]),
    oval('crest', [0, .112, -1.281], [.075, .148, .123]),
    sweep('crest', [
      [0, .166, -1.71, .067], [0, .348, -1.896, .166],
      [0, .542, -1.912, .121], [0, .69, -1.888, 0],
    ], 12, 14),
  ]);
  group.add(tail);

  // Curved, scalloped membranes radiate from the wrist, under a rounded leading edge.
  const wrist = v(1.099, 1.025, -.126);
  const corners = [v(0, 0, 0), v(.644, -.367, -.353), v(1.386, -.333, -.404), v(2.16, .587, -.263)];
  const bows = [v(.182, -.058, -.189), v(.967, .189, -.409), v(1.504, .399, -.417)];
  const wing = [
    sweep('skin', [
      [0, 0, 0, .146], [.439, .633, -.048, .126], [1.099, 1.025, -.126, .102],
      [1.773, .981, -.181, .079], [2.11, .703, -.242, .057], [2.16, .587, -.263, 0],
    ], 26, 14),
    oval(ivory, [1.141, 1.099, -.121], [.092, .149, .088], [-.3, 0, -.443]),
  ];
  for (let i = 0; i < 3; i++) {
    const edge = new THREE.QuadraticBezierCurve3(corners[i], bows[i], corners[i + 1]);
    const rib = corners[i].clone().lerp(wrist, .54);
    rib.z += .101;
    if (i > 0) wing.push(sweep('crest', [
      [...wrist, .054], [...rib, .039], [...corners[i], .004],
    ], 10, 8));
    wing.push(surface('wing', 12, 12, (u, t) => {
      const p = wrist.clone().lerp(edge.getPoint(u), t);
      const bulge = Math.sin(t * Math.PI);
      const rim = i === 0 ? 1 - u : i === 2 ? u : 0;
      p.z += bulge * (.099 * (1 - rim) - .076 * Math.sin(Math.PI * u));
      if (i === 0) p.y += bulge * .147 * (1 - u);
      if (i === 2) p.y += bulge * .191 * u;
      return p;
    }));
  }
  const wings = pair(group, assemble(wing), .528, -.342, -.307);

  function update(time, flight, turn) {
    const wave = Math.sin(time * 2.67);
    const flap = Math.sin(time * 5.91) * (1 - flight) + Math.sin(time * 9.55) * flight;
    const beat = time % 4.85;
    const blink = Math.max(.044, Math.min(1, Math.abs(beat - 2.62) * 11, Math.abs(beat - 4.73) * 12));
    head.position.set(0, .486 - .328 * flight + wave * .022, .164 + .769 * flight);
    head.rotation.set(-.055 + .19 * flight + wave * .028,
      Math.sin(time * 1.61) * .066 - turn * .18, Math.sin(time * 1.33) * .063 - turn * .092);
    torso.rotation.x = 1.155 * flight + .035 * Math.cos(time * 2.67);
    tail.position.set(0, -1.053 + .815 * flight, -.337 - .71 * flight);
    tail.rotation.set(-.352 + .083 * flap + .309 * flight,
      .814 * (1 - flight) + .204 * Math.sin(time * 2.38) + turn * .42, 0, 'YXZ');
    for (let i = 0; i < 2; i++) {
      const side = i ? -1 : 1;
      eyes[i].scale.y = blink;
      wings[i].rotation.set(1.099 * flight, side * Math.cos(time * 5.91) * .226,
        side * (.181 + flight * .29) * flap, 'ZXY');
      hands[i].rotation.z = side * (.107 * Math.sin(time * 2.9 + i) + .301 * flight);
      feet[i].rotation.x = side * .137 * Math.sin(time * 3.86) + .454 * flight;
    }
  }

  setColor(0);
  update(0, 0, 0);
  return { group, update, setColor };
}
