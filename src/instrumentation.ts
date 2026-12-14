// Dijalankan sekali saat server Next mulai: pemeriksa notifikasi peringatan BMKG (hanya kalau kunci VAPID ada di .env).
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || !process.env.VAPID_PRIVATE_KEY) return;
  const { mulaiPemeriksa } = await import("./lib/notif-server");
  mulaiPemeriksa();
}
