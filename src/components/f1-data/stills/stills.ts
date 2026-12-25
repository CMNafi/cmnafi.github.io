/**
 * Still pictures of the 3D car, for the simple view. `middle` is where the car is, `share` is how much
 * of the picture's width it takes up, and `pins` is where each part sits on it (all from 0 to 1). They
 * were taken from the 3D scene itself, so if the car or its camera changes, take them again: see the README.
 */
import type { Still, StillName } from '../ui/flat.ts';
import car from './car.webp?url';
import corner from './corner.webp?url';
import inside from './inside.webp?url';
import straight from './straight.webp?url';

const spots: Still['pins'] = { tyres: [0.4614, 0.4936], brakes: [0.6312, 0.4658], power: [0.5589, 0.4156], air: [0.5153, 0.5221], position: [0.525, 0.3945], driver: [0.4899, 0.4359] };
const flaps: Still['pins'] = { wings: [0.5984, 0.3964], flap: [0.417, 0.545], battery: [0.5157, 0.5038] };
const size: Still['size'] = [2000, 1250];

export const stills: Record<StillName, Still> = {
  car: { src: car, size, middle: 0.477, share: 0.335, pins: spots },
  inside: { src: inside, size, middle: 0.477, share: 0.335, pins: spots },
  corner: { src: corner, size, middle: 0.467, share: 0.36, pins: flaps },
  straight: { src: straight, size, middle: 0.467, share: 0.36, pins: flaps }
};
