// Works out jolts and speeds off the main thread. Only the newest request matters.
import { predictSpeed, joltAt } from '../core/predict.js';

let latest = 0;
onmessage = ({ data: { id, hump, patrolKmh } }) => {
  latest = id;
  // Give a newer request the chance to arrive before starting the slow part.
  setTimeout(() => {
    if (id !== latest) return;
    postMessage({ id, jolt: joltAt('van', hump, patrolKmh), speeds: { motorcycle: predictSpeed('motorcycle', hump).kmh, car: predictSpeed('car', hump).kmh } });
  }, 0);
};
