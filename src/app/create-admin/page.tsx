"use client";

import { useEffect, useState } from "react";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword } from "firebase/auth";
import { getFirestore, doc, setDoc } from "firebase/firestore";
import { initializeFirebase } from "@/firebase/init";

export default function CreateAdminPage() {
  const [status, setStatus] = useState("Iniciando inyección de credenciales...");

  useEffect(() => {
    const run = async () => {
      try {
        const { auth, firestore } = initializeFirebase();
        const email = "cristianpardorivero@gmail.com";
        const password = "12345678";

        setStatus("Autenticando...");
        let uid;
        try {
          const cred = await createUserWithEmailAndPassword(auth, email, password);
          uid = cred.user.uid;
        } catch (err: any) {
          if (err.code === "auth/email-already-in-use") {
            const cred = await signInWithEmailAndPassword(auth, email, password);
            uid = cred.user.uid;
          } else {
            throw err;
          }
        }

        setStatus(`Auth listo (UID: ${uid}). Sincronizando rol root con Firestore...`);
        
        await setDoc(doc(firestore, "users", uid), {
          id: uid,
          email: email,
          displayName: "Cristian Administrador",
          role: "admin",
          createdAt: new Date().toISOString()
        });

        setStatus("ÉXITO: ¡El administrador Cristian ha sido creado y guardado en la Base de Datos!");
      } catch (err: any) {
        setStatus(`ERROR CRÍTICO: ${err.message}`);
      }
    };
    
    // Un pequeño delay para que React hidrate bien
    setTimeout(run, 1500);
  }, []);

  return (
    <div className="flex h-screen items-center justify-center p-8 bg-black text-green-400 font-mono">
      <div className="border border-green-500 p-8 rounded-xl max-w-2xl w-full">
        <h1 className="text-2xl mb-4 font-bold border-b border-green-500 pb-2">Firebase Admin Injector</h1>
        <p className="text-xl animate-pulse">{status}</p>
      </div>
    </div>
  );
}
