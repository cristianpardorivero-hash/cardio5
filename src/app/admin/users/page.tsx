
import { UsersManagementClient } from "@/components/admin/users-management-client";
import { Suspense } from "react";
import { Loader2 } from "lucide-react";

export default function AdminUsersPage() {
    return (
        <Suspense fallback={<div className="flex items-center justify-center h-[60vh]"><Loader2 className="h-10 w-10 animate-spin text-primary" /></div>}>
            <UsersManagementClient />
        </Suspense>
    );
}
