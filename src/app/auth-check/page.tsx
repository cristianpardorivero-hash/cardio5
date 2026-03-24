'use client';

import { useUser } from '@/firebase';
import { useUserProfile } from '@/hooks/use-user-profile';
import { useEffect, useState } from 'react';

export default function AuthCheckPage() {
    const { user, isUserLoading } = useUser();
    const { profile, isAdmin, isClinico, isLoading: isProfileLoading } = useUserProfile();
    const [tokenData, setTokenData] = useState<any>(null);

    useEffect(() => {
        if (user) {
            user.getIdTokenResult().then(setTokenData);
        }
    }, [user]);

    if (isUserLoading) return <div>Cargando Auth...</div>;

    return (
        <div className="p-8 space-y-4">
            <h1 className="text-2xl font-bold">🔐 Auth Diagnostic</h1>
            
            <div className="grid grid-cols-2 gap-4">
                <div className="p-4 border rounded shadow-sm bg-muted/30">
                    <h2 className="font-bold border-b mb-2">Firebase Auth</h2>
                    <p><strong>UID:</strong> {user?.uid || 'null'}</p>
                    <p><strong>Email:</strong> {user?.email || 'null'}</p>
                    <p><strong>Name:</strong> {user?.displayName || 'null'}</p>
                </div>

                <div className="p-4 border rounded shadow-sm bg-muted/30">
                    <h2 className="font-bold border-b mb-2">Firestore Profile</h2>
                    <p><strong>Found:</strong> {profile ? '✅ YES' : '❌ NO'}</p>
                    <p><strong>Role (raw):</strong> {profile?.role || 'null'}</p>
                    <p><strong>isAdmin (frontend):</strong> {isAdmin ? '✅' : '❌'}</p>
                    <p><strong>isClinico (frontend):</strong> {isClinico ? '✅' : '❌'}</p>
                </div>
            </div>

            <div className="p-4 border rounded shadow-sm bg-muted/30">
                <h2 className="font-bold border-b mb-2">Token Claims (Custom Claims)</h2>
                <pre className="text-xs overflow-auto bg-black text-green-400 p-2 rounded">
                    {JSON.stringify(tokenData?.claims || {}, null, 2)}
                </pre>
            </div>

            <div className="mt-8">
                <a href="/patients" className="text-primary hover:underline">← Volver a Pacientes</a>
            </div>
        </div>
    );
}
