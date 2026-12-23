import { ClipboardList, History } from 'lucide-react';

const OUTPUTS = [
  '我学到的规则',
  '我看到的口径',
  '我问过的问题',
  '我做过的小结',
  '下一次要练什么',
];

const TRACES = [
  { time: '会话时间', question: '问题记录', type: '方法论讲解', source: '课程 / 数据页 / 已核对内容' },
  { time: '会话时间', question: '问题记录', type: '数据口径解释', source: '课程 / 数据页 / 已核对内容' },
];

export default function ReviewPage() {
  return (
    <div className="animate-fade-up space-y-8">
      <section>
        <h1 className="section-title">我的与复盘</h1>
        <p className="body-text mt-3">进度、五层输出物与问答留痕都可回看，按登录账号分别保存（8.6）。</p>
      </section>

      <section className="glass-panel p-6 md:p-8">
        <h2 className="section-subtitle">学习进度</h2>
        <div className="mt-5 h-2.5 w-full overflow-hidden rounded-full bg-surface-soft">
          <div className="h-full w-2/5 rounded-full bg-brand-teal transition-all duration-300" />
        </div>
        <p className="mt-3 text-[13px] text-ink-sub">当前处于「规则」阶段，进度留存后可断点续学。</p>
      </section>

      <section className="grid gap-6 md:grid-cols-2">
        <article className="glass-panel p-6 md:p-8">
          <span className="inline-flex items-center gap-2 text-[13px] font-medium text-brand-mid">
            <ClipboardList size={15} aria-hidden /> 五层输出物清单
          </span>
          <ul className="mt-5 space-y-3">
            {OUTPUTS.map((item, index) => (
              <li key={item} className="flex items-center gap-3 rounded-xl border border-line bg-white px-4 py-3 text-[15px] text-ink-main">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-soft text-[12px] text-brand-mid">
                  {index + 1}
                </span>
                {item}
              </li>
            ))}
          </ul>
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
            每条留痕带引用出处：{TRACES[0].source}；内容由 AI 生成时会显式标注。
          </p>
        </article>
      </section>

      <p className="text-[13px] text-ink-sub">这里没有一键下单，也不展示收益类承诺。</p>
    </div>
  );
}
