// Supabase 客户端（只在服务端使用，密钥不进前端）
// 正式上线用 SERVICE_ROLE_KEY（服务端专属，可绕过 RLS）；
// 调试阶段可用 ANON_KEY + 临时放开 RLS 策略
import { createClient } from '@supabase/supabase-js';

let client = null;

export function getSupabase() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  if (!client) client = createClient(url, key, { auth: { persistSession: false } });
  return client;
}
