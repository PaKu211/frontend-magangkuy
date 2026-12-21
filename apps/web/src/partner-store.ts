import type { CampusWorkspace } from "@mk/contracts/campus";
import type {
  Actor,
  Content,
  Operation,
  Position,
  Submission,
  Workspace,
} from "@mk/contracts/partner";
import { execute } from "@mk/contracts/partner";
import { readDocs } from "./doc-store";

const roster = [
  { id: "karsa-1", user: "recruiter", name: "Nara Contoh", org: "karsa", active: true },
  { id: "karsa-2", user: "second", name: "Bagas Contoh", org: "karsa", active: true },
  { id: "ruang-1", user: "recruiter", name: "Nara Contoh", org: "ruang", active: true },
];
const key = "mk:partner-lab:v1";
function day(days: number) {
  return new Date(Date.now() + days * 86400000 + 25200000).toISOString().slice(0, 10);
}
export function blank(): Content {
  return {
    title: "",
    city: "",
    mode: "Hybrid",
    weeks: 12,
    pay: "",
    deadline: day(30),
    requirements: "",
    description: "",
  };
}
export function actor(student: boolean): Actor {
  const campus = "campus";
  if (!student)
    return { id: "recruiter", campus, memberships: ["karsa", "ruang"], role: "partner", docs: [] };
  return {
    id: "student",
    campus,
    memberships: [],
    role: "student",
    profile: { name: "Alya Contoh", program: "Teknologi Informasi" },
    docs: [
      ...readDocs().filter((v) => v.state === "ready"),
      {
        kind: "cv",
        id: "sample",
        revision: 1,
        state: "ready",
        size: 1024,
        created: "2026-01-01T00:00:00Z",
      },
    ],
  };
}
export function seed(): Workspace {
  const positions: Position[] = [
    {
      ...blank(),
      id: "design",
      org: "karsa",
      title: "Product Design Intern",
      city: "Tangerang Selatan",
      pay: "Rp2.000.000/bulan",
      description:
        "Rancang alur aplikasi belajar bersama tim produk dan uji prototipe dengan pengguna.",
      requirements: "Menguasai Figma dan dasar riset pengguna.",
      state: "published",
      reason: "",
      assigned: ["recruiter"],
      version: 3,
    },
    {
      ...blank(),
      id: "web",
      org: "karsa",
      title: "Frontend Developer Intern",
      city: "Jakarta",
      mode: "Jarak jauh",
      deadline: day(16),
      pay: "Rp2.500.000/bulan",
      description: "Bangun komponen antarmuka yang aksesibel untuk perpustakaan digital.",
      requirements: "Paham React, CSS dan Git.",
      state: "published",
      reason: "",
      assigned: ["recruiter"],
      version: 3,
    },
    {
      ...blank(),
      id: "ops",
      org: "karsa",
      title: "People Operations Intern",
      city: "Jakarta",
      mode: "Di kantor",
      pay: "Uang transport",
      description: "Bantu orientasi karyawan baru.",
      requirements: "Teliti dan komunikatif.",
      state: "pending",
      reason: "",
      assigned: [],
      version: 2,
    },
    {
      ...blank(),
      id: "data",
      org: "karsa",
      title: "Data Analyst Intern",
      city: "Depok",
      pay: "Berbayar",
      description: "Olah data operasional.",
      requirements: "Menguasai SQL.",
      state: "returned",
      reason: "Perjelas besaran dan periode pembayaran uang saku.",
      assigned: [],
      version: 3,
    },
  ];
  const submissions: Submission[] = [
    "Dara Contoh",
    "Raka Contoh",
    "Dimas Contoh",
    "Nisa Contoh",
  ].map((name, i) => ({
    id: `LAB-00${i + 1}`,
    owner: `sample${i}`,
    name,
    program: i % 2 ? "Informatika" : "Sistem Informasi",
    listing: i < 3 ? "design" : "web",
    title: i < 3 ? "Product Design Intern" : "Frontend Developer Intern",
    company: "Studio Karsa",
    files: [{ id: `cv${i}`, kind: "cv", revision: 1 }],
    consent: "sim-1",
    version: 1,
    history: [{ stage: "submitted", by: "student", at: new Date().toISOString() }],
  }));
  const w: CampusWorkspace = {
    recruiters: roster,
    members: [
      { id: "member-1", user: "moderator-contoh", campus: "campus", state: "active", version: 1 },
    ],
    positions,
    submissions,
    orgs: [
      {
        id: "karsa",
        name: "Studio Karsa",
        sector: "Teknologi pendidikan",
        city: "Tangerang Selatan",
        about: "Studio produk digital yang mengembangkan pengalaman belajar untuk mahasiswa.",
        status: "verified",
        campus: "campus",
      },
      {
        id: "ruang",
        name: "Ruang Kreasi",
        sector: "Industri kreatif",
        city: "Bandung",
        about: "Tim desain komunikasi visual untuk komunitas lokal.",
        status: "unverified",
        campus: "campus",
      },
    ],
    outbox: [],
    receipts: [],
    reviews: [],
  };
  return execute(w, actor(false), {
    type: "move",
    id: "LAB-002",
    version: 1,
    toStatus: "interview",
    key: crypto.randomUUID(),
  }).workspace;
}
export function readLab(): Workspace {
  const raw = sessionStorage.getItem(key);
  if (raw) {
    const data: Workspace = JSON.parse(raw);
    if (
      !Array.isArray(data.positions) ||
      !Array.isArray(data.orgs) ||
      !data.orgs.length ||
      !Array.isArray(data.submissions) ||
      !Array.isArray(data.outbox) ||
      !Array.isArray(data.receipts)
    )
      throw Error("Data rusak.");
    data.recruiters ??= roster;
    return data;
  }
  const w = seed();
  sessionStorage.setItem(key, JSON.stringify(w));
  return w;
}
export async function commit(student: boolean, op: Operation) {
  const run = () => {
    const next = execute(readLab(), actor(student), op);
    sessionStorage.setItem(key, JSON.stringify(next.workspace));
    return next.workspace;
  };
  return navigator.locks ? navigator.locks.request(key, run) : run();
}

export function saveCampus(change: (current: CampusWorkspace) => CampusWorkspace) {
  const next = change(readLab());
  sessionStorage.setItem(key, JSON.stringify(next));
  return next;
}
