import { useCallback, useEffect, useState } from 'react';
import { ChevronDown, Database } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Link } from 'react-router-dom';
import { apiFetch } from '../api/request';
import { ASSISTANT_ASK_EVENT, type AssistantAskDetail } from '../constants/assistant';

interface Quote {
  id: number;
  code: string;
  trade_date: string;
  open: number | null;
  high: number | null;
  low: number | null;
  close: number | null;
  volume: number | null;
  amount: number | null;
  source: string;
  collected_at: string;
  caliber: string;
}

interface RunInfo {
  id: number;
  status: string;
  started_at: string;
  finished_at: string | null;
  failure_reason: string | null;
}

interface QuoteResponse {
  codes: string[];
  code: string | null;
  quotes: Quote[];
  updated_at: string | null;
  last_run: RunInfo | null;
}

const METRICS = [
  { name: '收盘价（示意）', key: 'close' as const },
  { name: '成交量（示意）', key: 'volume' as const },
  { name: '成交额（示意）', key: 'amount' as const },
];

function formatValue(value: number | null): string {
  if (value == null) return '暂无数据';
  return value.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
}

const ASK_QUESTION = '这个指标什么意思、什么行业不适用';

function askAssistant() {
  window.dispatchEvent(
    new CustomEvent<AssistantAskDetail>(ASSISTANT_ASK_EVENT, {
      detail: { question: ASK_QUESTION },
    }),
  );
}


