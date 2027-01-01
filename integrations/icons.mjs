// The site icon: the handwritten letter from the menu on the site's pen color.
// The points are the letter's own, so it can be widened without changing the line.
const points = [[-14, -20], [10, -40], [50, -150], [40, -205], [34, -235], [14, -215], [12, -145], [10, -60], [10, 0], [34, 0], [48, 0], [58, -10], [68, -24]];

const icon = ({ mark, on }, { radius, height, line, wide }) => {
  const scale = height / 226;
  const [start, ...curve] = points.map(([x, y]) => `${(32 + (x - 27) * scale * wide).toFixed(1)} ${(32 + (y + 110) * scale).toFixed(1)}`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="${radius}" fill="${mark}"/><path d="M${start}C${curve.join(' ')}" fill="none" stroke="${on}" stroke-width="${line}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
};

/** `colors` is the color file, read. */
export const siteIcons = (colors) => ({
  normal: icon(colors, { radius: 14, height: 46, line: 6.5, wide: 1.6 }),
  tiny: icon(colors, { radius: 12, height: 48, line: 7.5, wide: 2 }), // 16 pixels need a wider loop and a heavier line
  phone: icon(colors, { radius: 0, height: 40, line: 5.6, wide: 1.6 }), // the phone rounds the corners itself
});

/** Puts PNG images of several sizes into one .ico file. */
export function iconFile(images) {
  const head = Buffer.alloc(6 + 16 * images.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach(([size, data], i) => {
    const at = 6 + 16 * i;
    head.writeUInt8(size, at);
    head.writeUInt8(size, at + 1);
    head.writeUInt16LE(1, at + 4);
    head.writeUInt16LE(32, at + 6);
    head.writeUInt32LE(data.length, at + 8);
    head.writeUInt32LE(offset, at + 12);
    offset += data.length;
  });
  return Buffer.concat([head, ...images.map(([, data]) => data)]);
}
