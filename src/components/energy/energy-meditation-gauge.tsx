"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { Zap } from "lucide-react";
import { cn } from "cn";
import {
  buildMeditationCharacterMesh,
  type CharacterMeshData,
} from "@/components/energy/meditation-character-mesh";
import { useAtomica } from "@/context/atomica-context";
import type { UserGender } from "@/types/atomica";

export interface EnergyMeditationGaugeProps {
  score: number;
  statusLabel: string;
  eyebrow?: string;
  gender?: UserGender;
  sizeClassName?: string;
  showZapInEyebrow?: boolean;
  badgeVariant?: "primary" | "sage";
  surfaceTheme?: "default" | "blush-hero";
  ariaLabel: string;
}

const HALO_VERT_SOURCE = `
attribute vec2 aQuad;
varying vec2 vUv;
void main() {
  vUv = aQuad * 0.5 + 0.5;
  gl_Position = vec4(aQuad, 0.0, 1.0);
}
`;

const HALO_FRAG_SOURCE = `
precision mediump float;
varying vec2 vUv;
uniform float uTime;
uniform float uFill;
uniform float uReducedMotion;

void main() {
  float bob = (1.0 - uReducedMotion) * sin(uTime * 1.15);
  // Subtle floating ground shadow + coral-lavender energy bounce below lotus knees
  vec2 d = (vUv - vec2(0.5, 0.145)) * vec2(2.3, 9.2);
  float distSq = dot(d, d);
  float scale = 1.0 + bob * 0.06;
  float softGlow = exp(-distSq * scale * 2.2);

  vec3 shadowCol = vec3(0.18, 0.11, 0.18);
  vec3 energyBounce = mix(vec3(1.0, 0.42, 0.42), vec3(0.608, 0.608, 0.80), 0.45);
  vec3 col = mix(shadowCol, energyBounce, 0.35 + 0.55 * uFill);
  float alpha = softGlow * (0.20 + 0.14 * uFill);
  gl_FragColor = vec4(col * alpha, alpha);
}
`;

const CHARACTER_VERT_SOURCE = `
attribute vec3 aPosition;
attribute vec3 aNormal;
attribute float aMatId;

uniform float uTime;
uniform float uReducedMotion;
uniform vec2 uTilt;
uniform float uAspect;

varying vec3 vNormal;
varying vec3 vWorldPos;
varying vec3 vLocalPos;
varying float vMatId;

mat3 rotateY(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat3(c, 0.0, s, 0.0, 1.0, 0.0, -s, 0.0, c);
}

mat3 rotateX(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat3(1.0, 0.0, 0.0, 0.0, c, -s, 0.0, s, c);
}

void main() {
  vec3 pos = aPosition;
  vec3 norm = normalize(aNormal);

  // Subtle serene breathing expansion across chest/ribcage & gentle shoulder lift
  float breathCycle = (1.0 - uReducedMotion) * sin(uTime * 1.35);
  float chestBand = smoothstep(-0.04, 0.13, pos.y) * smoothstep(0.28, 0.16, pos.y);
  float frontChest = smoothstep(-0.04, 0.09, pos.z);
  float shoulderBand = smoothstep(0.16, 0.25, pos.y) * smoothstep(0.36, 0.25, pos.y);

  pos += norm * (chestBand * (0.35 + 0.65 * frontChest) * 0.0046 * breathCycle);
  pos.y += shoulderBand * 0.0022 * breathCycle;

  vLocalPos = pos;
  vMatId = aMatId;

  float yaw = (1.0 - uReducedMotion) * sin(uTime * 0.45) * 0.15 + uTilt.x * 0.44;
  float pitch = 0.065 + uTilt.y * 0.18;
  mat3 rot = rotateX(pitch) * rotateY(yaw);

  vec3 rotatedPos = rot * (pos - vec3(0.0, 0.105, 0.0));
  vec3 rotatedNorm = normalize(rot * norm);

  // Smooth floating hover motion
  float floatY = (1.0 - uReducedMotion) * sin(uTime * 1.15) * 0.022;
  vec3 viewPos = rotatedPos + vec3(0.0, floatY, -1.94);

  vWorldPos = viewPos;
  vNormal = rotatedNorm;

  // Perspective projection matrix (~34 deg vertical FOV, perspective-correct w)
  float f = 3.22;
  float near = 0.2;
  float far = 10.0;
  float xClip = (viewPos.x * f) / uAspect;
  float yClip = viewPos.y * f;
  float zClip = (viewPos.z * (far + near) + 2.0 * far * near) / (near - far);

  gl_Position = vec4(xClip, yClip, zClip, -viewPos.z);
}
`;

