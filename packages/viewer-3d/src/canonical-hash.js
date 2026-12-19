// packages/viewer-3d/src/canonical-hash.js
// Huella canónica determinista SIN criptografía nativa: SHA-256 puro en JavaScript.
//
// - Los módulos puros del visor viajan al bundle del navegador, donde no existe el módulo
//   nativo de Node; por eso se implementa SHA-256 (FIPS 180-4) sobre los bytes UTF-8 del
//   JSON canónico (canonicalJson de scene-spec.js: claves ordenadas, números finitos).
// - Lógica pura y determinista: sin DOM, sin red, sin reloj, sin azar y sin dependencias.
// - salida: 64 caracteres hexadecimales en minúscula (mismo formato que la huella SHA-256
//   estándar; las pruebas la contrastan con la implementación nativa de Node).
// - La codificación UTF-8 es manual (sustitutos y puntos de código altos), de modo que el
//   resultado no depende de TextEncoder ni del entorno.

import { canonicalJson } from "./scene-spec.js";

const K = Object.freeze([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr(x, n) {
  return (x >>> n) | (x << (32 - n));
}

// Codifica una cadena JavaScript en bytes UTF-8 (sin TextEncoder).
// Sustitutos altos y bajos emparejados se combinan en un punto de código; los sustitutos
// sueltos se sustituyen por U+FFFD. Lanza TypeError si el argumento no es cadena.
export function utf8Bytes(texto) {
  if (typeof texto !== "string") throw new TypeError("utf8Bytes: se esperaba una cadena");
  const bytes = [];
  for (let i = 0; i < texto.length; i++) {
    let cp = texto.charCodeAt(i);
    if (cp >= 0xd800 && cp <= 0xdbff) {
      const siguiente = i + 1 < texto.length ? texto.charCodeAt(i + 1) : 0;
      if (siguiente >= 0xdc00 && siguiente <= 0xdfff) {
        cp = 0x10000 + ((cp - 0xd800) << 10) + (siguiente - 0xdc00);
        i += 1;
      } else {
        cp = 0xfffd;
      }
    } else if (cp >= 0xdc00 && cp <= 0xdfff) {
      cp = 0xfffd;
    }
    if (cp < 0x80) {
      bytes.push(cp);
    } else if (cp < 0x800) {
      bytes.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
    } else if (cp < 0x10000) {
      bytes.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    } else {
      bytes.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    }
  }
  return bytes;
}

// SHA-256 puro sobre una cadena (UTF-8) o sobre una lista de bytes (0..255).
// Devuelve la huella en hexadecimal minúscula de 64 caracteres.
export function sha256Hex(entrada) {
  let bytes;
  if (typeof entrada === "string") bytes = utf8Bytes(entrada);
  else if (Array.isArray(entrada)) bytes = entrada;
  else throw new TypeError("sha256Hex: se esperaba una cadena o una lista de bytes");
  const mensaje = [];
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if (!Number.isInteger(b) || b < 0 || b > 255) throw new TypeError("sha256Hex: byte fuera de rango en " + String(i));
    mensaje.push(b);
  }
  const longitudBytes = mensaje.length;
  mensaje.push(0x80);
  while (mensaje.length % 64 !== 56) mensaje.push(0);
  const bitsAltos = Math.floor(longitudBytes / 0x20000000) >>> 0;
  const bitsBajos = (longitudBytes << 3) >>> 0;
  mensaje.push((bitsAltos >>> 24) & 0xff, (bitsAltos >>> 16) & 0xff, (bitsAltos >>> 8) & 0xff, bitsAltos & 0xff);
  mensaje.push((bitsBajos >>> 24) & 0xff, (bitsBajos >>> 16) & 0xff, (bitsBajos >>> 8) & 0xff, bitsBajos & 0xff);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;
  const w = new Uint32Array(64);
  for (let offset = 0; offset < mensaje.length; offset += 64) {
    for (let i = 0; i < 16; i++) {
      const o = offset + i * 4;
      w[i] = ((mensaje[o] << 24) | (mensaje[o + 1] << 16) | (mensaje[o + 2] << 8) | mensaje[o + 3]) >>> 0;
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;
    for (let i = 0; i < 64; i++) {
      const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + s1 + ch + K[i] + w[i]) >>> 0;
      const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (s0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }
  const palabras = [h0, h1, h2, h3, h4, h5, h6, h7];
  let salida = "";
  for (const palabra of palabras) salida += palabra.toString(16).padStart(8, "0");
  return salida;
}

// Huella canónica de un valor serializable: SHA-256 del JSON canónico (canonicalJson).
// Determinista ante el orden de claves; lanza TypeError si el valor no es serializable
// (números no finitos, tipos no soportados o arrays dispersos, igual que canonicalJson).
export function hashCanonico(valor) {
  return sha256Hex(canonicalJson(valor));
}
