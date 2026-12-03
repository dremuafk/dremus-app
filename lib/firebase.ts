import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

/** Web app "Dremus App Website" in project landplot-mapper-field. */
const firebaseConfig = {
  apiKey: "AIzaSyAfo27tsz6gIHqcrPEc3jys-67Kecz48ho",
  authDomain: "landplot-mapper-field.firebaseapp.com",
  projectId: "landplot-mapper-field",
  storageBucket: "landplot-mapper-field.firebasestorage.app",
  messagingSenderId: "517709794840",
  appId: "1:517709794840:web:61b2cd80750d7f92fbfd6d",
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

/** HTTPS Cloud Functions that own phrase seats / PC activation (Admin SDK). */
export const FUNCTIONS_BASE =
  "https://us-central1-landplot-mapper-field.cloudfunctions.net";

/** Only this Gmail can open the admin console. */
export const ADMIN_EMAIL = "murtessaafework@gmail.com";

export function isAdminEmail(email: string | null | undefined): boolean {
  return (email || "").trim().toLowerCase() === ADMIN_EMAIL.toLowerCase();
}

export function isAdminUser(user: {
  email?: string | null;
  emailVerified?: boolean;
} | null | undefined): boolean {
  return !!user?.emailVerified && isAdminEmail(user.email);
}
