// Checks that the public key in the app (PLUS_KEY in src/lib/site.ts) belongs to the signing secret in
// PLUS_SIGNING_SECRET. If they differ, the unlock service would hand buyers codes the app refuses.
import { publicKeyFor } from "../src/lib/plusToken.ts";
import { PLUS_KEY } from "../src/lib/site.ts";

const secret = process.env.PLUS_SIGNING_SECRET ?? "";
if (secret.length < 32) {
  console.error("PLUS_SIGNING_SECRET is missing or too short (use 32+ characters).");
  process.exit(1);
}
const key = publicKeyFor(secret);
if (key !== PLUS_KEY) {
  console.error(`The app wouldn't accept codes signed with this PLUS_SIGNING_SECRET. Its public key is ${key}, and PLUS_KEY in src/lib/site.ts is ${PLUS_KEY}.`);
  process.exit(1);
}
console.log("The app accepts codes signed with this secret.");
