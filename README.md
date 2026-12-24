# Sunset Heat

An original WebGL driving game set in Costa Dorada. Open **index.html** directly in Chrome or Edge, or run `npm start` and open http://127.0.0.1:5173/. The standalone HTML includes the game, fonts, models, textures, WebAssembly and audio. Use the same browser and address to keep your local save.

The standalone game includes a Ferrari 458 Italia, four more drivable vehicle types, patrol cars, five playable characters and seven jobs. The larger model library takes a few seconds to unpack. A desktop browser with hardware acceleration and WebGL 2 is recommended.

## Quick start

Follow the gold marker north along Ocean Drive. The first pickup is on the road beside the pier. Press M for your job and city map. Click a street to set a destination and switch to free roam. Choose **Play jobs** to restart the current job.

| Control | Action |
| --- | --- |
| WASD or arrows | Drive, brake, reverse or move relative to the camera |
| Shift | Nitro or sprint |
| Space | Handbrake, jump, or vault when beside the boardwalk rail |
| F | Exit at low speed or enter the nearest car |
| E | Enter or leave an Ocean Drive location while stopped |
| Q | Use the service shown inside |
| C / B | Cycle camera / hold to look back |
| J | Switch character on foot outdoors |
| H | Hide or show the HUD |
| Drag | Look around horizontally and vertically |
| Y / T | Toggle storms / skip to another time of day |
| R | Reset vehicle to a nearby road |
| V | Toggle sound |
| M / Esc | Map and pause |

Press **C** three times from the start to sit behind the wheel. The 458 has a live central rear-view mirror. Press **C** once more to return to chase view. On foot the fourth camera is first person. **J** cycles through five character models and saves the selection. Use **Y** to see spray on wet pavement and **T** to see the street lights at night.

On the coastal road, look for **H** for home, **G** for repairs, **D** for the dealership, **S** for clothing and **P** for police fines. Complete jobs for cash. Car ownership, clothing, cash, and completed job progress are saved locally. Current position and mid-job checkpoints reset on reload.

## Development

Use Node.js with npm. Run `npm ci` to install the locked dependencies, then `npm run build` to rebuild index.html. The local server binds to loopback and only serves the standalone game. Press Ctrl+C in the server terminal to stop it.

The Chrome checks require an installed copy of Chrome. Run `npm test` for an input-driven first delivery, vehicle entry and exit, braking, GPS and viewport checks. Run `npm run test:scenarios` for a separate test build covering handling, weather, locations and job transitions. The scenario tests place the player at checkpoints to verify triggers. They do not drive all seven routes. Screenshots go to checks/.

The renderer uses Three.js with instanced scenery, batched glTF vehicles, a local environment probe, separate static and moving shadows, and a mirrored camera for rain reflections. Motion animates the interface. Three.js animation mixers and two-link arm positioning drive the characters. The game uses a custom bicycle model with grip limits and four damped suspension points, Rapier for character collisions, and a reusable Recast navigation tile for pedestrians. The city uses distance-based visibility and adaptive resolution. This is a browser simulation with simplified collision damage, fixed traffic lanes, and limited building interiors. Performance varies with hardware, especially in storms.

See [asset credits](assets/CREDITS.txt) and the license notices embedded in index.html.
