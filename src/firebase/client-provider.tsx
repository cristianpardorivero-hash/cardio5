'use client';

import * as React from 'react';
import { initializeFirebase, type FirebaseServices } from '@/firebase';
import { FirebaseProvider } from '@/firebase/provider';

type FirebaseClientProviderProps = {
  children: React.ReactNode;
};

export function FirebaseClientProvider({
  children,
}: FirebaseClientProviderProps) {
  const [firebase, setFirebase] = React.useState<FirebaseServices | null>(
    null
  );

  React.useEffect(() => {
    const services = initializeFirebase();
    setFirebase(services);
  }, []);

  if (!firebase) {
    // You can render a loading state here if needed
    return null;
  }

  return (
    <FirebaseProvider
      firebaseApp={firebase.app}
      auth={firebase.auth}
      firestore={firebase.firestore}
    >
      {children}
    </FirebaseProvider>
  );
}
