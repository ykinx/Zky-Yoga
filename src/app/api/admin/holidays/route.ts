import { NextResponse } from "next/server";
import { FirebaseAdminConfigurationError, getFirebaseAdminFirestore } from "@/lib/firebase-admin";
import { authenticateApiRequest } from "@/lib/firebase-api-auth";
import { prepareAuditLog } from "@/lib/firebase-audit";
import { isValidIsoDate } from "@/lib/studio-date";
import type { StudioHoliday } from "@/types/yoga";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const user = await authenticateApiRequest(request);
  if (user instanceof NextResponse) return user;
  if (user.role !== "admin") {
    return NextResponse.json({ error: "Akses hanya tersedia untuk admin." }, { status: 403 });
  }

  try {
    const snapshot = await getFirebaseAdminFirestore()
      .collection("holidays")
      .orderBy("date", "asc")
      .get();
    const holidays: StudioHoliday[] = snapshot.docs.map((document) => {
      const data = document.data();
      return {
        id: document.id,
        date: String(data.date ?? document.id),
        name: String(data.name ?? ""),
        createdAt: typeof data.createdAt === "string" ? data.createdAt : "",
        createdBy: String(data.createdBy ?? ""),
      };
    });
    return NextResponse.json({ holidays }, { status: 200, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json({ error: "Server belum dikonfigurasi untuk Firestore." }, { status: 503 });
    }
    console.error("Could not fetch studio holidays:", error);
    return NextResponse.json({ error: "Kalender libur gagal dimuat dari server." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const user = await authenticateApiRequest(request);
  if (user instanceof NextResponse) return user;
  if (user.role !== "admin") {
    return NextResponse.json({ error: "Akses hanya tersedia untuk admin." }, { status: 403 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Format data tidak valid." }, { status: 400 });
  }
  if (
    typeof payload !== "object" ||
    payload === null ||
    Array.isArray(payload) ||
    !("date" in payload) ||
    !("name" in payload) ||
    typeof payload.date !== "string" ||
    !isValidIsoDate(payload.date) ||
    typeof payload.name !== "string" ||
    !payload.name.trim() ||
    payload.name.trim().length > 120
  ) {
    return NextResponse.json({ error: "Tanggal atau nama hari libur tidak valid." }, { status: 400 });
  }

  try {
    const firestore = getFirebaseAdminFirestore();
    const holidayRef = firestore.collection("holidays").doc(payload.date);
    const audit = prepareAuditLog(firestore, user, {
      action: "holiday.created",
      entityType: "holiday",
      entityId: payload.date,
      summary: `Hari libur "${payload.name.trim()}" ditambahkan untuk ${payload.date}.`,
    });
    const batch = firestore.batch();
    batch.create(holidayRef, {
      date: payload.date,
      name: payload.name.trim(),
      createdBy: user.uid,
      createdAt: new Date().toISOString(),
    });
    batch.create(audit.ref, audit.data);
    await batch.commit();
    return NextResponse.json(
      { holiday: { id: payload.date, date: payload.date, name: payload.name.trim() } },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json({ error: "Server belum dikonfigurasi untuk Firestore." }, { status: 503 });
    }
    if (typeof error === "object" && error !== null && "code" in error && error.code === 6) {
      return NextResponse.json({ error: "Tanggal tersebut sudah terdaftar sebagai hari libur." }, { status: 409 });
    }
    console.error("Could not create studio holiday:", error);
    return NextResponse.json({ error: "Hari libur gagal disimpan." }, { status: 503 });
  }
}

export async function DELETE(request: Request) {
  const user = await authenticateApiRequest(request);
  if (user instanceof NextResponse) return user;
  if (user.role !== "admin") {
    return NextResponse.json({ error: "Akses hanya tersedia untuk admin." }, { status: 403 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Format data tidak valid." }, { status: 400 });
  }
  if (
    typeof payload !== "object" ||
    payload === null ||
    Array.isArray(payload) ||
    !("date" in payload) ||
    typeof payload.date !== "string" ||
    !isValidIsoDate(payload.date)
  ) {
    return NextResponse.json({ error: "Tanggal hari libur tidak valid." }, { status: 400 });
  }

  try {
    const firestore = getFirebaseAdminFirestore();
    const holidayRef = firestore.collection("holidays").doc(payload.date);
    const holiday = await holidayRef.get();
    if (!holiday.exists) {
      return NextResponse.json({ error: "Hari libur tidak ditemukan." }, { status: 404 });
    }

    const audit = prepareAuditLog(firestore, user, {
      action: "holiday.deleted",
      entityType: "holiday",
      entityId: payload.date,
      summary: `Hari libur "${String(holiday.data()?.name ?? "")}" untuk ${payload.date} dihapus.`,
    });
    const batch = firestore.batch();
    batch.delete(holidayRef);
    batch.create(audit.ref, audit.data);
    await batch.commit();
    return NextResponse.json({ deleted: true }, { status: 200 });
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json({ error: "Server belum dikonfigurasi untuk Firestore." }, { status: 503 });
    }
    console.error("Could not delete studio holiday:", error);
    return NextResponse.json({ error: "Hari libur gagal dihapus." }, { status: 503 });
  }
}
