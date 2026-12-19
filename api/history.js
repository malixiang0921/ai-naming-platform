// 历史记录查询接口：返回最近 20 条起名记录
import { getSupabase } from '../lib/supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: '只支持 GET 请求' });
  }

  const supabase = getSupabase();
  if (!supabase) {
    return res.status(200).json({ items: [], note: 'Supabase 未配置，历史记录暂不可用' });
  }

  const { data, error } = await supabase
    .from('name_history')
    .select('id, user_requirement, name_result, model_name, created_at')
    .order('created_at', { ascending: false })
    .limit(20);

  if (error) {
    return res.status(500).json({ error: error.message });
  }
  return res.status(200).json({ items: data || [] });
}
