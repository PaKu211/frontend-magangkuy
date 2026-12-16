// Temporary partner login for local demonstrations only.
import { randomBytes } from "node:crypto";
process.env.MITRA_KEY = randomBytes(18).toString("hex");
console.log("Kunci mitra lokal untuk sesi ini:", process.env.MITRA_KEY);
await import("./server.js");
