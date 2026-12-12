// Minimal self-contained QR Code Generator (Byte Mode, ISO/IEC 18004)
// Generates exact QR code module matrix without external dependencies

export type ErrorCorrectionLevel = 'L' | 'M' | 'Q' | 'H';

// Galois field tables
const EXP_TABLE = new Uint8Array(512);
const LOG_TABLE = new Uint8Array(256);

(function initGaloisField() {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP_TABLE[i] = x;
    EXP_TABLE[i + 255] = x;
    LOG_TABLE[x] = i;
    x <<= 1;
    if (x & 256) x ^= 0x11d;
  }
})();

function glog(n: number): number {
  if (n < 1) throw new Error("glog(" + n + ")");
  return LOG_TABLE[n];
}

function gexp(n: number): number {
  while (n < 0) n += 255;
  while (n >= 255) n -= 255;
  return EXP_TABLE[n];
}

// Polynomial operations
function polyMultiply(p1: number[], p2: number[]): number[] {
  const result = new Array(p1.length + p2.length - 1).fill(0);
  for (let i = 0; i < p1.length; i++) {
    for (let j = 0; j < p2.length; j++) {
      result[i + j] ^= gexp(glog(p1[i]) + glog(p2[j]));
    }
  }
  return result;
}

function getGeneratorPolynomial(degree: number): number[] {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    poly = polyMultiply(poly, [1, gexp(i)]);
  }
  return poly;
}

function calculateErrorCorrection(data: number[], ecCount: number): number[] {
  const genPoly = getGeneratorPolynomial(ecCount);
  const extendedData = data.concat(new Array(ecCount).fill(0));
  const result = extendedData.slice();

  for (let i = 0; i < data.length; i++) {
    const coef = result[i];
    if (coef !== 0) {
      const logCoef = glog(coef);
      for (let j = 0; j < genPoly.length; j++) {
        result[i + j] ^= gexp(logCoef + glog(genPoly[j]));
      }
    }
  }
  return result.slice(data.length);
}

// QR Code Specifications for Versions 1-6 (suitable for short to medium tokens/URLs up to 134 bytes)
interface VersionSpec {
  version: number;
  totalBytes: number;
  ecBytes: number; // For level M
  blocks: { count: number; dataBytesPerBlock: number }[];
  alignmentPatterns: number[];
}

const VERSION_SPECS: Record<number, VersionSpec> = {
  1: { version: 1, totalBytes: 26, ecBytes: 10, blocks: [{ count: 1, dataBytesPerBlock: 16 }], alignmentPatterns: [] },
  2: { version: 2, totalBytes: 44, ecBytes: 16, blocks: [{ count: 1, dataBytesPerBlock: 28 }], alignmentPatterns: [6, 18] },
  3: { version: 3, totalBytes: 70, ecBytes: 26, blocks: [{ count: 1, dataBytesPerBlock: 44 }], alignmentPatterns: [6, 22] },
  4: { version: 4, totalBytes: 100, ecBytes: 36, blocks: [{ count: 2, dataBytesPerBlock: 32 }], alignmentPatterns: [6, 26] },
  5: { version: 5, totalBytes: 134, ecBytes: 48, blocks: [{ count: 2, dataBytesPerBlock: 43 }], alignmentPatterns: [6, 30] },
  6: { version: 6, totalBytes: 172, ecBytes: 64, blocks: [{ count: 4, dataBytesPerBlock: 27 }], alignmentPatterns: [6, 34] },
};

function selectVersion(dataLength: number): VersionSpec {
  for (let v = 1; v <= 6; v++) {
    const spec = VERSION_SPECS[v];
    const totalDataCapacity = spec.totalBytes - spec.ecBytes;
    // 4 bits mode indicator + 8 bits character count indicator + data + 4 bits terminator
    const overheadBytes = Math.ceil((4 + 8 + (dataLength * 8) + 4) / 8);
    if (overheadBytes <= totalDataCapacity) {
      return spec;
    }
  }
  return VERSION_SPECS[6];
}

