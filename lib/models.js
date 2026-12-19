// modelConfigMap：把各家模型的「接口地址 / 密钥 / 模型名」集中放一张表
// 后端只写一段调用逻辑，循环读这张表，不用为每个模型写一套请求代码
// 说明：四家平台都提供 OpenAI 兼容网关，入参 messages + stream:true、SSE 分片、delta.content、Authorization 头格式完全对齐

export const modelConfigMap = {
  doubao: {
    label: '豆包（火山方舟）',
    baseURL: process.env.DOUBAO_BASE_URL || 'https://ark.cn-beijing.volces.com/api/v1',
    apiKey: process.env.DOUBAO_API_KEY || '',
    // 火山方舟一般填「推理接入点 ID」或模型 ID，按控制台实际填
    model: process.env.DOUBAO_MODEL || 'doubao-seed-1-6-250615'
  },
  deepseek: {
    label: 'DeepSeek',
    baseURL: process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com/v1',
    apiKey: process.env.DEEPSEEK_API_KEY || '',
    model: process.env.DEEPSEEK_MODEL || 'deepseek-chat'
  },
  qwen: {
    label: '通义千问（DashScope）',
    baseURL: process.env.QWEN_BASE_URL || 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    apiKey: process.env.QWEN_API_KEY || '',
    model: process.env.QWEN_MODEL || 'qwen-plus'
  },
  kimi: {
    label: 'Kimi（月之暗面）',
    baseURL: process.env.KIMI_BASE_URL || 'https://api.moonshot.cn/v1',
    apiKey: process.env.KIMI_API_KEY || '',
    model: process.env.KIMI_MODEL || 'moonshot-v1-8k'
  }
};

// 给前端下拉框用的列表（不暴露密钥）
export const modelList = Object.entries(modelConfigMap).map(([key, cfg]) => ({
  key,
  label: cfg.label
}));

export function getModelConfig(key) {
  return modelConfigMap[key];
}
