interface Line {
  name: string;
  colour: string;
  dashed?: boolean;
  values: number[];
}

/** A plain SVG line chart, with x running 1, 2, 3... and y starting at 0. */
export function lineChart({ title, subtitle, xLabel, lines }: { title: string; subtitle: string; xLabel: string; lines: Line[] }): string {
  const [width, height, left, right, top, bottom] = [820, 420, 48, 600, 84, 360];
  const points = lines[0]!.values.length;
  const yMax = Math.ceil(Math.max(...lines.flatMap((line) => line.values)) / 5) * 5;
  const x = (i: number) => Math.round(left + (i / (points - 1)) * (right - left));
  const y = (value: number) => Math.round((bottom - (value / yMax) * (bottom - top)) * 10) / 10;
  const text = (at: [number, number], content: string | number, style = "") => `<text x="${at[0]}" y="${at[1]}" ${style}>${content}</text>`;

  const grid = Array.from({ length: yMax / 5 + 1 }, (_, i) => i * 5).map(
    (tick) =>
      `<path d="M${left} ${y(tick)}H${right}" stroke="${tick ? "#e1e0d9" : "#c3c2b7"}"/>` +
      text([left - 10, y(tick) + 4], tick, 'fill="#6b6a65" text-anchor="end"'),
  );
  const series = lines.map(({ name, colour, dashed, values }) => {
    const path = values.map((value, i) => `${i ? "L" : "M"}${x(i)} ${y(value)}`).join("");
    const last = values[points - 1]!;
    const dots = dashed ? "" : values.map((value, i) => `<circle cx="${x(i)}" cy="${y(value)}" r="4" fill="${colour}" stroke="#ffffff" stroke-width="2"/>`).join("");
    return (
      `<path d="${path}" fill="none" stroke="${colour}" stroke-width="2"${dashed ? ' stroke-dasharray="6 5"' : ""}/>${dots}` +
      text([right + 14, y(last) + 4], `${name}: ${last.toFixed(1)}`, 'fill="#0b0b0b"')
    );
  });
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" font-family="system-ui, sans-serif" font-size="13">`,
    `<rect width="100%" height="100%" fill="#ffffff"/>`,
    text([left - 28, 32], title, 'font-size="18" font-weight="600" fill="#0b0b0b"'),
    text([left - 28, 54], subtitle, 'fill="#52514e"'),
    ...grid,
    ...Array.from({ length: points }, (_, i) => text([x(i), bottom + 20], i + 1, 'fill="#6b6a65" text-anchor="middle"')),
    text([(left + right) / 2, bottom + 44], xLabel, 'fill="#52514e" text-anchor="middle"'),
    ...series,
    "</svg>\n",
  ].join("\n");
}