export function generateQRMatrix(text: string): boolean[][] {
  const encoder = new TextEncoder();
  const rawBytes = Array.from(encoder.encode(text));
  const spec = selectVersion(rawBytes.length);
  const totalDataBytes = spec.totalBytes - spec.ecBytes;

  // 1. Bitstream creation (Byte Mode: 0100)
  const bitstream: number[] = [];
  function pushBits(val: number, bits: number) {
    for (let i = bits - 1; i >= 0; i--) {
      bitstream.push((val >> i) & 1);
    }
  }

  // Mode indicator: Byte mode = 0100
  pushBits(0b0100, 4);
  // Character count indicator (8 bits for version 1-9)
  pushBits(rawBytes.length, 8);
  // Data bytes
  for (const b of rawBytes) {
    pushBits(b, 8);
  }
  // Terminator: up to 4 zero bits
  const capacityBits = totalDataBytes * 8;
  const terminatorBits = Math.min(4, capacityBits - bitstream.length);
  pushBits(0, terminatorBits);
  // Pad to byte boundary
  while (bitstream.length % 8 !== 0) {
    bitstream.push(0);
  }
  // Pad bytes: 0xEC, 0x11
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (bitstream.length < capacityBits) {
    pushBits(padBytes[padIdx % 2], 8);
    padIdx++;
  }

  // Convert bitstream to data bytes
  const dataBytes: number[] = [];
  for (let i = 0; i < bitstream.length; i += 8) {
    let byte = 0;
    for (let b = 0; b < 8; b++) {
      byte = (byte << 1) | bitstream[i + b];
    }
    dataBytes.push(byte);
  }

  // 2. Error correction coding
  const ecPerBlock = Math.floor(spec.ecBytes / spec.blocks.reduce((acc, b) => acc + b.count, 0));
  const dataBlocks: number[][] = [];
  const ecBlocks: number[][] = [];
  let byteOffset = 0;

  for (const blockInfo of spec.blocks) {
    for (let c = 0; c < blockInfo.count; c++) {
      const blockData = dataBytes.slice(byteOffset, byteOffset + blockInfo.dataBytesPerBlock);
      byteOffset += blockInfo.dataBytesPerBlock;
      dataBlocks.push(blockData);
      ecBlocks.push(calculateErrorCorrection(blockData, ecPerBlock));
    }
  }

  // Interleave data and EC bytes
  const finalSequence: number[] = [];
  const maxDataBlockLen = Math.max(...dataBlocks.map(b => b.length));
  for (let i = 0; i < maxDataBlockLen; i++) {
    for (const b of dataBlocks) {
      if (i < b.length) finalSequence.push(b[i]);
    }
  }
  for (let i = 0; i < ecPerBlock; i++) {
    for (const b of ecBlocks) {
      if (i < b.length) finalSequence.push(b[i]);
    }
  }

  // 3. Matrix construction
  const size = 17 + 4 * spec.version;
  const matrix: (boolean | null)[][] = Array.from({ length: size }, () => Array(size).fill(null));
  const isFunctionModule: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  function setModule(r: number, c: number, val: boolean, isFunction: boolean = false) {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      matrix[r][c] = val;
      if (isFunction) isFunctionModule[r][c] = true;
    }
  }

  // Finder patterns (top-left, top-right, bottom-left)
  function drawFinderPattern(row: number, col: number) {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const nr = row + r;
        const nc = col + c;
        if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
        if (r >= 0 && r <= 6 && c >= 0 && c <= 6) {
          const isBlack = (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
          setModule(nr, nc, isBlack, true);
        } else {
          setModule(nr, nc, false, true); // Separator
        }
      }
    }
  }
  drawFinderPattern(0, 0);
  drawFinderPattern(0, size - 7);
  drawFinderPattern(size - 7, 0);

  // Alignment patterns
  if (spec.alignmentPatterns.length > 0) {
    const coords = spec.alignmentPatterns;
    for (const r of coords) {
      for (const c of coords) {
        // Skip finder positions
        if ((r < 9 && c < 9) || (r < 9 && c > size - 10) || (r > size - 10 && c < 9)) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const isBlack = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
            setModule(r + dr, c + dc, isBlack, true);
          }
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    const val = i % 2 === 0;
    if (matrix[6][i] === null) setModule(6, i, val, true);
    if (matrix[i][6] === null) setModule(i, 6, val, true);
  }

  // Dark module
  setModule(4 * spec.version + 9, 8, true, true);

  // Reserve format information areas
  for (let i = 0; i < 9; i++) {
    if (!isFunctionModule[8][i]) isFunctionModule[8][i] = true;
    if (!isFunctionModule[i][8]) isFunctionModule[i][8] = true;
  }
  for (let i = size - 8; i < size; i++) {
    if (!isFunctionModule[8][i]) isFunctionModule[8][i] = true;
    if (!isFunctionModule[i][8]) isFunctionModule[i][8] = true;
  }

  // Place data bits in zig-zag
  const finalBits: number[] = [];
  for (const byte of finalSequence) {
    for (let b = 7; b >= 0; b--) {
      finalBits.push((byte >> b) & 1);
    }
  }
  // Remainder bits if needed
  while (finalBits.length < size * size) {
    finalBits.push(0);
  }

  let bitIdx = 0;
  let upwards = true;
  for (let right = size - 1; right > 0; right -= 2) {
    if (right === 6) right--; // Skip vertical timing column
    const rows = upwards ? Array.from({ length: size }, (_, i) => size - 1 - i) : Array.from({ length: size }, (_, i) => i);
    for (const r of rows) {
      for (const c of [right, right - 1]) {
        if (!isFunctionModule[r][c]) {
          const bit = bitIdx < finalBits.length ? finalBits[bitIdx++] === 1 : false;
          // Apply standard Mask 0: (row + col) % 2 === 0
          const mask = (r + c) % 2 === 0;
          matrix[r][c] = mask ? !bit : bit;
        }
      }
    }
    upwards = !upwards;
  }

  // Format Information (Mask 0, Error Correction M = 00)
  // Format string for (M, Mask 0) with BCH error correction is 101010000010010
  const formatString = "101010000010010";
  for (let i = 0; i < 6; i++) setModule(8, i, formatString[i] === "1", true);
  setModule(8, 7, formatString[6] === "1", true);
  setModule(8, 8, formatString[7] === "1", true);
  setModule(7, 8, formatString[8] === "1", true);
  for (let i = 9; i < 15; i++) setModule(14 - i, 8, formatString[i] === "1", true);

  // Second copy of format info
  for (let i = 0; i < 7; i++) setModule(size - 1 - i, 8, formatString[i] === "1", true);
  for (let i = 7; i < 15; i++) setModule(8, size - 15 + i, formatString[i] === "1", true);

  return matrix.map(row => row.map(cell => cell === true));
}

export function generateQRSvg(text: string, sizePx: number = 240, margin: number = 2): string {
  const matrix = generateQRMatrix(text);
  const moduleCount = matrix.length;
  const viewBoxSize = moduleCount + margin * 2;

  let pathData = "";
  for (let r = 0; r < moduleCount; r++) {
    for (let c = 0; c < moduleCount; c++) {
      if (matrix[r][c]) {
        pathData += `M${c + margin},${r + margin}h1v1h-1z `;
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewBoxSize} ${viewBoxSize}" width="${sizePx}" height="${sizePx}" shape-rendering="crispEdges">
    <rect width="${viewBoxSize}" height="${viewBoxSize}" fill="#ffffff" rx="1" />
    <path d="${pathData.trim()}" fill="#0f172a" />
  </svg>`;
}
