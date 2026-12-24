// SPDX-License-Identifier: GPL-3.0-only
// Shaded tubes for hyperbolic edges. Each segment is one instanced quad that faces the camera; the fragment
// shader rounds it into a cylinder. A tube of constant hyperbolic radius shrinks in the picture by the same
// denominator the projection divides by (t + 1 in the Poincaré ball, t across the line of sight in Klein),
// so edges thin correctly toward the boundary and that gives the picture its depth.
import * as THREE from 'three';

export const TUBE_RADIUS = 0.02;
export const BACKDROP = Object.freeze({ background: '#1d2b44', backgroundBottom: '#090f1c' });

export const TUBE_VERTEX_SHADER = `
attribute vec4 startPoint;
attribute vec4 endPoint;
attribute vec3 tint;
uniform mat4 observerInverse;
uniform int ballModel;
uniform float tubeRadius;
uniform float viewportHeight;
varying vec3 edgeColor;
varying float hyperbolicDistance;
varying float across;
void main() {
  vec4 A = observerInverse * startPoint;
  vec4 B = observerInverse * endPoint;
  float da = A.x + (ballModel == 0 ? 1.0 : 0.0);
  float db = B.x + (ballModel == 0 ? 1.0 : 0.0);
  vec3 a = (modelViewMatrix * vec4(A.yzw / da, 1.0)).xyz;
  vec3 b = (modelViewMatrix * vec4(B.yzw / db, 1.0)).xyz;
  float near = projectionMatrix[3][2] / (projectionMatrix[2][2] - 1.0);
  float limit = -near * 1.01;
  if (a.z > limit && b.z > limit) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
  if (a.z > limit) a = mix(b, a, (limit - b.z) / (a.z - b.z));
  if (b.z > limit) b = mix(a, b, (limit - a.z) / (b.z - a.z));
  bool atEnd = position.y > 0.0;
  vec3 center = atEnd ? b : a;
  vec4 hyperboloid = atEnd ? B : A;
  // One picture pixel, measured at this depth, is the thinnest a tube is drawn.
  float pixel = -center.z * 2.0 / (projectionMatrix[1][1] * viewportHeight);
  float radius = max(tubeRadius / (atEnd ? db : da), pixel * 0.75);
  vec3 along = b - a;
  vec3 side = cross(along, center);
  side = dot(side, side) > 1e-20 ? normalize(side) : vec3(1.0, 0.0, 0.0);
  vec3 cap = dot(along, along) > 1e-20 ? normalize(along) * radius * 0.35 : vec3(0.0);
  center += side * position.x * radius + cap * position.y;
  float t = max(1.0, hyperboloid.x);
  hyperbolicDistance = log(t + sqrt(max(0.0, t * t - 1.0)));
  across = position.x;
  edgeColor = tint;
  gl_Position = projectionMatrix * vec4(center, 1.0);
}`;
export const TUBE_FRAGMENT_SHADER = `
uniform vec3 fogColor;
uniform vec3 farColor;
uniform float depthTint;
uniform float fogDensity;
varying vec3 edgeColor;
varying float hyperbolicDistance;
varying float across;
void main() {
  float facing = sqrt(max(0.0, 1.0 - across * across));
  vec3 base = mix(edgeColor, farColor, depthTint * smoothstep(0.6, 3.2, hyperbolicDistance));
  vec3 lit = base * (0.3 + 0.75 * facing) + vec3(0.22) * pow(facing, 12.0);
  gl_FragColor = vec4(mix(fogColor, lit, exp(-fogDensity * hyperbolicDistance)), 1.0);
  #include <colorspace_fragment>
}`;

export function tubeMaterial({ depthTest = true, radius = TUBE_RADIUS } = {}, shared = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      observerInverse: { value: new THREE.Matrix4() },
      ballModel: { value: 0 },
      viewportHeight: { value: 1 },
      fogColor: { value: new THREE.Color('#131d30') },
      farColor: { value: new THREE.Color('#8a6cff') },
      depthTint: { value: 0 },
      fogDensity: { value: 0.2 },
      ...shared,
      tubeRadius: { value: radius },
    },
    vertexShader: TUBE_VERTEX_SHADER,
    fragmentShader: TUBE_FRAGMENT_SHADER,
    side: THREE.DoubleSide,
    depthTest,
  });
}

// One-pixel edges with the same projection, tint and fade, for computers that draw WebGL in software.
export function lineMaterial(shared) {
  return new THREE.ShaderMaterial({
    vertexColors: true,
    uniforms: shared,
    vertexShader: `
attribute vec4 hyperboloid;
uniform mat4 observerInverse;
uniform int ballModel;
varying vec3 edgeColor;
varying float hyperbolicDistance;
varying float across;
void main() {
  vec4 X = observerInverse * hyperboloid;
  float t = max(1.0, X.x);
  hyperbolicDistance = log(t + sqrt(max(0.0, t * t - 1.0)));
  across = 0.55;
  edgeColor = color;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(X.yzw / (X.x + (ballModel == 0 ? 1.0 : 0.0)), 1.0);
}`,
    fragmentShader: TUBE_FRAGMENT_SHADER,
  });
}

export function isSoftwareRenderer(gl) {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return /swiftshader|llvmpipe|softpipe|basic render/i.test(
    String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
  );
}

// points: Float32Array of hyperboloid xyzw; indices: vertex pairs; colors: rgb per vertex.
export function tubeGeometry(points, indices, colors) {
  const count = indices.length / 2,
    starts = new Float32Array(count * 4),
    ends = new Float32Array(count * 4),
    tints = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const a = indices[i * 2],
      b = indices[i * 2 + 1];
    for (let k = 0; k < 4; k++) {
      starts[i * 4 + k] = points[a * 4 + k];
      ends[i * 4 + k] = points[b * 4 + k];
    }
    for (let k = 0; k < 3; k++) tints[i * 3 + k] = colors[a * 3 + k];
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute('startPoint', new THREE.InstancedBufferAttribute(starts, 4));
  geometry.setAttribute('endPoint', new THREE.InstancedBufferAttribute(ends, 4));
  geometry.setAttribute('tint', new THREE.InstancedBufferAttribute(tints, 3));
  geometry.instanceCount = count;
  return geometry;
}

// The edge of hyperbolic space: a faint rim on the unit sphere, brightest where it curves away.
export function boundaryRim() {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { rimColor: { value: new THREE.Color('#7fb6e8') } },
    vertexShader: `varying vec3 n; varying vec3 v;
void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); v = -p.xyz; n = normalMatrix * normal; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform vec3 rimColor; varying vec3 n; varying vec3 v;
void main() { float rim = 1.0 - abs(dot(normalize(n), normalize(v))); gl_FragColor = vec4(rimColor, 0.05 * rim + 0.5 * pow(rim, 7.0));
#include <colorspace_fragment>
}`,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), material);
}
