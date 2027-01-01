'use strict';

// Keep generated paint, windows and road markings intact while adding relief
// from a local grayscale scan. A failed request leaves the base texture usable.
const surfaceImages = new Map();
function surfaceScan(name, apply) {
  const owner = world;
  if (!surfaceImages.has(name)) {
    const image = new Image();
    image.src = 'assets/circuit/' + name + '.webp';
    surfaceImages.set(name, image.decode().then(() => image).catch(() => {
      console.warn('Textura indisponível', name);
      surfaceImages.delete(name);
      return null;
    }));
  }
  surfaceImages.get(name).then(image => {
    if (image && world === owner) apply(image);
  });
}

function blendScan(texture, name, across, along, strength) {
  surfaceScan(name, image => {
    const c = texture.image, ctx = c.getContext('2d');
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.globalAlpha = strength;
    for (let i = 0; i < across; i++) for (let j = 0; j < along; j++) {
      ctx.drawImage(image, i * c.width / across, j * c.height / along,
        c.width / across, c.height / along);
    }
    ctx.restore();
    texture.needsUpdate = true;
  });
  return texture;
}

// Terrain already carries biome colours, height and slope shading. The scan
// modulates them at a fixed scale in metres, with mipmaps for long sightlines.
function groundScan(material, name, width, length, tile) {
  surfaceScan(name, image => {
    const map = canvasTex(512, 512, g => {
      g.fillStyle = '#bfbfbf'; g.fillRect(0, 0, 512, 512);
      g.globalAlpha = .55; g.drawImage(image, 0, 0);
    }, true);
    map.repeat.set(width / tile, length / tile);
    material.map = map;
    material.color.multiplyScalar(circ.hawaii || circ.desert || circ.paz || circ.paris ? 1.33 : .91);
    material.needsUpdate = true;
  });
}

function sidewalkMap(night) {
  const tex = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = night ? '#090819' : '#56545a'; g.fillRect(0, 0, w, h);
    for (let row = 0; row < 8; row++) for (let col = -1; col < 6; col++) {
      const x = col * 96 + (row % 2) * 48, y = row * 64;
      const n = (row * 17 + col * 23 + 27) % 13;
      g.fillStyle = night ? `rgb(${24+n},${22+n},${40+n})` : `rgb(${151+n},${148+n},${142+n})`;
      g.fillRect(x + 1, y + 1, 94, 62);
      g.fillStyle = 'rgba(255,255,255,.24)'; g.fillRect(x + 1, y + 1, 94, 2);
      g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x + 2, y + 60, 93, 3);
    }
    // Continuous granite edging with a recessed drainage grate.
    g.fillStyle = night ? '#333248' : '#bab6a8'; g.fillRect(0, 0, 28, h);
    g.fillStyle = '#45434a'; g.fillRect(27, 0, 2, h);
    g.fillRect(2, 164, 24, 52);
    g.fillStyle = '#181922';
    for (let y = 167; y < 214; y += 6) g.fillRect(4, y, 20, 3);
  }, true);
  return blendScan(tex, 'sandstone_blocks_05', 2, 2, .38);
}

// Each builder reserves existing lots, then batches identical GLBs. Placement
// is synchronous, so loading order never changes the seeded track layout.
const circuitLots = new WeakMap();
function buildingLot(name, x, y, z, yaw, width, height, depth) {
  const owner = world;
  if (!circuitLots.has(owner)) circuitLots.set(owner, new Map());
  const batches = circuitLots.get(owner);
  if (!batches.has(name)) {
    const lots = [];
    batches.set(name, lots);
    const fallback = () => {
      if (owner !== world) return;
      const map = canvasTex(128, 128, g => {
        g.fillStyle = '#8f8078'; g.fillRect(0, 0, 128, 128);
        g.fillStyle = '#323c4c';
        for (let i = 4; i < 128; i += 24) for (let j = 8; j < 128; j += 28) g.fillRect(i, j, 14, 17);
      });
      fillLots(name, lots, new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ map }));
    };
    if (!THREE.GLTFLoader) Promise.resolve().then(fallback);
    else new THREE.GLTFLoader().load('assets/circuit/' + name + '.glb', gltf => {
      const source = gltf.scene.children[0];
      if (world !== owner) {
        source.geometry.dispose();
        if (source.material.map) source.material.map.dispose();
        source.material.dispose();
        return;
      }
      const geo = source.geometry, mat = source.material;
      if (!geo.attributes.normal) geo.computeVertexNormals();
      mat.roughness = .84;
      mat.metalness = .04;
      if (name !== 'paris' && name !== 'downtown') {
        mat.color.multiplyScalar(.72);
        mat.envMapIntensity = .35;
      }
      if (name === 'downtown') {
        // Only the blue window panes pick up the nighttime glow.
        mat.onBeforeCompile = sh => {
          sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>',
            'totalEmissiveRadiance += diffuseColor.rgb * smoothstep(.16, .36, diffuseColor.b - diffuseColor.r) * 1.35;');
        };
      }
      fillLots(name, lots, geo, mat);
    }, undefined, fallback);
  }
  batches.get(name).push({ x, y, z, yaw, width, height, depth });
}

function fillLots(name, lots, geometry, material) {
  geometry.computeBoundingBox();
  const size = geometry.boundingBox.getSize(new THREE.Vector3());
  const center = geometry.boundingBox.getCenter(new THREE.Vector3());
  geometry.translate(-center.x, -geometry.boundingBox.min.y, -center.z);
  const buildings = new THREE.InstancedMesh(geometry, material, lots.length);
  const pose = new THREE.Object3D();
  lots.forEach(({ x, y, z, yaw, width, height, depth }, i) => {
    pose.rotation.y = yaw;
    pose.position.set(x, y, z);
    pose.scale.set(width / size.x, height / size.y, depth / size.z);
    pose.updateMatrix();
    buildings.setMatrixAt(i, pose.matrix);
  });
  buildings.name = 'lots-' + name;
  buildings.frustumCulled = false;
  buildings.receiveShadow = true;
  world.add(buildings);
}

// Anchor the detailed facades to a level plinth sampled from the actual
// triangulated hillside. All plinths on a circuit share one draw call.
function hillsideLots(ground) {
  const bases = [];
  return {
    put(name, x, z, yaw, width, height, depth) {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      const levels = [ground(x, z)];
      for (const u of [-width / 2, width / 2]) for (const v of [-depth / 2, depth / 2]) {
        levels.push(ground(x + c * u + s * v, z - s * u + c * v));
      }
      const floor = Math.min(...levels) - .35;
      const y = Math.max(...levels) - .08;
      buildingLot(name, x, y, z, yaw, width, height, depth);
      bases.push({ x, y: floor, z, yaw, width, height: y - floor + .02, depth });
    },
    finish() {
      if (bases.length) fillLots('foundation', bases, new THREE.BoxGeometry(),
        new THREE.MeshStandardMaterial({ color: 0x736557, roughness: 1 }));
    }
  };
}

function landscapeScan() {
  if (circ.desert) return 'sand_01';
  if (circ.paris) return 'cobblestone_pavement';
  return circ.paz ? 'rocky_terrain_02' : 'aerial_grass_rock';
}
