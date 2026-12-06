// Makes the value for ADMIN_PASSWORD_HASH.   npm run admin:hash -- "your password"
import { randomBytes, scryptSync } from "node:crypto";
const pw = process.argv[2];
if (!pw || pw.length < 8) {
  console.error('usage: npm run admin:hash -- "a password of 8+ characters"');
  process.exit(1);
}
const salt = randomBytes(16);
console.log(`scrypt:${salt.toString("base64url")}:${scryptSync(pw.normalize("NFKC"), salt, 32).toString("base64url")}`);
