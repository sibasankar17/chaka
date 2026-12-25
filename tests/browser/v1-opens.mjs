// Version 1 opens at 360 px: shows that the container, the browser and the run folders work.
import { PORT, Z, at, end, ok, phone, pic } from "./kit.mjs";
const p = await phone(at(PORT.v1) + "/"); await Z(1500);
ok("the entrance is shown", await p.locator("#gate").isVisible()); await pic(p, "gate"); await end();
