import { useState } from 'react';
import { apiFetch } from '../api/request';

interface NodeInput {
  node_type: string;
  node_name: string;
  provider: string | null;
}

const NODE_TYPES = [
  { value: 'placeholder', label: '占位节点' },
  { value: 'source', label: '数据源节点' },
];

const PROVIDERS = [
  { value: '', label: '未指定' },
  { value: 'placeholder', label: '示意数据源' },
  { value: 'akshare', label: 'AkShare 东财' },
  { value: 'akshare_sina', label: 'AkShare 新浪' },
];

const TRIGGERS = [
  { value: 'manual', label: '手动' },
  { value: 'schedule', label: '定时' },
  { value: 'subscription', label: '订阅变更' },
];

const emptyNode = (): NodeInput => ({
  node_type: 'placeholder',
  node_name: '占位节点',
  provider: null,
});

export default function WorkflowEditor({ onSaved }: { onSaved: () => void }) {
  const [name, setName] = useState('');
  const [trigger, setTrigger] = useState('manual');
  const [nodes, setNodes] = useState<NodeInput[]>([emptyNode()]);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const updateNode = (index: number, patch: Partial<NodeInput>) => {
    setNodes((prev) => prev.map((node, i) => (i === index ? { ...node, ...patch } : node)));
  };

  const save = async () => {
    if (!name.trim()) {
      setMessage('流程名不能为空');
      return;
    }
    setSaving(true);
    setMessage('正在保存…');
    try {
      const res = await apiFetch<{ id: number; name: string }>('/collection/workflows', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          trigger_type: trigger,
          nodes: nodes.map((node) => ({
            node_type: node.node_type,
            node_name: node.node_name.trim() || '未命名节点',
            ...(node.node_type === 'source' && node.provider ? { provider: node.provider } : {}),
          })),
        }),
      });
      setMessage(`已保存流程：${res.name}（编号 ${res.id}）`);
      setName('');
      setTrigger('manual');
      setNodes([emptyNode()]);
      onSaved();
    } catch (err: unknown) {
      setMessage(`保存失败：${err instanceof Error ? err.message : '请求失败'}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="glass-panel p-5 md:p-7">
      <h2 className="section-subtitle">新建流程</h2>
      <p className="mt-2 text-[13px] text-ink-sub">流程定义存成数据；节点只写类型和参数，不写代码。</p>
      <div className="mt-5 space-y-4">
        <label className="block">
          <span className="text-[13px] text-ink-sub">流程名</span>
          <input
            className="field-input mt-1"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="示意流程名"
          />
        </label>
        <label className="block">
          <span className="text-[13px] text-ink-sub">触发方式</span>
          <select className="field-input mt-1" value={trigger} onChange={(e) => setTrigger(e.target.value)}>
            {TRIGGERS.map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
            ))}
          </select>
        </label>
        <div>
          <span className="text-[13px] text-ink-sub">节点</span>
          <div className="mt-2 space-y-3">
            {nodes.map((node, index) => (
              <div key={index} className="rounded-panel border border-line p-4">
                <div className="flex flex-wrap gap-3">
                  <select
                    className="field-input w-[160px]"
                    value={node.node_type}
                    onChange={(e) => updateNode(index, { node_type: e.target.value, provider: null })}
                  >
                    {NODE_TYPES.map((item) => (
                      <option key={item.value} value={item.value}>{item.label}</option>
                    ))}
                  </select>
                  <input
                    className="field-input flex-1"
                    value={node.node_name}
                    onChange={(e) => updateNode(index, { node_name: e.target.value })}
                    placeholder="节点名"
                  />
                  {node.node_type === 'source' && (
                    <select
                      className="field-input w-[180px]"
                      value={node.provider ?? ''}
                      onChange={(e) => updateNode(index, { provider: e.target.value || null })}
                    >
                      {PROVIDERS.map((item) => (
                        <option key={item.value} value={item.value}>{item.label}</option>
                      ))}
                    </select>
                  )}
                  {nodes.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setNodes((prev) => prev.filter((_, i) => i !== index))}
                      className="ghost-button"
                    >
                      删除
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setNodes((prev) => [...prev, emptyNode()])}
            className="ghost-button mt-3"
          >
            添加节点
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => void save()} disabled={saving} className="primary-button">
            保存流程
          </button>
          {message && <span className="text-[13px] text-ink-sub">{message}</span>}
        </div>
      </div>
    </section>
  );
}
