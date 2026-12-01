import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

/** Same Firebase project as LandPlot Mapper. */
const firebaseConfig = {
  apiKey: "AIzaSyApIlJ4N3TfVPnNnbMrmwX0QivaZ8S0qUM",
  authDomain: "landplot-mapper-field.firebaseapp.com",
  projectId: "landplot-mapper-field",
  storageBucket: "landplot-mapper-field.firebasestorage.app",
  messagingSenderId: "517709794840",
  appId: "1:517709794840:web:dremusapp001",
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();

/** Only this Gmail can open the admin console. */
export const ADMIN_EMAIL = "murtessaafework@gmail.com";

export function isAdminEmail(email: string | null | undefined): boolean {
  return (email || "").trim().toLowerCase() === ADMIN_EMAIL.toLowerCase();
}
