import { initializeApp } from "firebase/app";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword } from "firebase/auth";
import { getFirestore, doc, setDoc } from "firebase/firestore";
import { firebaseConfig } from "./src/firebase/config";

async function createAdmin() {
  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const email = "cristianpardorivero@gmail.com";
  const password = "12345678";

  let uid;
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    uid = cred.user.uid;
    console.log(`Auth creado nuevo. UID: ${uid}`);
  } catch (err: any) {
    if (err.code === 'auth/email-already-in-use') {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      uid = cred.user.uid;
      console.log(`Auth existente logueado. UID: ${uid}`);
    } else {
      throw err;
    }
  }

  // Esperar un momento para asegurar que el token se propague al cliente de Firestore
  await new Promise(resolve => setTimeout(resolve, 2000));

  try {
    const userRef = doc(db, "users", uid);
    await setDoc(userRef, {
      id: uid,
      email: email,
      displayName: "Cristian Administrador",
      role: "admin",
      createdAt: new Date().toISOString()
    });
    console.log("¡Usuario Administrador finalizado existosamente en Firestore!");
    process.exit(0);
  } catch (err) {
    console.error("Error capa Firestore:", err);
    process.exit(1);
  }
}

createAdmin();
