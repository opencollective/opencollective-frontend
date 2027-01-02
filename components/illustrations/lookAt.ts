/** In % of the picture */
type Pupil = {
  /** Its center */
  x: number;
  y: number;
  /** How far it can go without leaving the eye */
  left: number;
  right: number;
  vertical: number;
};

/** Moves a pupil towards a point of the picture. The further the point, the closer it gets to the edge of the eye. */
export const lookAt = (point: { x: number; y: number }, { x, y, left, right, vertical }: Pupil) => {
  const [toRight, toBottom] = [point.x - x, point.y - y];
  const distance = Math.hypot(toRight, toBottom, 20);
  const horizontal = toRight > 0 ? right : left;
  return `translate(${(toRight / distance) * horizontal}%, ${(toBottom / distance) * vertical}%)`;
};
