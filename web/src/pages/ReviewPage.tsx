import { useCallback, useEffect, useState } from 'react';
import { ClipboardList, History } from 'lucide-react';
import { apiFetch } from '../api/request';

interface ReviewOutput {
  id: number;
  level: number;
  output_type: string;
  content: string;
  related_target: string | null;
  created_at: string;
  reviewed: number;
}

interface StepInfo {
  step_id: number;
  total: number;
  completed: number;
}

const LEVELS = [
  { type: '账户与权限清单', hint: '账户层：核对账户与权限清单' },
  { type: '自选池 + 关注理由', hint: '信息层：自选池与每只一句话关注理由' },
  { type: '交易计划（含不买条件）', hint: '决策层：一页交易计划，含不买条件' },
  { type: '委托记录', hint: '执行层：委托记录' },
  { type: '复盘结论', hint: '复盘层：回看记录后的结论' },
];

const TRACES = [
  { time: '会话时间', question: '问题记录', type: '方法论讲解', source: '课程 / 数据页 / 已核对内容' },
  { time: '会话时间', question: '问题记录', type: '数据口径解释', source: '课程 / 数据页 / 已核对内容' },
];

export default function ReviewPage() {
  const [outputs, setOutputs] = useState<ReviewOutput[]>([]);
  const [progress, setProgress] = useState<StepInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [activeLevel, setActiveLevel] = useState(1);
  const [content, setContent] = useState('');
  const [relatedTarget, setRelatedTarget] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [list, step] = await Promise.all([
        apiFetch<ReviewOutput[]>('/review/outputs'),
        apiFetch<StepInfo>('/course/step'),
      ]);
      setOutputs(list);
      setProgress(step);
    } catch {
      setError('复盘数据加载失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const save = async () => {
    if (!content.trim()) return;
    setPending(true);
    setError('');
    try {
      await apiFetch('/review/outputs', {
        method: 'POST',
        body: JSON.stringify({
          level: activeLevel,
          output_type: LEVELS[activeLevel - 1].type,
          content: content.trim(),
          related_target: activeLevel === 2 ? (relatedTarget.trim() || null) : null,
        }),
      });
      setContent('');
      setRelatedTarget('');
      await loadData();
    } catch {
      setError('保存失败，请稍后重试');
    } finally {
      setPending(false);
    }
  };

  const markReviewed = async (id: number) => {
    setPending(true);
    try {
      await apiFetch(`/review/outputs/${id}/reviewed`, { method: 'POST' });
      setOutputs((current) =>
        current.map((item) => (item.id === id ? { ...item, reviewed: 1 } : item)),
      );
    } catch {
      setError('标记失败，请稍后重试');
    } finally {
      setPending(false);
    }
  };

  const percent = progress
    ? progress.completed === 1
      ? 100
      : (progress.step_id / progress.total) * 100
    : 0;

  return (
    <div className="animate-fade-up space-y-8">
      <section>
        <h1 className="section-title">我的与复盘</h1>
        <p className="body-text mt-3">进度、五层输出物与问答留痕都可回看，按登录账号分别保存（8.6）。</p>
      </section>

      {error && <p className="text-[13px] text-state-error">{error}</p>}
      {loading && !progress && outputs.length === 0 && (
        <p className="text-[16px] text-ink-sub">正在加载复盘数据…</p>
      )}

      <section className="glass-panel p-6 md:p-8">
        <h2 className="section-subtitle">学习进度</h2>
        <div className="mt-5 h-2.5 w-full overflow-hidden rounded-full bg-surface-soft">
          <div
            className="h-full rounded-full bg-brand-teal transition-all duration-300"
            style={{ width: `${percent}%` }}
          />
        </div>
        <p className="mt-3 text-[13px] text-ink-sub">
          {progress
            ? progress.completed === 1
              ? '课程已完成，可回看五层输出物。'
              : `第 ${progress.step_id} 步 / 共 ${progress.total} 步，进度留存后可断点续学。`
            : '暂无进度数据。'}
        </p>
      </section>

      <section className="grid gap-6 md:grid-cols-2">
        <article className="glass-panel p-6 md:p-8">
          <span className="inline-flex items-center gap-2 text-[13px] font-medium text-brand-mid">
            <ClipboardList size={15} aria-hidden /> 五层输出物清单
          </span>
          <ul className="mt-5 space-y-3">
            {LEVELS.map((level, index) => {
              const latest = outputs.find((item) => item.level === index + 1);
              return (
                <li key={level.type} className="rounded-xl border border-line bg-white px-4 py-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-soft text-[12px] text-brand-mid">
                      {index + 1}
                    </span>
                    <span className="text-[15px] font-medium text-ink-main">{level.type}</span>
                  </div>
                  <p className="mt-2 text-[13px] text-ink-sub">{level.hint}</p>
                  {latest ? (
                    <div className="mt-3 rounded-lg bg-surface-soft px-3 py-2">
                      <p className="text-[14px] leading-6 text-ink-main">{latest.content}</p>
                      <p className="mt-1 text-[12px] text-ink-sub">
                        {latest.related_target ? `关联标的：${latest.related_target} · ` : ''}
                        {latest.created_at} · {latest.reviewed === 1 ? '已回看' : '未回看'}
                      </p>
                      {latest.reviewed === 0 && (
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => markReviewed(latest.id)}
                          className="ghost-button mt-2 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          标记已回看
                        </button>
                      )}
                    </div>
                  ) : (
                    <p className="mt-3 text-[13px] text-ink-sub">暂无记录</p>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="mt-6 border-t border-line pt-5">
            <h3 className="section-subtitle">填写输出物</h3>
            <label className="mt-4 block text-[14px] font-medium text-ink-main">
              层级
              <select
                value={activeLevel}
                onChange={(event) => setActiveLevel(Number(event.target.value))}
                className="field-input mt-2 cursor-pointer"
              >
                {LEVELS.map((level, index) => (
                  <option key={level.type} value={index + 1}>
                    {index + 1} · {level.type}
                  </option>
                ))}
              </select>
            </label>
            <label className="mt-4 block text-[14px] font-medium text-ink-main">
              内容
              <textarea
                value={content}
                onChange={(event) => setContent(event.target.value)}
                placeholder="写下这一层的输出物"
                className="field-input mt-2 min-h-[96px]"
              />
            </label>
            {activeLevel === 2 && (
              <label className="mt-4 block text-[14px] font-medium text-ink-main">
                关联标的（仅自选池记录）
                <input
                  type="text"
                  value={relatedTarget}
                  onChange={(event) => setRelatedTarget(event.target.value)}
                  placeholder="自选池记录对应的标的"
                  className="field-input mt-2"
                />
              </label>
            )}
            <button
              type="button"
              disabled={pending || !content.trim()}
              onClick={save}
              className="primary-button mt-5 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pending ? '保存中…' : '保存'}
            </button>
          </div>
        </article>

        <article className="glass-panel p-6 md:p-8">
          <span className="inline-flex items-center gap-2 text-[13px] font-medium text-brand-mid">
            <History size={15} aria-hidden /> 问答留痕列表
          </span>
          <div className="mt-5 overflow-hidden rounded-xl border border-line">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-surface-soft text-ink-sub">
                <tr>
                  <th className="px-3 py-2 font-medium">时间</th>
                  <th className="px-3 py-2 font-medium">问题</th>
                  <th className="px-3 py-2 font-medium">回答类型</th>
                </tr>
              </thead>
              <tbody>
                {TRACES.map((trace, index) => (
                  <tr key={index} className="border-t border-line bg-white text-ink-main">
                    <td className="px-3 py-3">{trace.time}</td>
                    <td className="px-3 py-3">{trace.question}</td>
                    <td className="px-3 py-3">{trace.type}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[13px] leading-6 text-ink-sub">
            每条留痕带引用出处：{TRACES[0].source}；内容由 AI 生成时会显式标注。留痕展示待 M4 助教接入。
          </p>
        </article>
      </section>

      <p className="text-[13px] text-ink-sub">这里没有一键下单，也不展示收益类承诺。</p>
    </div>
  );
}
