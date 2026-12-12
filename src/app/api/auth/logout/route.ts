// src/app/api/auth/logout/route.ts
// Endpoint logout – saat ini hanya mengembalikan 200.
// Jika menggunakan session cookie, hapus cookie di sini.

import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST() {
  // Jika ada session cookie, hapus di sini, contoh:
  // const response = NextResponse.json({ success: true });
  // response.cookies.delete("session");
  // return response;

  return NextResponse.json({ success: true }, { status: 200 });
}