const CHARACTER_FRAG_SOURCE = `
precision highp float;

varying vec3 vNormal;
varying vec3 vWorldPos;
varying vec3 vLocalPos;
varying float vMatId;

uniform float uTime;
uniform float uFill;
uniform float uMinY;
uniform float uMaxY;
uniform float uPass;      // 0.0 = interior back wall, 1.0 = exterior front glass
uniform float uIsHero;    // 1.0 = vibrant coral-lavender hero card

void main() {
  vec3 N = normalize(vNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(-vWorldPos);

  float ndv = max(dot(N, V), 0.0);
  float fresnel = pow(1.0 - ndv, 2.35);
  float rimSharp = pow(1.0 - ndv, 4.1);

  // Studio 3-point lighting + softbox environment reflections
  vec3 L1 = normalize(vec3(-0.62, 0.84, 0.72)); // Warm top-left studio key
  vec3 L2 = normalize(vec3(0.84, 0.42, -0.30)); // Lavender right rim light
  vec3 L3 = normalize(vec3(0.0, -0.88, 0.56));  // Warm bottom bounce light

  vec3 H1 = normalize(L1 + V);
  vec3 H2 = normalize(L2 + V);

  float diff1 = max(dot(N, L1), 0.0);
  float diff3 = max(dot(N, L3), 0.0);
  float hemi = 0.5 + 0.5 * N.y;

  // Procedural HDR glass reflection
  vec3 R = reflect(-V, N);
  float topSoftbox = smoothstep(0.32, 0.88, R.y) * 0.48;
  float sideGlow = smoothstep(0.25, 0.90, abs(R.x)) * 0.24;
  vec3 envCol = mix(vec3(1.0, 0.76, 0.78), vec3(0.80, 0.82, 1.0), smoothstep(-0.6, 0.6, R.x));

  // Classify material zone (0: Skin, 1: Shirt, 2: Pants/Shorts, 3: Hair, 4: Trim, 5: Eye/Lash accent)
  float mSkin = 1.0 - step(0.5, vMatId);
  float mShirt = step(0.5, vMatId) * (1.0 - step(1.5, vMatId));
  float mBottoms = step(1.5, vMatId) * (1.0 - step(2.5, vMatId));
  float mHair = step(2.5, vMatId) * (1.0 - step(3.5, vMatId));
  float mTrim = step(3.5, vMatId) * (1.0 - step(4.5, vMatId));
  float mFeature = step(4.5, vMatId);

  // Material roughness & sheen differences define clothing vs skin vs hair
  float shininess = mix(46.0, 22.0, mShirt * 0.85 + mBottoms * 0.65);
  shininess = mix(shininess, 68.0, mHair);
  float spec1 = pow(max(dot(N, H1), 0.0), shininess);
  float spec2 = pow(max(dot(N, H2), 0.0), shininess * 0.65);

  // Subtle knit/woven texture shimmer on garments
  float weave = sin(vLocalPos.x * 135.0) * sin(vLocalPos.y * 135.0) * 0.022;
  float garmentFrost = (mShirt * 0.14 + mBottoms * 0.10) + weave * (mShirt + mBottoms);

  // Base translucent glass tint per zone (clear skin, bright frosted tee, smoked-lavender bottoms, tinted hair)
  vec3 skinGlass = uIsHero > 0.5
    ? mix(vec3(0.99, 0.95, 0.95), vec3(0.34, 0.20, 0.28), 0.24 * (1.0 - diff1))
    : mix(vec3(0.98, 0.94, 0.95), vec3(0.68, 0.62, 0.82), 0.28 * (1.0 - diff1));
  vec3 shirtGlass = mix(vec3(0.99, 0.98, 1.0), vec3(0.82, 0.78, 0.90), 0.35 * (1.0 - diff1));
  vec3 bottomsGlass = mix(vec3(0.64, 0.56, 0.78), vec3(0.28, 0.21, 0.36), 0.42 * (1.0 - diff1));
  vec3 hairGlass = mix(vec3(0.38, 0.24, 0.36), vec3(0.18, 0.11, 0.20), 0.48 * (1.0 - diff1));
  vec3 trimGlass = vec3(0.99, 0.95, 0.99);
  vec3 featureGlass = vec3(0.26, 0.15, 0.24);

  vec3 baseGlass =
    skinGlass * mSkin +
    shirtGlass * mShirt +
    bottomsGlass * mBottoms +
    hairGlass * mHair +
    trimGlass * mTrim +
    featureGlass * mFeature;

  baseGlass *= (0.64 + 0.34 * diff1 + 0.14 * hemi + 0.14 * diff3);

  // Exact bottom-to-top dynamic Energy fill inside the character figure
  float waveAmp = smoothstep(0.0, 0.04, uFill) * smoothstep(1.0, 0.96, uFill) * 0.009;
  float wave = waveAmp * sin(vLocalPos.x * 13.0 + uTime * 2.2) * cos(vLocalPos.z * 11.0 - uTime * 1.6);
  float fillY = mix(uMinY, uMaxY, uFill) + wave;

  float fillFactor = 1.0 - smoothstep(-0.011, 0.011, vLocalPos.y - fillY);
  float meniscus = exp(-pow((vLocalPos.y - fillY) / 0.014, 2.0)) *
                   smoothstep(0.015, 0.06, uFill) *
                   smoothstep(0.995, 0.94, uFill);

  // Coral (#FF6B6B) -> Rose (#DC6D86) -> Soft Lavender (#9B9BCC) upward energy flow
  float hNorm = clamp((vLocalPos.y - uMinY) / max(uMaxY - uMinY, 0.001), 0.0, 1.0);
  vec3 coral = vec3(1.0, 0.42, 0.42);
  vec3 rose = vec3(0.87, 0.44, 0.54);
  vec3 lavender = vec3(0.608, 0.608, 0.80);

  vec3 energyGrad = mix(coral, rose, smoothstep(0.0, 0.5, hNorm));
  energyGrad = mix(energyGrad, lavender, smoothstep(0.45, 1.0, hNorm));

  // Gentle flowing vertical pulse through the filled body
  float flowShimmer = 0.07 * sin(vLocalPos.y * 28.0 - uTime * 2.6);
  float coreRadiance = 0.72 + 0.38 * pow(ndv, 1.2) + 0.22 * diff1 + flowShimmer;
  vec3 filledCol = energyGrad * coreRadiance;

  // Keep T-shirt, shorts/pants, hair & facial features clearly distinct inside the glowing energy fill
  filledCol = mix(filledCol, mix(filledCol, vec3(1.0, 0.96, 0.98), 0.36), mShirt);
  filledCol = mix(filledCol, mix(filledCol * 0.80, vec3(0.46, 0.42, 0.68), 0.30), mBottoms);
  filledCol = mix(filledCol, hairGlass * 1.25 + energyGrad * 0.22, mHair);
  filledCol = mix(filledCol, trimGlass, mTrim * 0.55);
  filledCol = mix(filledCol, featureGlass, mFeature * 0.75);

  // Subtle upward bounce light from the energy meniscus onto empty upper glass
  float bounceUp = clamp(1.0 - (vLocalPos.y - fillY) * 3.4, 0.0, 1.0) * uFill * 0.28;
  vec3 unfilledCol = baseGlass + energyGrad * bounceUp;

  vec3 surfaceCol = mix(unfilledCol, filledCol, fillFactor);

  // Add meniscus glow horizon line
  surfaceCol += vec3(1.0, 0.96, 0.98) * meniscus * 0.75;

  // Add realistic glass Fresnel rim, HDR studio reflections, and crisp specular highlights
  vec3 rimTint = mix(vec3(1.0, 0.96, 0.98), vec3(0.84, 0.85, 1.0), 0.45);
  float specMask = 1.0 - mShirt * 0.45 - mBottoms * 0.35;
  surfaceCol += envCol * (topSoftbox + sideGlow) * (0.35 + 0.65 * fresnel);
  surfaceCol += rimTint * fresnel * (0.62 - 0.16 * mShirt);
  surfaceCol += vec3(1.0, 0.98, 0.98) * spec1 * 0.90 * specMask;
  surfaceCol += vec3(0.80, 0.82, 1.0) * spec2 * 0.50 * specMask;
  surfaceCol += vec3(1.0) * rimSharp * 0.26;

  // Two-pass glass alpha sorting
  float emptyAlpha = clamp(
    0.42 + garmentFrost + 0.45 * fresnel + 0.38 * spec1 + mHair * 0.26 + mTrim * 0.22 + mFeature * 0.35,
    0.40,
    0.96
  );
  float filledAlpha = clamp(0.88 + 0.12 * fresnel + 0.12 * meniscus, 0.88, 0.99);
  float alpha = mix(emptyAlpha, filledAlpha, fillFactor);

  if (uPass < 0.5) {
    // Inner back wall softly tinted for genuine 3D glass depth without muddying front features
    alpha *= mix(0.32, 0.48, fillFactor);
    surfaceCol *= 0.85;
  }

  gl_FragColor = vec4(surfaceCol * alpha, alpha);
}
`;

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function linkProgram(
  gl: WebGLRenderingContext,
  vertSource: string,
  fragSource: string
): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertSource);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSource);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }
  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

