// 本地联调用的「假大模型」：模拟 OpenAI 兼容的 /v1/chat/completions 流式返回
// 用于没有真实密钥时验证 SSE 全链路（前端 → api/name → 上游 → 前端）
import http from 'node:http';

const PORT = process.env.MOCK_PORT || 8787;

const SAMPLE = `本次起名以“国风简约、字简意深”为思路，避开生僻字，兼顾音律与书写美感。

### 方案一：清和
- 名字：清和
- 字义拆解：“清”指澄澈、明净；“和”指温润、和谐。
- 寓意解释：取“天气清和”之意，气质干净温和，做事有条理而不张扬。
- 适用场景：适合偏好书卷气、家教温和的家庭。

### 方案二：砚舟
- 名字：砚舟
- 字义拆解：“砚”为文房四宝之一，象征读书治学；“舟”取行舟万里之意。
- 寓意解释：腹有诗书，又肯远行，兼得沉静与进取。
- 适用场景：适合重视学业、希望孩子格局开阔的家庭。

### 方案三：亦铮
- 名字：亦铮
- 字义拆解：“亦”为文言虚词，语气从容；“铮”指金石之声，喻刚正。
- 寓意解释：外表温和而从内有骨，寓意坚韧、有原则。
- 适用场景：适合希望孩子性格刚柔并济的家庭。

> 以上为 AI 生成建议，仅供参考。`;

const server = http.createServer(async (req, res) => {
  if (!req.url.includes('/chat/completions')) {
    res.writeHead(404);
    return res.end('not found');
  }
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive'
  });

  // 按 8 个字符切片，模拟真实模型逐字吐字
  const pieces = SAMPLE.match(/[\s\S]{1,8}/g) || [];
  let i = 0;
  const timer = setInterval(() => {
    if (i >= pieces.length) {
      clearInterval(timer);
      res.write('data: [DONE]\n\n');
      return res.end();
    }
    const payload = {
      id: 'chatcmpl-mock',
      object: 'chat.completion.chunk',
      model: body.model || 'mock-model',
      choices: [{ index: 0, delta: { content: pieces[i++] }, finish_reason: null }]
    };
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  }, 8);

  req.on('close', () => clearInterval(timer));
});

server.listen(PORT, () => console.log(`mock LLM: http://127.0.0.1:${PORT}/v1/chat/completions`));
