"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import CodeEntry from "@/components/auth/CodeEntry";
import type { StoreCode } from "@/types/app";

export type ActiveUser = {
  id: string;
  firstName: string;
  lastName: string;
  store: StoreCode;
};

const STORE_ORDER: StoreCode[] = ["uap", "cdjr"];
const STORE_LABELS: Record<StoreCode, string> = {
  uap: "Universal Auto Plaza",
  cdjr: "Universal CDJR",
};

const GENERIC_ERROR = "That name and code don't match. Please try again.";
const LOCKED_ERROR = "This account is temporarily locked. Try again in a few minutes.";

export function LoginForm({ users }: { users: ActiveUser[] }) {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const grouped = STORE_ORDER.map((store) => ({
    store,
    users: users.filter((u) => u.store === store),
  })).filter((group) => group.users.length > 0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!userId) {
      setError("Select your name to sign in.");
      return;
    }
    if (code.length !== 4) {
      setError("Enter your 4-digit code.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, code }),
      });
      const data = await res.json();

      if (data.ok) {
        router.push(data.redirectTo ?? "/dashboard");
        router.refresh();
        return;
      }

      setCode("");
      setError(data.error === "locked" ? LOCKED_ERROR : GENERIC_ERROR);
    } catch {
      setCode("");
      setError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Label htmlFor="user">Your name</Label>
        <Select
          value={userId}
          onValueChange={(next) => setUserId(next)}
          disabled={submitting}
        >
          <SelectTrigger id="user" className="w-full">
            <SelectValue placeholder="Select your name" />
          </SelectTrigger>
          <SelectContent>
            {grouped.map(({ store, users: storeUsers }) => (
              <SelectGroup key={store}>
                <SelectLabel>{STORE_LABELS[store]}</SelectLabel>
                {storeUsers.map((u) => (
                  <SelectItem key={u.id} value={u.id}>
                    {u.firstName} {u.lastName}
                  </SelectItem>
                ))}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col items-center gap-2">
        <Label>4-digit code</Label>
        <CodeEntry value={code} onChange={setCode} disabled={submitting} />
      </div>

      {error ? (
        <p role="alert" className="text-center text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <Button type="submit" disabled={submitting} className="w-full">
        {submitting ? "Signing in..." : "Sign in"}
      </Button>
    </form>
  );
}
