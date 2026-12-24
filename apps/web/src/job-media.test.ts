import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Job } from "@mk/contracts/catalog";
import {
  companyInitials,
  dynamicFacetOptions,
  fieldTheme,
  MAX_COVER_FILE_BYTES,
  safeCoverSrc,
  validateCoverFile,
  validateCoverInput,
} from "./job-media";

const makeJob = (overrides: Partial<Job>): Job => ({
  id: "1",
  title: "Frontend Intern",
  company: "PT Contoh Nusantara",
  city: "Jakarta",
  mode: "Remote",
  durationWeeks: 12,
  pay: 2500000,
  verified: true,
  field: "Teknologi",
  deadline: "2027-01-15",
  published: "2026-12-01",
  skills: ["React"],
  task: "Membangun antarmuka.",
  requirement: "Mahasiswa aktif.",
  benefits: "Sertifikat.",
  logo: 0,
  ...overrides,
});

describe("dynamicFacetOptions", () => {
  it("extracts deduplicated sorted values from jobs including new fields", () => {
    const jobs = [
      makeJob({ id: "1", field: "Teknologi" }),
      makeJob({ id: "2", field: "Keuangan" }),
      makeJob({ id: "3", field: "Operasional" }),
      makeJob({ id: "4", field: "Teknologi" }),
      makeJob({ id: "5", field: "Keberlanjutan" }),
    ];
    assert.deepEqual(dynamicFacetOptions(jobs, "field"), [
      "Keberlanjutan",
      "Keuangan",
      "Operasional",
      "Teknologi",
    ]);
  });

  it("prefers non-empty remote facet map when available", () => {
    const jobs = [makeJob({ id: "1", field: "Teknologi" })];
    const remote = { field: ["Riset", "Data", "Riset", "  Hukum  "] };
    assert.deepEqual(dynamicFacetOptions(jobs, "field", remote), ["Data", "Hukum", "Riset"]);
  });

  it("falls back to jobs when remote facet entry is empty", () => {
    const jobs = [makeJob({ id: "1", mode: "Onsite" }), makeJob({ id: "2", mode: "Hybrid" })];
    assert.deepEqual(dynamicFacetOptions(jobs, "mode", { mode: [] }), ["Hybrid", "Onsite"]);
  });
});

describe("safeCoverSrc and validation", () => {
  it("accepts clean https image URLs and safe raster data URLs", () => {
    assert.equal(
      safeCoverSrc("https://cdn.example.id/kampus/foto.jpg"),
      "https://cdn.example.id/kampus/foto.jpg",
    );
    const pngData = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB";
    assert.equal(safeCoverSrc(pngData), pngData);
    assert.equal(validateCoverInput(""), null);
    assert.equal(validateCoverInput("https://cdn.example.id/logo.webp"), null);
  });

  it("rejects insecure schemes, credentials, whitespace, and SVG data URLs", () => {
    assert.equal(safeCoverSrc("http://example.com/a.jpg"), null);
    assert.equal(safeCoverSrc("javascript:alert(1)"), null);
    assert.equal(safeCoverSrc("https://user:pass@example.com/a.jpg"), null);
    assert.equal(safeCoverSrc("https://example.com/a b.jpg"), null);
    assert.equal(safeCoverSrc("data:image/svg+xml;base64,PHN2Zz4="), null);
    assert.ok(validateCoverInput("http://example.com/a.jpg"));
    assert.ok(validateCoverInput("data:image/svg+xml;base64,PHN2Zz4="));
  });

  it("validates uploaded file MIME type and size limit", () => {
    assert.equal(validateCoverFile({ type: "image/jpeg", size: 120_000 }), null);
    assert.equal(validateCoverFile({ type: "image/webp", size: MAX_COVER_FILE_BYTES }), null);
    assert.ok(validateCoverFile({ type: "image/svg+xml", size: 1000 }));
    assert.ok(validateCoverFile({ type: "image/png", size: MAX_COVER_FILE_BYTES + 1 }));
  });
});

describe("companyInitials and fieldTheme", () => {
  it("skips Indonesian legal prefixes when extracting initials", () => {
    assert.equal(companyInitials("PT Nusantara Digital"), "ND");
    assert.equal(companyInitials("CV Karya Mandiri"), "KM");
    assert.equal(companyInitials("Magangkuy"), "MA");
    assert.equal(companyInitials("PT"), "PT");
    assert.equal(companyInitials("   "), "MK");
  });

  it("returns distinct motifs for known fields and safe default for unknown fields", () => {
    assert.equal(fieldTheme("Teknologi").motif, "grid");
    assert.equal(fieldTheme("Keuangan").motif, "pillars");
    assert.equal(fieldTheme("Operasional").motif, "hex");
    assert.equal(fieldTheme("Agritech").label, "Agritech");
    assert.equal(fieldTheme("").label, "Magang");
  });
});
