# Magangkuy — Tugas Minggu 9 React

Versi React + Vite dari [wireframe login Magangkuy](https://www.figma.com/design/46TY5tBEKQLVLMLKOnYMnJ/) untuk PT M9 FrontendLab ITTS.

## Menjalankan

```bash
npm install
npm run dev
npm run build
```

## Pohon komponen

- `App`: menyusun halaman.
  - `Header`: props `brand`, `tagline`; tanpa state.
  - `LoginForm`: tanpa props; state `email`, `password`, `showPassword`, `remember`, `message`. Form bersifat controlled.
  - `Footer`: props `links`; tanpa state. Daftar link dirender dengan `map()` serta `key={link.id}`.

Login hanya simulasi; tidak ada backend. Halaman menggunakan stylesheet dari proyek HTML asli dengan tambahan gaya pesan validasi dan tautan footer.

## Catatan pengumpulan
Versi React berada di branch `tugas-m9-react`, sedangkan `main` tetap berisi versi HTML/CSS/JS awal.
