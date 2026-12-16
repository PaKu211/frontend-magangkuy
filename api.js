import { DatabaseSync } from "node:sqlite";
import { randomBytes, createHash, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { homedir } from "node:os";
import { join } from "node:path";
import { day, date, seed, exampleCV } from "./seed.js";
const derive = promisify(scrypt);
const token = () => randomBytes(24).toString("hex");
const hash = (value) => createHash("sha256").update(value).digest("hex");
function check(ok, message = "Data tidak valid.", status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status });
}
function field(value, max = 120) {
  check(
    typeof value === "string" && value.trim() && value.trim().length <= max,
    "Periksa kelengkapan dan panjang isian.",
  );
  return value.trim();
}
async function body(req) {
  const buffers = [];
  let length = 0;
  for await (const part of req) {
    length += part.length;
    check(length <= 7100000, "Berkas terlalu besar.", 413);
    buffers.push(part);
  }
  try {
    return JSON.parse(Buffer.concat(buffers).toString()) || {};
  } catch {
    check(false);
  }
}
export function createApi(
  filename = process.env.MAGANGKUY_DB || join(homedir(), ".magangkuy.sqlite"),
  partnerKey = process.env.MITRA_KEY,
) {
  const db = new DatabaseSync(filename);
  const run = (sql, ...args) => db.prepare(sql).run(...args);
  const one = (sql, ...args) => db.prepare(sql).get(...args);
  const all = (sql, ...args) => db.prepare(sql).all(...args);
  db.exec(`
 CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,email TEXT UNIQUE,name TEXT,major TEXT,salt TEXT,password TEXT,recovery TEXT,remind INTEGER DEFAULT 1,demo INTEGER DEFAULT 0,cv INTEGER,portfolio INTEGER);
 CREATE TABLE IF NOT EXISTS sessions(sid TEXT PRIMARY KEY,uid INTEGER,expires INTEGER);
 CREATE TABLE IF NOT EXISTS jobs(id INTEGER PRIMARY KEY,company TEXT,title TEXT,field TEXT,mode TEXT,city TEXT,deadline TEXT,description TEXT,published TEXT,benefits TEXT,contact TEXT,owner TEXT);
 CREATE TABLE IF NOT EXISTS files(id INTEGER PRIMARY KEY,uid INTEGER,name TEXT,data BLOB);
 CREATE TABLE IF NOT EXISTS saved(uid INTEGER,job INTEGER,PRIMARY KEY(uid,job));
 CREATE TABLE IF NOT EXISTS applications(id INTEGER PRIMARY KEY,uid INTEGER,job INTEGER,created INTEGER,status TEXT,cv INTEGER,portfolio INTEGER,UNIQUE(uid,job));
 CREATE TABLE IF NOT EXISTS notices(id INTEGER PRIMARY KEY,uid INTEGER,message TEXT,tag TEXT,seen INTEGER DEFAULT 0,UNIQUE(uid,tag));
 `);
  if (!one("SELECT id FROM jobs LIMIT 1")) seed(db);
  const limits = new Map(),
    tickets = new Map();
  function schedule(uid) {
    const rows = all(
      "SELECT * FROM jobs WHERE id IN (SELECT job FROM saved WHERE uid=?) AND id NOT IN (SELECT job FROM applications WHERE uid=?) AND deadline IN (?,?)",
      uid,
      uid,
      date(1),
      date(3),
    );
    for (const j of rows) {
      const days = j.deadline === date(1) ? 1 : 3;
      run(
        "INSERT OR IGNORE INTO notices(uid,message,tag) VALUES(?,?,?)",
        uid,
        j.title + " di " + j.company + " ditutup " + days + " hari lagi.",
        j.id + "-" + days,
      );
    }
  }
  function state(uid) {
    const partner = uid === 0;
    const user = partner
      ? { name: "Mitra Nusantara", partner: true }
      : one(
          "SELECT id,email,name,major,remind,demo,cv,portfolio FROM users WHERE id=?",
          uid,
        );
    const jobs = partner
      ? all("SELECT * FROM jobs WHERE owner='mitra' ORDER BY id DESC")
      : all(
          "SELECT * FROM jobs WHERE published<=? ORDER BY published DESC,id",
          date(),
        );
    if (user.remind) schedule(uid);
    const applications = all(
      `SELECT a.*,u.name,u.email,f.name cvName,p.name portfolioName FROM applications a JOIN users u ON a.uid=u.id JOIN jobs j ON a.job=j.id JOIN files f ON a.cv=f.id LEFT JOIN files p ON a.portfolio=p.id WHERE ` +
        (partner ? "j.owner='mitra'" : "a.uid=?") +
        " ORDER BY a.id DESC",
      ...(partner ? [] : [uid]),
    );
    const files = all(
      "SELECT id,name FROM files WHERE uid=? AND id IN (?,?)",
      uid,
      user.cv ?? null,
      user.portfolio ?? null,
    );
    return {
      user,
      jobs,
      applications,
      files,
      today: date(),
      saved: all("SELECT job FROM saved WHERE uid=?", uid).map((s) => s.job),
      notices: all("SELECT * FROM notices WHERE uid=? ORDER BY id DESC", uid),
    };
  }
  async function api(req, res) {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Type", "application/json");
    const send = (data) => res.end(JSON.stringify(data));
    try {
      const now = Date.now();
      const sid = hash(
        req.headers.cookie?.match(/(?:^|; *)mk=([a-f0-9]{48})(?:;|$)/)?.[1] ||
          "",
      );
      const uid = one(
        "SELECT uid FROM sessions WHERE sid=? AND expires>?",
        sid,
        now,
      )?.uid;
      const action = req.url.slice(5);
      const secure = process.env.SECURE_COOKIE === "1" ? "; Secure" : "";
      if (req.method === "GET") {
        if (action === "state")
          return send(uid === undefined ? { user: null } : state(uid));
        check(uid !== undefined, "Silakan masuk.", 403);
        const ticket = tickets.get(action);
        check(
          ticket && ticket.uid === uid && ticket.until > now,
          "Akses berkas ditolak.",
          403,
        );
        const file = one("SELECT * FROM files WHERE id=?", ticket.id);
        check(file, "Berkas tidak ditemukan.", 404);
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader(
          "Content-Disposition",
          "attachment; filename*=UTF-8''" + encodeURIComponent(file.name),
        );
        return res.end(file.data);
      }
      check(
        req.method === "POST" &&
          req.headers["content-type"] === "application/json" &&
          req.headers["x-magangkuy"] === "1",
        "Permintaan ditolak.",
        403,
      );
      if (req.headers.origin)
        check(
          new URL(req.headers.origin).host === req.headers.host,
          "Asal permintaan tidak sesuai.",
          403,
        );
      const b = await body(req);
      if (action === "logout") {
        run("DELETE FROM sessions WHERE sid=?", sid);
        res.setHeader(
          "Set-Cookie",
          "mk=; HttpOnly; Path=/; SameSite=Strict; Max-Age=0" + secure,
        );
        return send({ user: null });
      }
      if (["demo", "login", "register", "reset", "partner"].includes(action)) {
        const ip = req.socket.remoteAddress;
        const hits = (limits.get(ip) || []).filter((t) => t > now - 60000);
        check(hits.length < 20, "Tunggu satu menit sebelum mencoba lagi.", 429);
        limits.set(ip, [...hits, now]);
        let id, recovery;
        if (action === "partner") {
          check(
            partnerKey?.length >= 16 &&
              typeof b.key === "string" &&
              timingSafeEqual(
                Buffer.from(hash(b.key)),
                Buffer.from(hash(partnerKey)),
              ),
            "Kunci mitra tidak valid atau portal belum diaktifkan.",
            403,
          );
          id = 0;
        } else if (action === "demo") {
          id = run(
            "INSERT INTO users(email,name,major,demo) VALUES(?, 'Mahasiswa ITTS','Teknologi Informasi',1)",
            "demo-" + token().slice(0, 10) + "@example.invalid",
          ).lastInsertRowid;
          const cv = run(
            "INSERT INTO files(uid,name,data) VALUES(?,?,?)",
            id,
            "CV_Mahasiswa.pdf",
            exampleCV(),
          ).lastInsertRowid;
          run("UPDATE users SET cv=? WHERE id=?", cv, id);
        } else {
          const email = field(b.email, 254).toLowerCase();
          check(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email), "Email tidak valid.");
          check(
            typeof b.password === "string" &&
              b.password.length >= 8 &&
              b.password.length <= 128,
            "Gunakan kata sandi 8–128 karakter.",
          );
          const u = one("SELECT * FROM users WHERE email=? AND demo=0", email);
          const salt = action === "login" && u ? u.salt : token();
          const key = await derive(b.password, salt, 64);
          if (action === "login") {
            check(
              u && timingSafeEqual(key, Buffer.from(u.password, "hex")),
              "Email atau kata sandi salah.",
              401,
            );
            id = u.id;
          } else {
            recovery = token().slice(0, 24);
            const args = [salt, key.toString("hex"), hash(recovery)];
            if (action === "register") {
              const result = run(
                "INSERT OR IGNORE INTO users(salt,password,recovery,email,name,major) VALUES(?,?,?,?,?,'Teknologi Informasi')",
                ...args,
                email,
                field(b.name, 70),
              );
              check(result.changes, "Email sudah terdaftar.");
              id = result.lastInsertRowid;
            } else {
              check(
                run(
                  "UPDATE users SET salt=?,password=?,recovery=? WHERE email=? AND recovery=?",
                  ...args,
                  email,
                  hash(field(b.code)),
                ).changes,
                "Email atau kode pemulihan salah.",
              );
              id = u.id;
              run("DELETE FROM sessions WHERE uid=?", id);
            }
          }
        }
        const session = token();
        run("DELETE FROM sessions WHERE sid=? OR expires<=?", sid, now);
        run(
          "INSERT INTO sessions VALUES(?,?,?)",
          hash(session),
          id,
          now + (b.remember ? 30 : 1) * day,
        );
        res.setHeader(
          "Set-Cookie",
          "mk=" +
            session +
            "; HttpOnly; Path=/; SameSite=Strict" +
            (b.remember ? "; Max-Age=2592000" : "") +
            secure,
        );
        return send({ ...state(id), recovery });
      }
      check(uid !== undefined, "Sesi berakhir. Silakan masuk kembali.", 401);
      if (action === "download") {
        const allowed =
          uid === 0
            ? one(
                "SELECT a.id FROM applications a JOIN jobs j ON a.job=j.id WHERE j.owner='mitra' AND ? IN (a.cv,a.portfolio)",
                b.id,
              )
            : one("SELECT id FROM files WHERE uid=? AND id=?", uid, b.id);
        check(allowed, "Akses berkas ditolak.", 403);
        for (const [k, v] of tickets) if (v.until <= now) tickets.delete(k);
        const key = token();
        tickets.set(key, { id: b.id, uid, until: now + 900000 });
        return send({ url: "/api/" + key });
      }
      if (uid === 0) {
        if (action === "publish") {
          const keys = [
            "title",
            "field",
            "mode",
            "city",
            "deadline",
            "description",
            "published",
            "benefits",
            "contact",
          ];
          const values = keys.map((k) =>
            field(b[k], k === "description" ? 1600 : 160),
          );
          for (const d of [b.published, b.deadline])
            check(
              /^\d{4}-\d{2}-\d{2}$/.test(d) &&
                Number.isFinite(Date.parse(d)) &&
                new Date(d).toISOString().startsWith(d),
              "Tanggal tidak valid.",
            );
          check(
            b.published <= date() && b.deadline >= date(),
            "Periksa tanggal publikasi dan tenggat.",
          );
          run(
            "INSERT INTO jobs(title,field,mode,city,deadline,description,published,benefits,contact,company,owner) VALUES(?,?,?,?,?,?,?,?,?,'PT Nusantara Digital','mitra')",
            ...values,
          );
        } else {
          check(
            action === "status" &&
              ["Sedang diproses", "Wawancara", "Diterima", "Ditolak"].includes(
                b.status,
              ),
          );
          const a = one(
            "SELECT a.*,j.title FROM applications a JOIN jobs j ON a.job=j.id WHERE a.id=? AND j.owner='mitra'",
            b.id,
          );
          check(a, "Akses ditolak.", 403);
          if (a.status !== b.status) {
            run("UPDATE applications SET status=? WHERE id=?", b.status, b.id);
            run(
              "INSERT INTO notices(uid,message) VALUES(?,?)",
              a.uid,
              a.title + " · Status lamaran berubah menjadi " + b.status + ".",
            );
          }
        }
      } else if (action === "read")
        run("UPDATE notices SET seen=1 WHERE uid=?", uid);
      else if (action === "profile")
        run(
          "UPDATE users SET name=?,major=?,remind=? WHERE id=?",
          field(b.name, 70),
          field(b.major, 80),
          Number(!!b.remind),
          uid,
        );
      else if (action === "upload" || action === "remove") {
        check(["cv", "portfolio"].includes(b.kind));
        let file = null;
        if (action === "upload") {
          const name = field(b.name, 160);
          const data = Buffer.from(field(b.data, 7000000), "base64");
          check(
            /\.pdf$/i.test(name) &&
              data.length <= 5242880 &&
              data.subarray(0, 5).toString() === "%PDF-" &&
              data.subarray(-1024).includes("%%EOF"),
            "Pilih PDF yang valid, maksimal 5 MB.",
          );
          file = run(
            "INSERT INTO files(uid,name,data) VALUES(?,?,?)",
            uid,
            name,
            data,
          ).lastInsertRowid;
        }
        run("UPDATE users SET " + b.kind + "=? WHERE id=?", file, uid);
        run(
          "DELETE FROM files WHERE uid=? AND id NOT IN (SELECT coalesce(cv,0) FROM users UNION SELECT coalesce(portfolio,0) FROM users UNION SELECT cv FROM applications UNION SELECT coalesce(portfolio,0) FROM applications)",
          uid,
        );
      } else {
        const j = one(
          "SELECT * FROM jobs WHERE id=? AND published<=?",
          b.job,
          date(),
        );
        check(j, "Lowongan tidak ditemukan.", 404);
        if (action === "save" && !b.value)
          run("DELETE FROM saved WHERE uid=? AND job=?", uid, j.id);
        else {
          check(j.deadline >= date(), "Lowongan sudah ditutup.");
          if (action === "save")
            run("INSERT OR IGNORE INTO saved VALUES(?,?)", uid, j.id);
          else {
            check(
              action === "apply" && b.consent === true,
              "Persetujuan diperlukan.",
            );
            const u = one("SELECT cv,portfolio FROM users WHERE id=?", uid);
            check(
              u.cv && b.cv === u.cv && b.portfolio === u.portfolio,
              "Periksa kembali dokumen profil.",
            );
            check(
              run(
                "INSERT OR IGNORE INTO applications(uid,job,created,status,cv,portfolio) VALUES(?,?,?,'Terkirim',?,?)",
                uid,
                j.id,
                now,
                u.cv,
                u.portfolio,
              ).changes,
              "Lamaran sudah terkirim.",
            );
          }
        }
      }
      send(state(uid));
    } catch (e) {
      if (!e.status) console.error(e.message);
      res.statusCode = e.status || 500;
      send({ error: e.status ? e.message : "Terjadi kesalahan pada server." });
    }
  }
  api.close = () => db.close();
  return api;
}
