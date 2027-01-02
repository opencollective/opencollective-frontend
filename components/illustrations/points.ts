/** Moves each `x y` point of an outline. Useful when the same drawing exists in several formats. */
export const mapPoints = (points: string, move: (x: number, y: number) => [x: number, y: number]) =>
  points.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) =>
    move(Number(x), Number(y))
      .map(coordinate => Number(coordinate.toFixed(2)))
      .join(' '),
  );
