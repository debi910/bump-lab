# Bump Lab

**We test-drive the car, but never the bump.**

Shape a speed breaker, send an ambulance, a motorcycle and a car over it, and check it against India's road code. It runs in the browser, with no key, account or install.

**Play it: https://debi910.github.io/bump-lab/**

## For judges

1. Open the link. An ambulance crosses the average speed breaker measured on Bhubaneswar's main roads, 1.88 m long and 8 cm high.
2. Drag the bump longer. Try [4 m long and 10 cm high](https://debi910.github.io/bump-lab/#l=4.00&h=10.0&s=r), the road code's shape for 30 km/h. It is taller, yet the simulated jolt on the patient falls by more than half.
3. Press **Compare with the first bump** to see both side by side.
4. Press **Can I trust this?** for the evidence and the limits.

Run it yourself:

```
python3 -m http.server 8080   # then open http://localhost:8080
npm test                      # 22 checks, Node 22 or later, nothing to install
npm run eval                  # repeats the evaluation, about 20 seconds
```

## The problem

- A study of 12 speed breakers on Bhubaneswar's main roads found an [average length of 1.88 m](https://www.istiee.unict.it/sites/default/files/files/ET_2021_81_1.pdf). The shortest round hump in the [road code, IRC 99-2018](https://law.resource.org/pub/in/bis/irc/irc.gov.in.099.2018.pdf), is 3 m.
- India recorded [11,084 crashes and 3,409 deaths at speed breakers in 2015](https://swarajyamag.com/amp/story/insta/nine-lives-lost-daily-in-accidents-due-to-speed-breakers-parliament-told). We did not find a newer national count.
- A speed breaker has to do three things at once: be gentle at a sensible speed, slow everyone else, and meet the code. That trade-off is the game.

## How it works

| Step | What happens | Code |
|---|---|---|
| Shape | The dragged profile becomes a road surface. Each wheel rolls over it as a rigid circle, so short bumps are felt correctly. | `src/core/hump.js` |
| Ride | A half-vehicle model works out body bounce and pitch, both axles and a rider on a sprung seat. Wheels can leave the road. | `src/core/ride.js` |
| Speed | The predicted speed is where the jolt reaches what drivers of that vehicle accept. | `src/core/predict.js` |
| Code | Height, length and shape are checked against IRC 99, and the radius gives a design speed. | `src/core/code.js` |
| Scene | The same simulated movement drives every wheel and body in the 3D street, with no added animation. | `src/app/` |

The 3D scene is built with [PlayCanvas](https://playcanvas.com). Every model and texture is made in code.

## Does it match reality?

We wrote down the tests and pass marks before running the model (`eval/plan.json`, commit `b43042f`). Comfort limits were set on 8 of [24 measured humps](https://doi.org/10.1155/2018/3093594), then used to predict driver speeds on the other 16.

| Method | Average error on 48 held-out speeds |
|---|---|
| Rule using hump length only | 2.4 km/h |
| **Bump Lab** | **2.7 km/h** (95% range 1.8 to 3.7) |
| Always guess the average | 5.1 km/h |
| Rule using height only | 6.0 km/h |

A length-only rule is slightly better at speed alone. The ride model also shows the jolt itself and separates shapes that share a length. All results, including the test we did not pass, are in [`eval/results.json`](eval/results.json).

## What is real

| Part | Status |
|---|---|
| Hump measurements, driver speeds, road-code limits | Real |
| Egyptian drivers for Indian ones, microbus drivers for the ambulance's comfort limit | Stand-in |
| Movement, jolts, predicted speeds, petrol estimate | Simulated |
| Street, patient and shops | Illustrative |

Known limits:

- Jolts are shown relative to each vehicle's comfort limit. They are not real-world g values.
- Vehicle values come from published models. Wheel sizes and the van's wheelbase and centre of mass are our assumptions, marked in `src/core/vehicles.js`.
- The measured humps had smooth ends. The road-code shape is a round arc.
- The petrol estimate assumes traffic arrives at 40 km/h and [17% of fuel energy reaches the wheels](https://fueleconomy.gov/Feg/atv.shtml).

## Where it stops

Outside the measured range, 0.5 to 4.9 m long and 8 to 12 cm high, it says "Not sure". It does not predict crashes or approve construction. The road authority decides, and the code advises against speed breakers on bus routes.

## Credits

- Hump and speed data: S. A. Shwaly and others, 2018, CC BY.
- Vehicle values: [car](https://dinamika.unram.ac.id/index.php/DTM/article/download/1346/pdf), [motorcycle](https://journals.sagepub.com/doi/10.1177/16878132261497942), [ambulance](https://www.extrica.com/article/21994).
- [PlayCanvas engine](https://github.com/playcanvas/engine), MIT. Barlow typeface, SIL Open Font License.
- Research, code and text were written with Claude (Anthropic). Debi chose the idea and scope and directed the work.

MIT licence. All work was done during the hackathon; see [CHANGELOG.md](CHANGELOG.md).
