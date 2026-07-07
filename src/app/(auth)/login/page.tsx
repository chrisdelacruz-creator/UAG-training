import { supabaseServer } from "@/lib/supabase/server";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LoginForm, type ActiveUser } from "./login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const { data } = await supabaseServer
    .from("users")
    .select("id, first_name, last_name, store")
    .eq("active", true)
    .order("store", { ascending: true })
    .order("last_name", { ascending: true });

  const users: ActiveUser[] = (data ?? []).map((u) => ({
    id: u.id,
    firstName: u.first_name,
    lastName: u.last_name,
    store: u.store,
  }));

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>{process.env.NEXT_PUBLIC_APP_NAME}</CardTitle>
          <CardDescription>Select your name and enter your 4-digit code.</CardDescription>
        </CardHeader>
        <CardContent>
          <LoginForm users={users} />
        </CardContent>
      </Card>
    </div>
  );
}
