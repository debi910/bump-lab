// Vehicle values used by the ride model. Per-axle totals: N/m, N s/m, kg, m, kg m2.
// `a` and `b` are the distances from the centre of mass to the front and rear axles.
// Anything not in the cited source is listed under `assumed`.

export const VEHICLES = {
  car: {
    name: 'Car',
    sprungMass: 1200, pitchInertia: 2200, a: 1.2, b: 1.4, wheelRadius: 0.3,
    unsprungFront: 60, unsprungRear: 60, springFront: 25000, springRear: 25000,
    damperFront: 2500, damperRear: 2500, tyreFront: 200000, tyreRear: 200000, tyreDamper: 0,
    source: 'https://dinamika.unram.ac.id/index.php/DTM/article/download/1346/pdf',
    assumed: ['wheelRadius'],
  },
  motorcycle: {
    name: 'Motorcycle with rider',
    sprungMass: 180, pitchInertia: 45, a: 0.7, b: 0.75, wheelRadius: 0.28,
    unsprungFront: 18, unsprungRear: 20, springFront: 22000, springRear: 26000,
    damperFront: 1800, damperRear: 2000, tyreFront: 160000, tyreRear: 170000, tyreDamper: 100,
    rider: { mass: 75, spring: 18000, damper: 1200 },
    source: 'https://journals.sagepub.com/doi/10.1177/16878132261497942',
    assumed: ['wheelRadius'],
  },
  van: {
    name: 'Ambulance van',
    // The source lists spring, damper and tyre values without saying "both sides" (it does say so
    // for the masses), so they are read as per wheel and doubled here.
    sprungMass: 2600, pitchInertia: 4174, a: 1.625, b: 1.625, wheelRadius: 0.35,
    unsprungFront: 150, unsprungRear: 100, springFront: 396000, springRear: 260000,
    damperFront: 25000, damperRear: 25000, tyreFront: 500000, tyreRear: 500000, tyreDamper: 0,
    source: 'https://www.extrica.com/article/21994',
    assumed: ['a', 'b', 'wheelRadius', 'per-wheel reading of springs, dampers and tyres'],
  },
};
