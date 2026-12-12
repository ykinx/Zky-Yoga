import nextEnv from "@next/env";
import {
    cert,
    initializeApp
} from "firebase-admin/app";
import {
    getAuth
} from "firebase-admin/auth";

const {
    loadEnvConfig
} = nextEnv;
loadEnvConfig(process.cwd());

const email = process.argv[2]?.trim().toLowerCase();
const projectId = process.env.FIREBASE_PROJECT_ID;
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

if (!email) throw new Error("Gunakan: node .\\promote-admin.mjs email@anda.com");
if (!projectId || !clientEmail || !privateKey) {
    throw new Error("Kredensial Firebase Admin belum lengkap di .env.local");
}

const app = initializeApp({
    credential: cert({
        projectId,
        clientEmail,
        privateKey
    }),
});

const auth = getAuth(app);
const user = await auth.getUserByEmail(email);

await auth.setCustomUserClaims(user.uid, {
    ...user.customClaims,
    role: "admin",
});

console.log("Peran admin berhasil diberikan. Logout lalu login kembali.");