export default function DataPage() {
  const [codes, setCodes] = useState<string[]>([]);
  const [selectedCode, setSelectedCode] = useState('');
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [lastRun, setLastRun] = useState<RunInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch<QuoteResponse>(
        selectedCode
          ? `/data/quotes?code=${encodeURIComponent(selectedCode)}`
          : '/data/quotes',
      );
      setCodes(data.codes);
      setSelectedCode(data.code ?? '');
      setQuotes(data.quotes);
      setUpdatedAt(data.updated_at);
      setLastRun(data.last_run);

    } catch {
      setError('数据加载失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  }, [selectedCode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const latest = quotes.length > 0 ? quotes[quotes.length - 1] : null;
  const hasData = quotes.length > 0;
  const runFailed = lastRun !== null && lastRun.status !== 'success';
  const missingReason = `自有库该标的暂无采集记录（${updatedAt ? `截至 ${updatedAt}` : '暂无采集运行记录'}）；不补估算值。`;


  return (
    <div className="animate-fade-up space-y-8">
      <section>
        <h1 className="section-title">数据</h1>
        <p className="body-text mt-3">每日采集后展示历史与当日数据；每个数字都能展开来源、采集时间与口径（8.4）。</p>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <label className="relative">
          <span className="sr-only">切换标的或指数</span>
          <select
            value={selectedCode}
            onChange={(event) => setSelectedCode(event.target.value)}
            disabled={codes.length === 0}
            className="field-input w-[220px] cursor-pointer appearance-none pr-10 disabled:opacity-50"
          >
            {codes.length === 0 ? (
              <option value="">暂无可选标的</option>
            ) : (
              codes.map((code) => (
                <option key={code} value={code}>{code}</option>
              ))
            )}
          </select>
          <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-sub" aria-hidden />
        </label>

        <span className="inline-flex items-center gap-2 text-[13px] text-ink-sub">
          <Database size={15} aria-hidden /> 数据更新：{updatedAt ?? '暂无采集运行记录'}
        </span>
        <span className="text-[13px] text-ink-sub">
          最近采集：{lastRun ? (lastRun.status === 'success' ? '成功' : `失败（${lastRun.status}）`) : '暂无运行记录'}
        </span>
      </div>

      {error && <p className="text-[13px] text-state-error">{error}</p>}
      {loading && <p className="text-[16px] text-ink-sub">正在加载数据…</p>}
      {runFailed && lastRun && (
        <div className="rounded-panel border border-state-error bg-white p-4 text-[13px] leading-6 text-ink-sub">
          <p className="font-medium text-state-error">采集失败</p>
          <p className="mt-1">
            来源：{latest?.source ?? '自有库'} · 采集状态：{lastRun.status} · 原因：{lastRun.failure_reason ?? '未记录原因'}
          </p>
          <Link to="/data/collection" className="ghost-button mt-3 inline-flex">前往采集流程重试</Link>
        </div>
      )}


      <section className="glass-panel p-5 md:p-7">
        <h2 className="section-subtitle">历史收盘价曲线</h2>
        {hasData ? (
          <>
            <div className="mt-5 h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={quotes} margin={{ top: 24, right: 16, bottom: 8, left: 8 }}>
                  <CartesianGrid stroke="#D6E3E9" strokeDasharray="4 4" vertical={false} />
                  <XAxis
                    dataKey="trade_date"
                    tickFormatter={(value: string) => `${value.slice(4, 6)}-${value.slice(6, 8)}`}
                    tick={{ fontSize: 12, fill: '#5A6B78' }}
                    stroke="#D6E3E9"
                    minTickGap={24}
                  />
                  <YAxis
                    domain={['auto', 'auto']}
                    tickFormatter={(value: number) => formatValue(value)}
                    tick={{ fontSize: 12, fill: '#5A6B78' }}
                    stroke="#D6E3E9"
                    width={52}
                    label={{ value: '元', position: 'top', offset: 10, style: { fontSize: 12, fill: '#5A6B78' } }}
                  />
                  <Tooltip
                    formatter={(value: number | string) => [typeof value === 'number' ? `${formatValue(value)} 元` : String(value), '收盘价']}
                    labelFormatter={(label) => `交易日 ${label}`}
                    contentStyle={{ borderRadius: 12, border: '1px solid #D6E3E9', fontSize: 13 }}
                  />
                  <Line type="monotone" dataKey="close" stroke="#2FA6A0" strokeWidth={2.5} dot={{ r: 3, fill: '#2FA6A0' }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-2 text-[13px] text-ink-sub">
              横轴为交易日、纵轴为收盘价（元/股）；曲线取自自有库历史收盘价，共 {quotes.length} 条记录；仅作信息汇总，不构成投资建议。
            </p>
          </>
        ) : (
          <div className="mt-5 flex h-[220px] w-full flex-col items-center justify-center rounded-panel border border-state-warn bg-white px-6 text-center">
            <p className="text-[15px] font-medium text-state-warn">暂无数据</p>
            <p className="mt-2 text-[13px] leading-6 text-ink-sub">{missingReason}</p>
          </div>
        )}
      </section>


      <section className="grid gap-5 md:grid-cols-3">
        {METRICS.map((metric, index) => (
          <article key={metric.key} className="glass-panel p-6">
            <span className="text-[14px] text-ink-main">{metric.name}</span>
            <p className={`mt-3 text-[28px] font-semibold ${latest ? 'text-brand-deep' : 'text-state-warn'}`}>
              {latest ? formatValue(latest[metric.key]) : '暂无数据'}
            </p>
            <button
              type="button"
              onClick={() => setExpanded(expanded === index ? null : index)}
              className="mt-4 cursor-pointer text-[14px] font-medium text-brand-mid underline-offset-4 hover:underline"
            >
              {expanded === index ? '收起口径' : '展开口径'}
            </button>
            {expanded === index && (
              <p className="mt-3 text-[13px] leading-6 text-ink-sub">
                {latest
                  ? `来源：${latest.source} / 采集时间：${latest.collected_at} / 复权口径：${latest.caliber}`
                  : `暂无数据：${missingReason}`}
              </p>
            )}
          </article>
        ))}
      </section>

      <button
        type="button"
        onClick={askAssistant}
        className="ghost-button cursor-pointer"
      >
        唤起助教：这个指标什么意思、什么行业不适用
      </button>
      <p className="text-[13px] text-ink-sub">看不懂某个口径，点上方按钮或右下角悬浮入口唤起投教助教；本页不提供买卖时机或具体标的结论。</p>
      <Link to="/data/collection" className="ghost-button inline-flex">采集流程</Link>

    </div>
  );
}
