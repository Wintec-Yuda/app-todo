import { redirect } from 'next/navigation';

// Buka aplikasi: halaman tugas memeriksa sesi; tanpa sesi, user dikirim ke Login.
export default function HomePage() {
  redirect('/tasks');
}
