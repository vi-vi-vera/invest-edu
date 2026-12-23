import { ArrowRight, BookOpen, CalendarDays } from 'lucide-react';
import { Link } from 'react-router-dom';

const STAGES = [
  { name: '认知', state: 'done' },
  { name: '规则', state: 'active' },
  { name: '模拟', state: 'todo' },
  { name: '小额实盘', state: 'todo' },
  { name: '纪律', state: 'todo' },
];

const STATE_STYLE: Record<string, string> = {
  done: 'bg-brand-teal border-brand-teal',
  active: 'bg-brand-amber border-brand-amber',
  todo: 'bg-white border-line',
};

export default function HomePage() {
  return (
    <div className="animate-fade-up space-y-10">
      <section>
        <h1 className="section-title">学习路径</h1>
        <p className="body-text mt-3">按「认知 → 规则 → 模拟 → 小额实盘 → 纪律」一步步走完，每完成一节就留下进度。</p>
        <div className="glass-panel mt-8 p-6 md:p-8">
          <div className="flex items-center justify-between gap-1">
            {STAGES.map((stage, index) => (
              <div key={stage.name} className="flex flex-1 items-center gap-2 last:flex-none">
                <div className="flex flex-col items-center gap-2">
                  <span className={`h-5 w-5 rounded-full border-2 ${STATE_STYLE[stage.state]}`} />
                  <span className="whitespace-nowrap text-[13px] text-ink-main">{stage.name}</span>
                </div>
                {index < STAGES.length - 1 && <span className="mb-6 h-0.5 flex-1 bg-line" />}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="grid gap-6 md:grid-cols-2">
        <article className="glass-panel flex flex-col justify-between p-6 md:p-8">
          <div>
            <span className="inline-flex items-center gap-2 text-[13px] font-medium text-brand-mid">
              <BookOpen size={15} aria-hidden /> 断点续学（8.2）
            </span>
            <h2 className="section-subtitle mt-4">继续学习</h2>
            <p className="body-text mt-2">从上次停下的那一步开始，一步一屏，每屏只讲清一条规则。</p>
          </div>
          <Link to="/course" className="primary-button mt-8 self-start no-underline">
            开始学习 <ArrowRight size={17} aria-hidden />
          </Link>
        </article>

        <article className="glass-panel p-6 md:p-8">
          <span className="inline-flex items-center gap-2 text-[13px] font-medium text-brand-mid">
            <CalendarDays size={15} aria-hidden /> 当日数据摘要（8.2）
          </span>
          <h2 className="section-subtitle mt-4">每日采集后更新</h2>
          <p className="body-text mt-2">每个数字都带来源、采集时间与口径；缺失就明说缺失，不补估算值。</p>
          <Link
            to="/data"
            className="ghost-button mt-6 inline-flex no-underline"
          >
            查看数据页
          </Link>
        </article>
      </section>

      <section className="rounded-panel border border-line bg-surface-soft/70 px-6 py-5 text-[14px] leading-7 text-ink-sub">
        今日动作：学一节课程，再看一个指标口径。这里不展示收益承诺，也不提供一键下单。
      </section>
    </div>
  );
}
