const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const randFloat = (min, max) => Math.random() * (max - min) + min;
const randChar = () => String.fromCharCode(rand(97, 122));
const randString = (minLen, maxLen) => {
  const len = rand(minLen, maxLen);
  return Array.from({ length: len }, randChar).join("");
};
const randBool = () => Math.random() < 0.5;

const num = (val, fallback) => (val === "" || val == null) ? fallback : Number(val);

const resolve = (ref, generated) => {
  if (!ref) return null;
  const v = generated[ref];
  return v !== undefined ? v : null;
};

const generateValue = (param, generated) => {
  const { type, min, max, elemMin, elemMax, minLen, maxLen, sizeRef, rowsRef, colsRef, colMin, colMax, sorted, unique } = param;

  const lo = num(min, 0);
  const hi = num(max, 100);
  const eLo = num(elemMin, 0);
  const eHi = num(elemMax, 100);
  const sLo = num(minLen, 1);
  const sHi = num(maxLen, 10);

  const isMatrix = type.endsWith("[][]");
  const isArr = type.endsWith("[]") && !isMatrix;
  const base = type.replace(/\[\]/g, "");

  const genScalar = () => {
    switch (base) {
      case "int": case "long": return rand(eLo, eHi);
      case "float": case "double": return Math.round(randFloat(eLo, eHi) * 100) / 100;
      case "boolean": return randBool();
      case "char": return randChar();
      case "string": return randString(sLo, sHi);
      default: return rand(eLo, eHi);
    }
  };

  if (!isArr && !isMatrix) {
    switch (base) {
      case "int": case "long": return rand(lo, hi);
      case "float": case "double": return Math.round(randFloat(lo, hi) * 100) / 100;
      case "boolean": return randBool();
      case "char": return randChar();
      case "string": return randString(sLo, sHi);
      default: return rand(lo, hi);
    }
  }

  if (isArr) {
    const resolved = resolve(sizeRef, generated);
    const size = resolved != null ? resolved : rand(Math.max(lo, 1), Math.max(hi, 1));

    let arr;
    if (unique && ["int", "long"].includes(base)) {
      const set = new Set();
      const range = eHi - eLo + 1;
      const cap = Math.min(size, range);
      while (set.size < cap) set.add(rand(eLo, eHi));
      arr = [...set];
    } else {
      arr = Array.from({ length: size }, genScalar);
    }

    if (sorted && ["int", "long", "float", "double"].includes(base)) {
      arr.sort((a, b) => a - b);
    } else if (sorted && base === "string") {
      arr.sort();
    }

    return arr;
  }

  if (isMatrix) {
    const resolvedRows = resolve(rowsRef, generated);
    const resolvedCols = resolve(colsRef, generated);
    const rows = resolvedRows != null ? resolvedRows : rand(Math.max(lo, 1), Math.max(hi, 3));
    const cLo = num(colMin, lo);
    const cHi = num(colMax, hi);
    const cols = resolvedCols != null ? resolvedCols : rand(Math.max(cLo, 1), Math.max(cHi, 3));
    return Array.from({ length: rows }, () => Array.from({ length: cols }, genScalar));
  }
};

export const generateInput = (schema) => {
  const generated = {};
  const ordered = [];
  for (const param of schema) {
    const val = generateValue(param, generated);
    generated[param.name] = val;
    ordered.push({ name: param.name, value: val, type: param.type, sizeRef: param.sizeRef, rowsRef: param.rowsRef, colsRef: param.colsRef });
  }
  return { generated, ordered };
};

export const serializeStdin = (ordered) => {
  const lines = [];
  for (const { value, type, sizeRef, rowsRef, colsRef } of ordered) {
    const is2D = Array.isArray(value) && value.length > 0 && Array.isArray(value[0]);
    if (is2D) {
      if (!rowsRef && !colsRef) lines.push(`${value.length} ${value[0].length}`);
      else if (!rowsRef) lines.push(String(value.length));
      else if (!colsRef) lines.push(String(value[0].length));
      for (const row of value) lines.push(row.map(serializeVal).join(" "));
    } else if (Array.isArray(value)) {
      if (!sizeRef) lines.push(String(value.length));
      lines.push(value.map(serializeVal).join(" "));
    } else {
      lines.push(serializeVal(value));
    }
  }
  return lines.join("\n");
};

const serializeVal = (v) => {
  if (typeof v === "boolean") return v ? "1" : "0";
  return String(v);
};