export function EnergyMeditationGauge({
  score,
  statusLabel,
  eyebrow,
  gender: genderProp,
  sizeClassName = "size-52",
  showZapInEyebrow = false,
  badgeVariant = "primary",
  surfaceTheme = "default",
  ariaLabel,
}: EnergyMeditationGaugeProps) {
  const { state } = useAtomica();
  const gender: UserGender = genderProp ?? state.user.gender ?? "unspecified";

  const clampedScore = Math.max(0, Math.min(100, Math.round(score)));
  const isBlushHero = surfaceTheme === "blush-hero";
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const targetFillRef = useRef(clampedScore / 100);
  const tiltRef = useRef({ x: 0, y: 0, targetX: 0, targetY: 0 });
  const [webglReady, setWebglReady] = useState(true);
  const fallbackGradId = useId();
  const fallbackClipId = useId();

  const characterMesh: CharacterMeshData = useMemo(
    () => buildMeditationCharacterMesh(gender),
    [gender]
  );

  useEffect(() => {
    targetFillRef.current = clampedScore / 100;
  }, [clampedScore]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl =
      (canvas.getContext("webgl2", {
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      }) as WebGLRenderingContext | null) ??
      canvas.getContext("webgl", {
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });

    if (!gl) {
      setWebglReady(false);
      return;
    }

    const haloProg = linkProgram(gl, HALO_VERT_SOURCE, HALO_FRAG_SOURCE);
    const charProg = linkProgram(gl, CHARACTER_VERT_SOURCE, CHARACTER_FRAG_SOURCE);
    if (!haloProg || !charProg) {
      if (haloProg) gl.deleteProgram(haloProg);
      if (charProg) gl.deleteProgram(charProg);
      setWebglReady(false);
      return;
    }

    // Quad buffer for soft floating ambient shadow/glow
    const quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW
    );

    // Character geometry buffers
    const posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, characterMesh.positions, gl.STATIC_DRAW);

    const normBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
    gl.bufferData(gl.ARRAY_BUFFER, characterMesh.normals, gl.STATIC_DRAW);

    const matBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, matBuf);
    gl.bufferData(gl.ARRAY_BUFFER, characterMesh.matIds, gl.STATIC_DRAW);

    const idxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, characterMesh.indices, gl.STATIC_DRAW);

    // Attribute & Uniform locations
    const haloQuadLoc = gl.getAttribLocation(haloProg, "aQuad");
    const haloTimeLoc = gl.getUniformLocation(haloProg, "uTime");
    const haloFillLoc = gl.getUniformLocation(haloProg, "uFill");
    const haloReducedLoc = gl.getUniformLocation(haloProg, "uReducedMotion");

    const posLoc = gl.getAttribLocation(charProg, "aPosition");
    const normLoc = gl.getAttribLocation(charProg, "aNormal");
    const matLoc = gl.getAttribLocation(charProg, "aMatId");
    const timeLoc = gl.getUniformLocation(charProg, "uTime");
    const fillLoc = gl.getUniformLocation(charProg, "uFill");
    const minYLoc = gl.getUniformLocation(charProg, "uMinY");
    const maxYLoc = gl.getUniformLocation(charProg, "uMaxY");
    const passLoc = gl.getUniformLocation(charProg, "uPass");
    const isHeroLoc = gl.getUniformLocation(charProg, "uIsHero");
    const tiltLoc = gl.getUniformLocation(charProg, "uTilt");
    const reducedLoc = gl.getUniformLocation(charProg, "uReducedMotion");
    const aspectLoc = gl.getUniformLocation(charProg, "uAspect");

    const updateSize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.round(rect.width * dpr));
      const height = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    updateSize();
    const resizeObserver = new ResizeObserver(updateSize);
    resizeObserver.observe(canvas);

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reducedMotion = motionQuery.matches ? 1 : 0;
    const onMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches ? 1 : 0;
    };
    motionQuery.addEventListener("change", onMotionChange);

    let animId = 0;
    let currentFill = targetFillRef.current;
    let prevTime = performance.now();
    const startTime = prevTime;
    const indexCount = characterMesh.indices.length;

    const renderFrame = (now: number) => {
      const dt = Math.min(0.1, (now - prevTime) / 1000);
      prevTime = now;
      const elapsed = (now - startTime) / 1000;

      // Smoothly animate fill height whenever percentage updates
      currentFill += (targetFillRef.current - currentFill) * (1 - Math.exp(-dt * 5.2));

      const tilt = tiltRef.current;
      tilt.x += (tilt.targetX - tilt.x) * (1 - Math.exp(-dt * 6));
      tilt.y += (tilt.targetY - tilt.y) * (1 - Math.exp(-dt * 6));

      gl.clearColor(0, 0, 0, 0);
      gl.clearDepth(1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      // 1. Floating shadow / coral-lavender aura pass
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.useProgram(haloProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.enableVertexAttribArray(haloQuadLoc);
      gl.vertexAttribPointer(haloQuadLoc, 2, gl.FLOAT, false, 0, 0);
      gl.uniform1f(haloTimeLoc, elapsed);
      gl.uniform1f(haloFillLoc, currentFill);
      gl.uniform1f(haloReducedLoc, reducedMotion);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disableVertexAttribArray(haloQuadLoc);

      // 2. Bind 3D character mesh buffers
      gl.useProgram(charProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
      gl.enableVertexAttribArray(normLoc);
      gl.vertexAttribPointer(normLoc, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, matBuf);
      gl.enableVertexAttribArray(matLoc);
      gl.vertexAttribPointer(matLoc, 1, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);

      const aspect = canvas.width / Math.max(1, canvas.height);
      gl.uniform1f(timeLoc, elapsed);
      gl.uniform1f(fillLoc, currentFill);
      gl.uniform1f(minYLoc, characterMesh.minY);
      gl.uniform1f(maxYLoc, characterMesh.maxY);
      gl.uniform1f(isHeroLoc, isBlushHero ? 1.0 : 0.0);
      gl.uniform2f(tiltLoc, tilt.x, tilt.y);
      gl.uniform1f(reducedLoc, reducedMotion);
      gl.uniform1f(aspectLoc, aspect);

      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);

      // Pass A: Render inner/back glass walls softly without writing depth
      gl.depthMask(false);
      gl.cullFace(gl.FRONT);
      gl.uniform1f(passLoc, 0.0);
      gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);

      // Pass B: Render crisp outer glass figure, clothing & face with depth
      gl.depthMask(true);
      gl.cullFace(gl.BACK);
      gl.uniform1f(passLoc, 1.0);
      gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);

      gl.disableVertexAttribArray(posLoc);
      gl.disableVertexAttribArray(normLoc);
      gl.disableVertexAttribArray(matLoc);

      animId = window.requestAnimationFrame(renderFrame);
    };

    animId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      motionQuery.removeEventListener("change", onMotionChange);
      if (quadBuf) gl.deleteBuffer(quadBuf);
      if (posBuf) gl.deleteBuffer(posBuf);
      if (normBuf) gl.deleteBuffer(normBuf);
      if (matBuf) gl.deleteBuffer(matBuf);
      if (idxBuf) gl.deleteBuffer(idxBuf);
      gl.deleteProgram(haloProg);
      gl.deleteProgram(charProg);
    };
  }, [characterMesh, isBlushHero]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
    tiltRef.current.targetX = Math.max(-1, Math.min(1, nx));
    tiltRef.current.targetY = Math.max(-1, Math.min(1, ny));
  };

  const handlePointerLeave = () => {
    tiltRef.current.targetX = 0;
    tiltRef.current.targetY = 0;
  };

  return (
    <div className="flex flex-col items-center justify-center">
      <div
        role="img"
        aria-label={ariaLabel}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className={cn(
          "relative flex items-center justify-center select-none",
          sizeClassName
        )}
      >
        {webglReady ? (
          <canvas
            ref={canvasRef}
            className="size-full cursor-grab active:cursor-grabbing"
          />
        ) : (
          <svg
            viewBox="0 0 180 180"
            className="size-full drop-shadow-md"
            aria-hidden="true"
          >
            <defs>
              <linearGradient
                id={fallbackGradId}
                x1="0%"
                y1="100%"
                x2="0%"
                y2="0%"
              >
                <stop offset="0%" stopColor="#FF6B6B" />
                <stop offset="55%" stopColor="#C87983" />
                <stop offset="100%" stopColor="#9B9BCC" />
              </linearGradient>
              <clipPath id={fallbackClipId}>
                <path d="M90 16c10 0 17 8 17 18s-7 18-17 18-17-8-17-18 7-18 17-18zm0 41c14 0 23 9 27 25l14 34c4 9 11 16 14 23 3 7-3 15-12 15H47c-9 0-15-8-12-15 3-7 10-14 14-23l14-34c4-16 13-25 27-25z" />
              </clipPath>
            </defs>
            <path
              d="M90 16c10 0 17 8 17 18s-7 18-17 18-17-8-17-18 7-18 17-18zm0 41c14 0 23 9 27 25l14 34c4 9 11 16 14 23 3 7-3 15-12 15H47c-9 0-15-8-12-15 3-7 10-14 14-23l14-34c4-16 13-25 27-25z"
              fill={
                isBlushHero
                  ? "rgba(255,253,252,0.28)"
                  : "rgba(155,155,204,0.22)"
              }
              stroke="rgba(255,253,252,0.75)"
              strokeWidth="2"
            />
            <rect
              x="25"
              y={154 - (clampedScore / 100) * 138}
              width="130"
              height={(clampedScore / 100) * 138 + 4}
              fill={`url(#${fallbackGradId})`}
              clipPath={`url(#${fallbackClipId})`}
            />
          </svg>
        )}
      </div>

      {/* Energy readout prominently below the floating 3D character */}
      <div className="mt-1 flex flex-col items-center text-center">
        <div
          className={cn(
            "font-editorial text-2xl font-semibold tracking-tight tabular-nums sm:text-[1.7rem]",
            isBlushHero ? "text-[#FFFDFC]" : "text-foreground"
          )}
        >
          {clampedScore}% Energy
        </div>

        <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1.5">
          {eyebrow && (
            <span
              className={cn(
                "inline-flex items-center gap-1 text-[11px] font-medium tracking-wider uppercase",
                isBlushHero ? "text-[#FFFDFC]/85" : "text-muted-foreground"
              )}
            >
              {showZapInEyebrow && <Zap className="size-3 text-[#FFFDFC]" />}
              {eyebrow}
            </span>
          )}
          <span
            className={cn(
              "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
              isBlushHero
                ? "bg-[#FFFFFF] text-[#30202D] shadow-xs"
                : badgeVariant === "sage"
                  ? "bg-atomica-sage/15 text-atomica-sage"
                  : "bg-secondary text-secondary-foreground"
            )}
          >
            {statusLabel}
          </span>
        </div>
      </div>
    </div>
  );
}
