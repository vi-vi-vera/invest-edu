import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';

const STEPS = ['认识规则', '准备材料', '按顺序操作', '核对结果'];

export default function CoursePage() {
  const [step, setStep] = useState(1);
  const [answer, setAnswer] = useState<'right' | 'wrong' | null>(null);

  return (
    <div className="animate-fade-up space-y-8">
      <section>
        <h1 className="section-title">课程 · 一步一屏</h1>
        <p className="body-text mt-3">每屏只讲一条规则，配一道判断与即时反馈，打勾后才进入下一步（8.3）。</p>
      </section>

      <div className="glass-panel flex flex-wrap items-center gap-3 p-5">
        {STEPS.map((name, index) => (
          <span key={name} className="flex items-center gap-2 text-[14px] text-ink-main">
            <span
              className={`flex h-7 w-7 items-center justify-center rounded-full border ${
                index < step
                  ? 'border-brand-teal bg-brand-teal text-white'
                  : index === step
                    ? 'border-brand-amber bg-brand-amber/10 text-brand-deep'
                    : 'border-line bg-white text-ink-sub'
              }`}
            >
              {index < step ? <Check size={14} aria-hidden /> : index + 1}
            </span>
            {name}
            {index < STEPS.length - 1 && <span className="mx-2 h-px w-8 bg-line" />}
          </span>
        ))}
      </div>

      <section className="grid gap-6 md:grid-cols-[1.6fr_1fr]">
        <article className="glass-panel p-6 md:p-9">
          <span className="text-[13px] font-medium text-brand-mid">第 {step + 1} 步 / 共 {STEPS.length} 步</span>
          <h2 className="mt-4 text-[26px] font-semibold text-ink-main">{STEPS[step]}</h2>
          <p className="body-text mt-5">
            开户流程按真实顺序分步讲解：先弄懂每一步在做什么，再准备对应材料，最后核对结果。教程只描述流程与规则，不推荐任何具体机构或标的。
          </p>
          <div className="mt-6 flex gap-3">
            <button
              type="button"
              onClick={() => { setStep((value) => Math.max(0, value - 1)); setAnswer(null); }}
              disabled={step === 0}
              className="ghost-button cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ArrowLeft size={16} aria-hidden /> 上一步
            </button>
            <button
              type="button"
              onClick={() => { setStep((value) => Math.min(STEPS.length - 1, value + 1)); setAnswer(null); }}
              disabled={step === STEPS.length - 1}
              className="primary-button cursor-pointer"
            >
              下一步 <ArrowRight size={16} aria-hidden />
            </button>
          </div>
        </article>

        <aside className="glass-panel p-6 md:p-8">
          <h3 className="section-subtitle">判断题</h3>
          <p className="body-text mt-3">看懂规则之后，先确认材料顺序，再进入下一步吗？</p>
          <div className="mt-5 flex flex-col gap-3">
            <button
              type="button"
              onClick={() => setAnswer('right')}
              className="ghost-button cursor-pointer justify-start"
            >
              是，先确认顺序
            </button>
            <button
              type="button"
              onClick={() => setAnswer('wrong')}
              className="ghost-button cursor-pointer justify-start"
            >
              直接跳到最后一步
            </button>
          </div>
          {answer && (
            <p className={`mt-5 text-[14px] leading-6 ${answer === 'right' ? 'text-state-ok' : 'text-state-error'}`}>
              {answer === 'right'
                ? '正确：顺序本身就是规则的一部分，跳步容易漏掉前置条件。'
                : '再想想：跳步会漏掉前置条件，按顺序核对才是教程要练的习惯。'}
            </p>
          )}
        </aside>
      </section>

      <p className="text-[13px] text-ink-sub">有不懂的名词，点右下角悬浮入口唤起投教助教，只讲方法论与数据口径。</p>
    </div>
  );
}
