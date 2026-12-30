import * as THREE from 'three';

export interface CarRig {
  group: THREE.Group;
  wheels: THREE.Mesh[];
}

/** डिटेल्ड 3D स्पोर्ट्स कार / SUV (चमकती मैटेलिक बॉडी, काँच की विंडशील्ड, हेडलाइट्स, टेललाइट्स और घूमते रिम वाले टायर) */
export function createDetailedCar(colorHex: number, isRace = false): CarRig {
  const group = new THREE.Group();
  const wheels: THREE.Mesh[] = [];

  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    metalness: 0.72,
    roughness: 0.22,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.9,
    roughness: 0.1,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x111318,
    roughness: 0.85,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xd4d4d8,
    metalness: 0.9,
    roughness: 0.2,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 2.2,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xff2222,
    emissive: 0xff0000,
    emissiveIntensity: 2.0,
  });

  // मुख्य चेसिस
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(2.15, isRace ? 0.55 : 0.72, 4.3),
    bodyMat
  );
  base.position.y = 0.68;
  group.add(base);

  // केबिन / रूफ़
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.78, isRace ? 0.52 : 0.68, isRace ? 1.9 : 2.1),
    bodyMat
  );
  cabin.position.set(0, isRace ? 1.15 : 1.32, -0.25);
  group.add(cabin);

  // आगे और पीछे के शीशे (विंडशील्ड)
  const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.44, 0.08), glassMat);
  frontGlass.position.set(0, isRace ? 1.15 : 1.32, 0.78);
  group.add(frontGlass);

  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.44, 0.08), glassMat);
  rearGlass.position.set(0, isRace ? 1.15 : 1.32, -1.28);
  group.add(rearGlass);

  // साइड विंडो
  const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.36, 1.45), glassMat);
  sideGlass.position.set(0, isRace ? 1.15 : 1.32, -0.25);
  group.add(sideGlass);

  // रेसिंग कार के लिए पीछे का स्पॉइलर
  if (isRace) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.38), tireMat);
    wing.position.set(0, 1.25, -2.0);
    group.add(wing);
    for (const sx of [-0.65, 0.65]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.35, 0.14), tireMat);
      post.position.set(sx, 1.05, -1.95);
      group.add(post);
    }
  }

  // आगे की हेडलाइट्स
  for (const hx of [-0.72, 0.72]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.08), headlightMat);
    hl.position.set(hx, 0.75, 2.15);
    group.add(hl);
  }

  // पीछे की लाल टेललाइट्स
  for (const tx of [-0.72, 0.72]) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.08), taillightMat);
    tl.position.set(tx, 0.76, -2.15);
    group.add(tl);
  }

  // 4 घूमने वाले पहिये (टायर + सिल्वर रिम)
  const wheelPositions: [number, number][] = [
    [-1.08, 1.32],
    [1.08, 1.32],
    [-1.08, -1.32],
    [1.08, -1.32],
  ];

  for (const [wx, wz] of wheelPositions) {
    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.28, 16),
      tireMat
    );
    tire.rotation.z = Math.PI / 2;
    tire.position.set(wx, 0.42, wz);

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.31, 10),
      rimMat
    );
    tire.add(rim);

    group.add(tire);
    wheels.push(tire);
  }

  return { group, wheels };
}

export interface CharacterRig {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
}

/** डिटेल्ड 3D इंसान / सुपरहीरो (चलते हुए हाथ और पैर के साथ) */
export function createDetailedCharacter(isHero = false): CharacterRig {
  const group = new THREE.Group();

  const suitMat = new THREE.MeshStandardMaterial({
    color: isHero ? 0x1d4ed8 : 0xea580c,
    roughness: 0.55,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: isHero ? 0x991b1b : 0x1e293b,
    roughness: 0.7,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xe6b89c,
    roughness: 0.65,
  });

  // धड़ (Torso)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.85, 0.38), suitMat);
  torso.position.y = 1.3;
  group.add(torso);

  // सुपरहीरो के लिए केप (चोगा)
  if (isHero) {
    const cape = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.95, 0.05),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6 })
    );
    cape.position.set(0, 1.25, -0.24);
    cape.rotation.x = 0.16;
    group.add(cape);
  }

  // सिर (Head)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 14), skinMat);
  head.position.y = 2.02;
  group.add(head);

  // हाथ
  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.72, 0.2), suitMat);
  leftArm.position.set(-0.46, 1.32, 0);
  group.add(leftArm);

  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.72, 0.2), suitMat);
  rightArm.position.set(0.46, 1.32, 0);
  group.add(rightArm);

  // पैर
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.78, 0.24), pantsMat);
  leftLeg.position.set(-0.18, 0.45, 0);
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.78, 0.24), pantsMat);
  rightLeg.position.set(0.18, 0.45, 0);
  group.add(rightLeg);

  return { group, leftLeg, rightLeg, leftArm, rightArm };
}

/** बेहतर मल्टी-लेयर 3D पेड़ (नारियल/जंगल के पेड़) */
export function createDetailedTree(isPalm = false): THREE.Group {
  const tree = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({
    color: isPalm ? 0x1f7a3e : 0x246b32,
    roughness: 0.85,
  });

  if (isPalm) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 5.2, 8), trunkMat);
    trunk.position.y = 2.6;
    tree.add(trunk);

    for (let i = 0; i < 6; i++) {
      const frond = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 2.8), leafMat);
      frond.position.y = 5.2;
      frond.rotation.y = (i * Math.PI * 2) / 6;
      frond.rotation.x = 0.28;
      tree.add(frond);
    }
  } else {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 2.4, 8), trunkMat);
    trunk.position.y = 1.2;
    tree.add(trunk);

    const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 0), leafMat);
    c1.position.y = 3.1;
    tree.add(c1);

    const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 0), leafMat);
    c2.position.set(0.45, 4.1, 0.25);
    tree.add(c2);
  }

  return tree;
}

/** शहर की स्ट्रीट लाइट (चमकते बल्ब के साथ) */
export function createStreetLight(): THREE.Group {
  const group = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.7, roughness: 0.4 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfde047,
    emissiveIntensity: 2.2,
  });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 6.2, 8), poleMat);
  pole.position.y = 3.1;
  group.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, 0.1), poleMat);
  arm.position.set(0.55, 6.1, 0);
  group.add(arm);

  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 0.25), bulbMat);
  bulb.position.set(1.05, 6.0, 0);
  group.add(bulb);

  return group;
}
