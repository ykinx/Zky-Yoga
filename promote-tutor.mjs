import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

process.loadEnvFile(".env.local");

const email = process.argv[2]?.trim().toLowerCase();
const projectId = process.env.FIREBASE_PROJECT_ID;
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

if (!email) {
  throw new Error("Gunakan: node .\\promote-tutor.mjs email-tutor@contoh.com");
}
if (!projectId || !clientEmail || !privateKey) {
  throw new Error("Kredensial Firebase Admin belum lengkap di .env.local");
}

const app = getApps()[0] ?? initializeApp({
  credential: cert({ projectId, clientEmail, privateKey }),
});
const auth = getAuth(app);
const firestore = getFirestore(app);
const tutorProfile = await firestore
  .collection("tutors")
  .where("email", "==", email)
  .limit(1)
  .get();

if (tutorProfile.empty) {
  throw new Error(`Profil tutor dengan email ${email} tidak ditemukan di koleksi tutors.`);
}

const user = await auth.getUserByEmail(email);
await auth.setCustomUserClaims(user.uid, {
  ...user.customClaims,
  role: "tutor",
});

console.log(`Peran tutor berhasil diberikan kepada ${email}. Logout lalu login kembali.`);
