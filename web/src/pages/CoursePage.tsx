import { useState,useCallback,useEffect } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { apiFetch } from '../api/request';

interface CourseInfo {
  course_id: string;
  total: number;
}

interface StepData {
  course_id: string;
  step_id: number;
  total: number;
  body: string;
  question: { text: string; options: string[] };
  source: string;
  completed: number;
}

interface AnswerResult {
  correct: boolean;
  feedback: string;
}

const COURSE_LABELS: Record<string, string> = {
  account_opening: '开户分步教程',
  reading_data: '看数据与做研究',
  investment_basics: '投资入门：财报与估值',
  risk_suitability: '风险测评与适当性',
  financial_statements: '三表与指标口径',
};

export default function CoursePage() {
  const [step, setStep] = useState<StepData | null>(null);
  const [answer, setAnswer] = useState<AnswerResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [courses, setCourses] = useState<CourseInfo[]>([]);
  const [activeCourse, setActiveCourse] = useState('investment_basics');

  const loadSteps= useCallback(async () => {
    setLoading(true);
    setError('');
    setAnswer(null);
    setStep(null);

    try{
      setStep(await apiFetch<StepData>(`/course/step?course_id=${encodeURIComponent(activeCourse)}`))
    }catch{
      setError('课程内容加载失败，请稍后重试');
    }finally{
      setLoading(false);
    }
  }, [activeCourse]);

  useEffect(() => {
    loadSteps();
  }, [loadSteps]);

  useEffect(() => {
    apiFetch<CourseInfo[]>('/course/list')
      .then(setCourses)
      .catch(() => setCourses([]));
  }, []);

  const submitAnswer = async (choice: number) => {
    setPending(true);
    setError('');
    try {
      setAnswer(
        await apiFetch<AnswerResult>('/course/answer', {
          method: 'POST',
          body: JSON.stringify({ choice, course_id: activeCourse }),
        })
      );
    } catch (e) {
      setError('提交答案失败，请稍后重试');
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="animate-fade-up space-y-8">
      <section>
        <h1 className="section-title">课程 · 一步一屏</h1>
        <p className="body-text mt-3">每屏只讲一条规则，配一道判断与即时反馈，打勾后才进入下一步（8.3）。</p>
      </section>

      {courses.length > 0 && (
        <label className="flex flex-wrap items-center gap-3 text-[14px] text-ink-main">
          课程
          <select
            value={activeCourse}
            onChange={(event) => setActiveCourse(event.target.value)}
            className="field-input w-[220px] cursor-pointer"
          >
            {courses.map((course) => (
              <option key={course.course_id} value={course.course_id}>
                {COURSE_LABELS[course.course_id] ?? course.course_id}（{course.total} 步）
              </option>
            ))}
          </select>
        </label>
      )}

      {error && <p className="text-[13px] text-state-error">{error}</p>}
      {loading && !step && <p className="text-[16px] text-ink-sub">正在加载课程…</p>}

      {step && (
        <>
          <div className="glass-panel flex flex-wrap items-center gap-3 p-5">
            {Array.from({ length: step.total }, (_, index) => index + 1).map((no) => (
              <span key={no} className="flex items-center gap-2 text-[14px] text-ink-main">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full border ${
                    no < step.step_id
                      ? 'border-brand-teal bg-brand-teal text-white'
                      : no === step.step_id
                        ? 'border-brand-amber bg-brand-amber/10 text-brand-deep'
                        : 'border-line bg-white text-ink-sub'
                  }`}
                >
                  {no < step.step_id ? <Check size={14} aria-hidden /> : no}
                </span>
                {no < step.total && <span className="mx-2 h-px w-8 bg-line" />}
              </span>
            ))}
          </div>

          <section className="grid gap-6 md:grid-cols-[1.6fr_1fr]">
            <article className="glass-panel p-6 md:p-9">
              <span className="text-[13px] font-medium text-brand-mid">
                第 {step.step_id} 步 / 共 {step.total} 步
              </span>
              <p className="body-text mt-5">{step.body}</p>
              <p className="mt-4 text-[13px] text-ink-sub">内容出处：{step.source}</p>

              {step.completed === 1 ? (
                <p className="mt-6 text-[16px] font-medium text-state-ok">课程已完成</p>
              ) : (
                answer?.correct && (
                  <button
                    type="button"
                    onClick={loadSteps}
                    disabled={loading}
                    className="primary-button mt-6 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {loading ? '加载中…' : '继续下一步'} <ArrowRight size={16} aria-hidden />
                  </button>
                )
              )}
            </article>

            <aside className="glass-panel p-6 md:p-8">
              <h3 className="section-subtitle">判断题</h3>
              <p className="body-text mt-3">{step.question.text}</p>
              <div className="mt-5 flex flex-col gap-3">
                {step.question.options.map((option, index) => (
                  <button
                    key={option}
                    type="button"
                    disabled={pending || loading || step.completed === 1 || answer?.correct === true}
                    onClick={() => submitAnswer(index)}
                    className="ghost-button cursor-pointer justify-start disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {option}
                  </button>
                ))}
              </div>
              {answer && (
                <p className={`mt-5 text-[14px] leading-6 ${answer.correct ? 'text-state-ok' : 'text-state-error'}`}>
                  {answer.feedback}
                </p>
              )}
            </aside>
          </section>

          <p className="text-[13px] text-ink-sub">有不懂的名词，点右下角悬浮入口唤起投教助教，只讲方法论与数据口径。</p>
        </>
      )}
    </div>
  );
}
