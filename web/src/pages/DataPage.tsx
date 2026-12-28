import { useState } from 'react';
import { ChevronDown, Database } from 'lucide-react';
import { Line, LineChart, ResponsiveContainer, Tooltip } from 'recharts';
import { Link } from 'react-router-dom';


const SHAPE = [
  { step: 1, value: 12 },
  { step: 2, value: 14 },
  { step: 3, value: 13 },
  { step: 4, value: 17 },
  { step: 5, value: 16 },
  { step: 6, value: 19 },
  { step: 7, value: 18 },
  { step: 8, value: 21 },
];

const METRICS = [
  { name: '指标名称（示意）', wireframe: '口径展开' },
  { name: '指标名称（示意）', wireframe: '口径展开' },
  { name: '指标名称（示意）', wireframe: '口径展开' },
];

export default function DataPage() {
  const [scope, setScope] = useState('标的 / 指数切换');
  const [expanded, setExpanded] = useState<number | null>(null);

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
            value={scope}
            onChange={(event) => setScope(event.target.value)}
            className="field-input w-[220px] cursor-pointer appearance-none pr-10"
          >
            <option>标的 / 指数切换</option>
            <option>课程示例数据</option>
            <option>已核对内容</option>
          </select>
          <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-sub" aria-hidden />
        </label>
        <span className="inline-flex items-center gap-2 text-[13px] text-ink-sub">
          <Database size={15} aria-hidden /> 数据更新：每日采集后更新
        </span>
      </div>

      <section className="glass-panel p-5 md:p-7">
        <h2 className="section-subtitle">曲线区（示意）</h2>
        <div className="mt-5 h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={SHAPE}>
              <Tooltip content={() => null} />
              <Line type="monotone" dataKey="value" stroke="#2FA6A0" strokeWidth={2.5} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-2 text-[13px] text-ink-sub">走势仅作界面示意，不带具体数值；真实数值由数据层按口径提供。</p>
      </section>

      <section className="grid gap-5 md:grid-cols-3">
        {METRICS.map((metric, index) => (
          <article key={index} className="glass-panel p-6">
            <span className="text-[14px] text-ink-main">{metric.name}</span>
            <p className="mt-3 text-[28px] font-semibold text-brand-deep">— —</p>
            <button
              type="button"
              onClick={() => setExpanded(expanded === index ? null : index)}
              className="mt-4 cursor-pointer text-[14px] font-medium text-brand-mid underline-offset-4 hover:underline"
            >
              {expanded === index ? '收起口径' : metric.wireframe}
            </button>
            {expanded === index && (
              <p className="mt-3 text-[13px] leading-6 text-ink-sub">
                来源：自有库 / 采集时间：交易日收盘后 / 复权口径：待数据层写入；缺失日显示「暂无数据」并说明原因。
              </p>
            )}
          </article>
        ))}
      </section>

      <p className="text-[13px] text-ink-sub">看不懂某个口径，点右下角悬浮入口唤起投教助教；本页不提供买卖时机或具体标的结论。</p>
      <Link to="/data/collection" className="ghost-button inline-flex">采集流程</Link>

    </div>
  );
}
