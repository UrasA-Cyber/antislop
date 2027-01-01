export type RGB = [number, number, number];
export function parseColor(input: string): RGB | undefined {
  const s = input.trim().toLowerCase();
  if (s === "black") return [0, 0, 0];
  if (s === "white") return [255, 255, 255];
  const hex = /^#([a-f0-9]{3}|[a-f0-9]{6})$/.exec(s)?.[1];
  if (hex) {
    const h = hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex;
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
  }
  const rgb =
    /^rgba?\(\s*(\d+(?:\.\d+)?)\s*[, ]\s*(\d+(?:\.\d+)?)\s*[, ]\s*(\d+(?:\.\d+)?)(?:\s*[,/]\s*(1(?:\.0+)?))?\s*\)$/.exec(
      s,
    );
  if (rgb) {
    const channels = rgb.slice(1, 4).map(Number) as RGB;
    if (channels.every((c) => c <= 255)) return channels;
  }
}
export function colorKey(rgb: RGB) {
  return rgb.map(Math.round).join(",");
}
export function vivid(rgb: RGB, saturation: number) {
  const max = Math.max(...rgb) / 255,
    min = Math.min(...rgb) / 255,
    l = (max + min) / 2;
  return (
    max > 0.8 &&
    l >= 0.35 &&
    l <= 0.75 &&
    (max - min) / (1 - Math.abs(2 * l - 1)) >= saturation
  );
}
export function contrast(a: RGB, b: RGB) {
  const lum = (rgb: RGB) =>
    rgb
      .map((c) => c / 255)
      .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
      .reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i]!, 0);
  const x = lum(a),
    y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
export function literalColors(value: string): RGB[] {
  return (
    value.match(/#[\da-f]{3,8}\b|rgba?\([^)]*\)|\b(?:white|black)\b/gi) ?? []
  )
    .map(parseColor)
    .filter((x): x is RGB => !!x);
}
