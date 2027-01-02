import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? "https://jvayuyxdixkvhgyywryd.supabase.co";
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? "sb_publishable_8ad5cN5ihIviTutkX73Sew_ezelUj4v";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
