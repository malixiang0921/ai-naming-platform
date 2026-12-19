// 阶段2：多模型切换版 /api/name
// 一套共用调用代码 + modelConfigMap，支持 doubao / deepseek / qwen / kimi
// 流式输出（SSE）→ 生成完把需求、方案、模型写进 Supabase
import { getModelConfig, modelList } from '../lib/models.js';
import { buildMessages } from '../lib/prompt.js';
import { getSupabase } from '../lib/supabase.js';

function send(res, event, data) {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

export default async function handler(req, res) {
  if (req.method === 'GET') {
    return res.status(200).json({ models: modelList });
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: '只支持 POST 请求' });
  }

  const body = typeof req.body === 'string' ? safeParse(req.body) : req.body || {};
  const requirement = (body.requirement || '').toString().trim();
  const modelKey = (body.model || 'doubao').toString();

  if (!requirement) {
    return res.status(400).json({ error: '请先填写起名需求' });
  }

  const cfg = getModelConfig(modelKey);
  if (!cfg) {
    return res.status(400).json({ error: `不支持的模型：${modelKey}` });
  }
  if (!cfg.apiKey) {
    return res.status(500).json({ error: `模型「${cfg.label}」还没有配置密钥，请检查环境变量` });
  }

  // 建立 SSE 通道
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') res.flushHeaders();

  send(res, 'meta', { model: modelKey, modelLabel: cfg.label, modelName: cfg.model });

  let upstream;
  try {
    upstream = await fetch(`${cfg.baseURL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.apiKey}`
      },
      body: JSON.stringify({
        model: cfg.model,
        stream: true,
        temperature: 0.8,
        messages: buildMessages(requirement)
      })
    });
  } catch (err) {
    send(res, 'error', { message: `请求大模型失败：${err.message}` });
    return res.end();
  }

  if (!upstream.ok || !upstream.body) {
    let detail = '';
    try {
      detail = (await upstream.text()).slice(0, 500);
    } catch {}
    send(res, 'error', { message: `大模型返回 ${upstream.status}：${detail || '无响应体'}` });
    return res.end();
  }

  let fullText = '';
  let buffer = '';

  try {
    for await (const chunk of upstream.body) {
      buffer += Buffer.from(chunk).toString('utf8');
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const raw of lines) {
        const line = raw.trim();
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;

        let json;
        try {
          json = JSON.parse(payload);
        } catch {
          continue;
        }
        const delta = json?.choices?.[0]?.delta?.content;
        if (delta) {
          fullText += delta;
          send(res, 'delta', { text: delta });
        }
      }
    }
  } catch (err) {
    send(res, 'error', { message: `读取流式数据中断：${err.message}` });
  }

  // 落库：Supabase 未配置时降级为不保存，保证本地能跑通
  let saved = false;
  let savedId = null;
  const supabase = getSupabase();
  if (supabase && fullText.trim()) {
    try {
      const { data, error } = await supabase
        .from('name_history')
        .insert({
          user_requirement: requirement,
          name_result: fullText,
          model_name: modelKey
        })
        .select('id')
        .single();
      if (error) {
        send(res, 'warn', { message: `方案已生成，但写入数据库失败：${error.message}` });
      } else {
        saved = true;
        savedId = data?.id ?? null;
      }
    } catch (err) {
      send(res, 'warn', { message: `方案已生成，但写入数据库失败：${err.message}` });
    }
  }

  send(res, 'done', { model: modelKey, saved, id: savedId, length: fullText.length });
  res.end();
}

function safeParse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}
