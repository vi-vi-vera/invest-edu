import { useEffect, useState } from 'react';
import { apiFetch } from '../api/request';
import EnabledSwitch from './EnabledSwitch';

interface NodeInput {
  node_type: string;
  node_name: string;
  provider: string | null;
  paramText: string;
  symbolsText: string;
}

export interface EditingWorkflow {
  id: number;
  name: string;
  definition_json: string;
  trigger_type: string;
  enabled: number;
}

const NODE_TYPES = [
  { value: 'placeholder', label: '占位节点' },
  { value: 'source', label: '数据源节点' },
  { value: 'summary', label: '总结汇总节点' },
];

const PROVIDERS = [
  { value: '', label: '未指定' },
  { value: 'placeholder', label: '示意数据源' },
  { value: 'akshare_tx', label: 'AkShare 腾讯' },
  { value: 'akshare_sina', label: 'AkShare 新浪' },
  { value: 'akshare', label: 'AkShare 东财' },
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
  paramText: '{}',
  symbolsText: '',
});

function nodesFromDefinition(definition: string): NodeInput[] {
  try {
    const parsed = JSON.parse(definition) as { nodes?: unknown };
    if (!Array.isArray(parsed.nodes) || parsed.nodes.length === 0) return [emptyNode()];
    return parsed.nodes.map((raw) => {
      const node = raw as Record<string, unknown>;
      const { node_type, node_name, provider, ...rest } = node;
      const extra: Record<string, unknown> = { ...rest };
      const symbols = extra.symbols;
      const symbolsText = Array.isArray(symbols)
        ? symbols.map((item) => String(item)).join(', ')
        : typeof extra.symbol === 'string' ? extra.symbol : '';
      delete extra.symbols;
      delete extra.symbol;
      return {
        node_type: typeof node_type === 'string' ? node_type : 'placeholder',
        node_name: typeof node_name === 'string' ? node_name : '未命名节点',
        provider: typeof provider === 'string' ? provider : null,
        symbolsText,
        paramText: JSON.stringify(extra, null, 2),
      };
    });
  } catch {
    return [emptyNode()];
  }
}

export default function WorkflowEditor({ editing = null, onSaved, onDone }: {
  editing?: EditingWorkflow | null;
  onSaved: () => void;
  onDone?: () => void;
}) {
  const [name, setName] = useState('');
  const [trigger, setTrigger] = useState('manual');
  const [enabled, setEnabled] = useState(1);
  const [nodes, setNodes] = useState<NodeInput[]>([emptyNode()]);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editing) {
      setName(editing.name);
      setTrigger(editing.trigger_type);
      setEnabled(editing.enabled);
      setNodes(nodesFromDefinition(editing.definition_json));
    } else {
      setName('');
      setTrigger('manual');
      setEnabled(1);
      setNodes([emptyNode()]);
    }
    setMessage('');
  }, [editing]);

  const updateNode = (index: number, patch: Partial<NodeInput>) => {
    setNodes((prev) => prev.map((node, i) => (i === index ? { ...node, ...patch } : node)));
  };

  const save = async () => {
    if (!name.trim()) {
      setMessage('流程名不能为空');
      return;
    }
    const parsedNodes: Record<string, unknown>[] = [];
    for (const [index, node] of nodes.entries()) {
      let extra: Record<string, unknown>;
      try {
        extra = JSON.parse(node.paramText || '{}') as Record<string, unknown>;
      } catch {
        setMessage(`节点 ${index + 1} 的参数不是合法 JSON`);
        return;
      }
      if (extra === null || typeof extra !== 'object' || Array.isArray(extra)) {
        setMessage(`节点 ${index + 1} 的参数必须是 JSON 对象`);
        return;
      }
      delete extra.node_type;
      delete extra.node_name;
      delete extra.provider;
      delete extra.symbol;
      delete extra.symbols;
      if (node.node_type === 'source') {
        const codes = node.symbolsText.split(/[,，\s]+/).map((item) => item.trim()).filter(Boolean);
        if (codes.length === 0) {
          setMessage(`节点 ${index + 1} 需要填股票代码`);
          return;
        }
        extra.symbols = codes;
      }
      parsedNodes.push({
        ...extra,
        node_type: node.node_type,
        node_name: node.node_name.trim() || '未命名节点',
        ...(node.node_type === 'source' && node.provider ? { provider: node.provider } : {}),
      });
    }
    setSaving(true);
    setMessage('正在保存…');
    try {
      const res = await apiFetch<{ id: number; name: string }>(
        editing ? `/collection/workflows/${editing.id}` : '/collection/workflows',
        {
          method: editing ? 'PUT' : 'POST',
          body: JSON.stringify({
            name: name.trim(),
            trigger_type: trigger,
            nodes: parsedNodes,
            ...(editing ? { enabled } : {}),
          }),
        },
      );
      setMessage(`${editing ? '已更新' : '已保存'}流程：${res.name}（编号 ${res.id}）`);
      if (!editing) {
        setName('');
        setTrigger('manual');
        setEnabled(1);
        setNodes([emptyNode()]);
      }
      onSaved();
    } catch (err: unknown) {
      setMessage(`保存失败：${err instanceof Error ? err.message : '请求失败'}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="glass-panel p-5 md:p-7">
      <h2 className="section-subtitle">{editing ? `编辑流程（编号 ${editing.id}）` : '新建流程'}</h2>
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
        {editing && (
          <div className="flex flex-wrap items-center gap-3 rounded-panel border border-line bg-white px-4 py-3">
            <span className="text-[13px] text-ink-sub">启用状态</span>
            <EnabledSwitch
              enabled={enabled}
              label="启用状态"
              onChange={() => setEnabled(enabled === 1 ? 0 : 1)}
            />
            <span className="text-[13px] text-brand-mid">{enabled === 1 ? '启用' : '停用'}</span>
          </div>
        )}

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

                {node.node_type === 'source' && (
                  <label className="mt-3 block">
                    <span className="text-[13px] text-ink-sub">股票代码（多个用逗号分隔）</span>
                    <input
                      className="field-input mt-1"
                      value={node.symbolsText}
                      onChange={(e) => updateNode(index, { symbolsText: e.target.value })}
                      placeholder="000001, 600519"
                    />
                  </label>
                )}

                <label className="mt-3 block">
                  <span className="text-[13px] text-ink-sub">节点参数（JSON 对象，不含节点名、类型与股票代码）</span>
                  <textarea
                    className="field-input mt-1 min-h-[72px] font-mono text-[12px]"
                    value={node.paramText}
                    onChange={(e) => updateNode(index, { paramText: e.target.value })}
                    spellCheck={false}
                  />
                </label>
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
          {editing && onDone && (
            <button type="button" onClick={onDone} className="ghost-button">取消编辑</button>
          )}
          {message && <span className="text-[13px] text-ink-sub">{message}</span>}
        </div>
      </div>
    </section>
  );
}
