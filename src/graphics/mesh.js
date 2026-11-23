// Each rigid part is a single coloured mesh. Articulated parts stay independent.
import * as THREE from '../../vendor/three/three.module.min.js';

export { THREE };
export const TAU = Math.PI * 2;
export const clamp = (n, min = 0, max = 1) => Math.min(max, Math.max(min, n));
export function ease(n) {
  const t = clamp(n);
  return t * t * (3 - 2 * t);
}
export const mix = (a, b, t) => a + (b - a) * t;

export function group(parent, position = [0, 0, 0]) {
  const object = new THREE.Group();
  object.position.set(...position);
  parent.add(object);
  return object;
}

function roundedCube() {
  const geometry = new THREE.BoxGeometry(1, 1, 1, 4, 4, 4);
  const pos = geometry.attributes.position;
  const norm = geometry.attributes.normal;
  const v = new THREE.Vector3();
  const core = new THREE.Vector3();
  const axis = n => n === 0 ? 0 : Math.sign(n) * (Math.abs(n) === .25 ? .447 : .5);
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    v.set(axis(v.x), axis(v.y), axis(v.z));
    core.copy(v).clampScalar(-.405, .405);
    v.sub(core).normalize();
    norm.setXYZ(i, v.x, v.y, v.z);
    v.multiplyScalar(.095).add(core);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  return geometry;
}

const cube = roundedCube();
const sphere = new THREE.SphereGeometry(1, 20, 14);
const smallSphere = new THREE.SphereGeometry(1, 12, 8);
const roughRock = new THREE.IcosahedronGeometry(1, 0);
const cylinders = new Map();
const position = new THREE.Vector3();
const normal = new THREE.Vector3();
const tint = new THREE.Color();
const matrix = new THREE.Matrix4();
const normalMatrix = new THREE.Matrix3();
const rotation = new THREE.Quaternion();
const euler = new THREE.Euler();
const translation = new THREE.Vector3();
const scaling = new THREE.Vector3();

export const clay = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .77 });
export const enamel = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .33, metalness: .09 });
export const luminous = new THREE.MeshBasicMaterial({ vertexColors: true });

export function profile(points, depth, bevel = .025) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel,
    bevelSegments: 2, steps: 1, curveSegments: 8,
  });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

export function radialProfile(points, segments = 20) {
  return new THREE.LatheGeometry(points.map(([radius, y]) => new THREE.Vector2(radius, y)), segments);
}

export function swept(points, radii, steps = 20, sides = 8) {
  const curve = new THREE.CatmullRomCurve3(points.map(xyz => new THREE.Vector3(...xyz)));
  const geometry = new THREE.TubeGeometry(curve, steps, 1, sides, false);
  const pos = geometry.attributes.position;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const center = curve.getPointAt(t);
    const radius = typeof radii === 'function' ? radii(t) : radii;
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j;
      position.fromBufferAttribute(pos, k).sub(center).multiplyScalar(radius).add(center);
      pos.setXYZ(k, position.x, position.y, position.z);
    }
  }
  geometry.computeVertexNormals();
  return geometry;
}

export class MeshBuilder {
  constructor() {
    this.positions = [];
    this.normals = [];
    this.colors = [];
    this.indices = [];
  }

  add(geometry, color, at = [0, 0, 0], scale = [1, 1, 1], angles = [0, 0, 0]) {
    const start = this.positions.length / 3;
    const { position: vertices, normal: normals } = geometry.attributes;
    rotation.setFromEuler(euler.set(...angles));
    matrix.compose(translation.set(...at), rotation, scaling.set(...scale));
    normalMatrix.getNormalMatrix(matrix);
    tint.set(color);
    for (let i = 0; i < vertices.count; i++) {
      position.fromBufferAttribute(vertices, i).applyMatrix4(matrix);
      normal.fromBufferAttribute(normals, i).applyNormalMatrix(normalMatrix);
      this.positions.push(position.x, position.y, position.z);
      this.normals.push(normal.x, normal.y, normal.z);
      this.colors.push(tint.r, tint.g, tint.b);
    }
    const indices = geometry.index;
    for (let i = 0; i < (indices?.count ?? vertices.count); i++) {
      this.indices.push(start + (indices ? indices.getX(i) : i));
    }
  }

  box(color, at, dimensions, angles) {
    this.add(cube, color, at, dimensions, angles);
  }

  ball(color, at, radii, angles, detail = false) {
    this.add(detail ? sphere : smallSphere, color, at, radii, angles);
  }

  rock(color, at, radii, angles) {
    this.add(roughRock, color, at, radii, angles);
  }

  cylinder(color, at, top, bottom, height, angles, sides = 20) {
    const ratio = top / bottom;
    const key = `${sides}/${ratio}`;
    if (!cylinders.has(key)) cylinders.set(key, new THREE.CylinderGeometry(ratio, 1, 1, sides));
    this.add(cylinders.get(key), color, at, [bottom, height, bottom], angles);
  }

  rod(color, a, b, radius, endRadius = radius, sides = 10) {
    const av = new THREE.Vector3(...a);
    const bv = new THREE.Vector3(...b);
    const axis = bv.clone().sub(av);
    const direction = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.clone().normalize());
    const angles = new THREE.Euler().setFromQuaternion(direction);
    this.cylinder(color, av.lerp(bv, .5).toArray(), endRadius, radius, axis.length(),
      [angles.x, angles.y, angles.z], sides);
  }

  tube(color, points, radius, steps, sides) {
    this.add(swept(points, radius, steps, sides), color);
  }

  geometry() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    geometry.computeBoundingSphere();
    return geometry;
  }

  mesh(parent, material = clay) {
    const mesh = new THREE.Mesh(this.geometry(), material);
    mesh.castShadow = material !== luminous;
    mesh.receiveShadow = material !== luminous;
    parent.add(mesh);
    return mesh;
  }
}

export function build(parent, draw, material = clay) {
  const builder = new MeshBuilder();
  draw(builder);
  return builder.mesh(parent, material);
}

// Only finished scene meshes go to the GPU. Primitive templates and materials are shared.
export function disposeScene(scene) {
  const geometries = new Set();
  scene.traverse(object => {
    if (object.geometry) geometries.add(object.geometry);
    if (object.isInstancedMesh) object.dispose();
    if (object.isLight && object.shadow) object.shadow.dispose();
    if (object.userData.ownMaterial) object.material.dispose();
  });
  for (const geometry of geometries) geometry.dispose();
  scene.clear();
}
