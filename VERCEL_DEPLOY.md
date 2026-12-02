# Panduan Online ke Vercel (`*.vercel.app`)

Aplikasi **Porseni MI Kecamatan Sukosewu 2027** telah dikonfigurasi agar siap dideploy ke Vercel (frontend statis Vite di `dist/` + backend Express Serverless Function di `/api/index.ts`).

## File Konfigurasi yang Tersedia
- `vercel.json` — Build command (`npm run build`), output (`dist`), konfigurasi fungsi serverless `api/index.ts`, serta routing `/api/*` dan SPA fallback.
- `api/index.ts` & `server-app.ts` — Entrypoint Express serverless untuk Vercel dengan dukungan `/tmp` writable otomatis serta sinkronisasi **Vercel KV / Upstash Redis**.
- `.vercelignore` — Mengabaikan folder lokal `data/`, `dist/`, dan `node_modules/` saat upload ke Vercel.

## Langkah Deploy ke `vercel.app`

### 1. Push ke GitHub (atau Deploy Langsung via Vercel CLI)
- **Via GitHub**: Push repository ini ke GitHub, lalu buka [vercel.com/new](https://vercel.com/new) dan import repository tersebut. Vercel akan otomatis membaca `vercel.json`.
- **Via CLI**:
  ```bash
  npm i -g vercel
  vercel login
  vercel --prod
  ```

### 2. Atur Environment Variables di Dashboard Vercel
Buka **Project Settings → Environment Variables**, lalu tambahkan:
1. `SESSION_SECRET`: Isi dengan string acak minimal 32 karakter (wajib agar token login tetap valid antar serverless instance).
2. `ADMIN_PASSCODE` *(opsional)*: Jika ingin login admin cepat menggunakan username `admin` dan passcode ini.

### 3. Hubungkan Penyimpanan Permanen (Penting untuk Produksi)
Secara bawaan, Vercel serverless tidak memiliki disk permanen (hanya `/tmp` sementara). Agar data pendaftaran peserta, nilai juri, skor pertandingan, SK, dan akun pengguna **tersimpan permanen**:
1. Di dashboard project Vercel, buka tab **Storage** (atau **Marketplace**).
2. Tambahkan **Upstash Redis** / **Vercel KV** (tersedia paket gratis / free tier) lalu hubungkan ke project ini.
3. Variabel `KV_REST_API_URL` dan `KV_REST_API_TOKEN` (atau `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN`) akan otomatis masuk ke Environment Variables.
4. Lakukan **Redeploy**. Server otomatis menyinkronkan data 17 Lembaga MI dan seluruh transaksi secara permanen ke Redis tanpa perlu konfigurasi kode tambahan.

### 4. Cek Status Online
Setelah deploy selesai, buka:
- Halaman aplikasi: `https://<nama-project>.vercel.app`
- Cek API health: `https://<nama-project>.vercel.app/api/health` (pada `storage`, akan tampil `kv_rest` jika Redis sudah terhubung, atau `tmp` jika masih memakai penyimpanan sementara).
