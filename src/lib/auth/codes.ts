import bcrypt from "bcryptjs";
import type { SupabaseClient } from "@supabase/supabase-js";

const BCRYPT_ROUNDS = 10;
const CODE_MAX = 10000; // exclusive upper bound -> codes 0000-9999
const RETRY_WARNING_THRESHOLD = 10;

export function generateCode(): string {
  const n = Math.floor(Math.random() * CODE_MAX);
  return n.toString().padStart(4, "0");
}

export async function hashCode(code: string): Promise<string> {
  return bcrypt.hash(code, BCRYPT_ROUNDS);
}

export async function verifyCode(code: string, hash: string): Promise<boolean> {
  return bcrypt.compare(code, hash);
}

/**
 * code_hash is bcrypt-salted, so uniqueness can't be checked with a direct
 * query -- each candidate must be compared against every existing hash.
 */
export async function generateUniqueCode(
  supabase: SupabaseClient
): Promise<string> {
  const { data, error } = await supabase.from("users").select("code_hash");
  if (error) throw error;

  const existingHashes: string[] = (data ?? []).map(
    (row: { code_hash: string }) => row.code_hash
  );

  let candidate = generateCode();
  let retries = 0;

  while (await isCodeTaken(candidate, existingHashes)) {
    retries++;
    if (retries > RETRY_WARNING_THRESHOLD) {
      console.warn(
        `generateUniqueCode: ${retries} collisions generating a unique code. ` +
          `Approaching the 10,000-code ceiling.`
      );
    }
    candidate = generateCode();
  }

  return candidate;
}

async function isCodeTaken(code: string, existingHashes: string[]): Promise<boolean> {
  for (const hash of existingHashes) {
    if (await bcrypt.compare(code, hash)) {
      return true;
    }
  }
  return false;
}
