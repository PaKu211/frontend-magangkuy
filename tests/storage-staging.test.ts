import { expect, it } from "vitest";
import { checksum } from "../apps/api/src/document-store";
import { supabase } from "../apps/api/src/private-storage";
import { samplePdf } from "../apps/web/src/sample-pdf";

// Separate operator-only smoke test. No user input, live identity, or persistent database.
it.runIf(process.env.MK_STORAGE_PROBE === "synthetic-only")(
  "F12 round-trips one generated PDF on the dedicated staging project",
  async () => {
    const files = supabase({
      SUPABASE_URL: "https://anztzioepxyiqjyvogik.supabase.co",
      SUPABASE_BUCKET: "magangkuy-private",
      SUPABASE_STORAGE_SECRET: process.env.SUPABASE_STORAGE_SECRET ?? "",
    });
    if (!files || process.env.NODE_TLS_REJECT_UNAUTHORIZED === "0")
      throw Error("Secure staging configuration required");
    const key = `private/${crypto.randomUUID()}`;
    const pdf = samplePdf("cv", 1);
    if (!(await files.create(key, pdf))) throw Error("Object already exists");
    try {
      expect(await files.create(key, samplePdf("cv", 2))).toBe(false);
      const copy = await files.read(key, pdf.length);
      if (!copy) throw Error("Object missing");
      expect(await checksum(copy.data)).toBe(await checksum(pdf));
    } finally {
      await files.delete(key);
    }
    expect(await files.read(key, pdf.length)).toBeNull();
  },
  100000,
);
