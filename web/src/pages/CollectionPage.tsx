import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../api/request';
import EnabledSwitch from '../components/EnabledSwitch';
import WorkflowEditor from '../components/WorkflowEditor';


interface Workflow {
  id: number;
  name: string;
  definition_json: string;
  trigger_type: string;
  enabled: number;
  created_at: string;
  updated_at: string;
}

interface Run {
  id: number;
  workflow_id: number;
  status: string;
  trigger_type: string;
  started_at: string;
  finished_at: string | null;
  failure_reason: string | null;
}

interface RunStep {
  id: number;
  run_id: number;
  step_index: number;
  node_type: string;
  node_name: string;
  status: string;
  provider: string | null;
  failure_reason: string | null;
  started_at: string;
  finished_at: string | null;
}

interface Snapshot {
  id: number;
  run_id: number;
  code: string;
  rows_total: number;
  inserted: number;
  updated: number;
  unchanged: number;
  last_trade_date: string | null;
  source: string;
  caliber: string;
  created_at: string;
}

const TRIGGER_LABELS: Record<string, string> = {
  manual: '手动',
  schedule: '定时',
  subscription: '订阅变更',
};

const errorMessage = (err: unknown) => (err instanceof Error ? err.message : '请求失败');
const statusText = (s: string) =>
  s === 'success' ? '成功' : s === 'failed' ? '采集失败' : s === 'running' ? '进行中' : s;
const statusTone = (s: string) =>
  s === 'success' ? 'text-state-ok' : s === 'failed' ? 'text-state-error' : 'text-state-warn';

export default function CollectionPage() {
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [message, setMessage] = useState('');
  const [view, setView] = useState<'list' | 'runs' | 'edit'>('list');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [runs, setRuns] = useState<Run[]>([]);
  const [runsState, setRunsState] = useState<'idle' | 'loading' | 'ok' | 'error'>('idle');
  const [runsMessage, setRunsMessage] = useState('');
  const [selectedRunId, setSelectedRunId] = useState<number | null>(null);
  const [steps, setSteps] = useState<RunStep[]>([]);
  const [stepsState, setStepsState] = useState<'idle' | 'loading' | 'ok' | 'error'>('idle');
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [snapshotsState, setSnapshotsState] = useState<'idle' | 'loading' | 'ok' | 'error'>('idle');
  const [actionMessage, setActionMessage] = useState('');
  const [editingWorkflow, setEditingWorkflow] = useState<Workflow | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  useEffect(() => {
    apiFetch<Workflow[]>('/collection/workflows')
      .then((rows) => {
        setWorkflows(rows);
        setState('ok');
      })
      .catch((err: unknown) => {
        setMessage(errorMessage(err));
        setState('error');
      });
  }, []);

  const loadRuns = useCallback(async (id: number) => {
    setRunsState('loading');
    setSteps([]);
    setSnapshots([]);
    setSnapshotsState('idle');
    setSelectedRunId(null);
    try {
      const rows = await apiFetch<Run[]>(`/collection/runs?workflow_id=${id}`);
      setRuns(rows);
      setRunsState('ok');
    } catch (err: unknown) {
      setRunsMessage(errorMessage(err));
      setRunsState('error');
    }
  }, []);

  const openRuns = (id: number) => {
    setSelectedId(id);
    setView('runs');
    setActionMessage('');
    void loadRuns(id);
  };

  const openEdit = (flow: Workflow) => {
    setEditingWorkflow(flow);
    setView('edit');
    setActionMessage('');
  };

  const loadSteps = async (runId: number) => {
    setSelectedRunId(runId);
    setStepsState('loading');
    setSnapshotsState('loading');
    try {
      const [stepRows, snapshotRows] = await Promise.all([
        apiFetch<RunStep[]>(`/collection/runs/${runId}/steps`),
        apiFetch<Snapshot[]>(`/collection/runs/${runId}/snapshots`),
      ]);
      setSteps(stepRows);
      setSnapshots(snapshotRows);
      setStepsState('ok');
      setSnapshotsState('ok');
    } catch (err: unknown) {
      setStepsState('error');
      setSnapshotsState('error');
      setRunsMessage(errorMessage(err));
    }
  };

  const runOnce = async (id: number) => {
    setActionMessage('正在触发…');
    try {
      const res = await apiFetch<{ run_id: number }>(`/collection/workflows/${id}/run`, {
        method: 'POST',
      });
      setActionMessage(`已触发一次运行（编号 ${res.run_id}）`);
      if (view === 'runs' && selectedId === id) await loadRuns(id);
    } catch (err: unknown) {
      setActionMessage(`触发失败：${errorMessage(err)}`);
    }
  };

  const toggleEnabled = async (flow: Workflow) => {
    if (togglingId !== null) return;
    const next = flow.enabled === 1 ? 0 : 1;
    setTogglingId(flow.id);
    setActionMessage('正在更新启用状态…');
    try {
      await apiFetch<{ id: number; enabled: number }>(`/collection/workflows/${flow.id}/enabled`, {
        method: 'PUT',
        body: JSON.stringify({ enabled: next }),
      });
      setWorkflows(await apiFetch<Workflow[]>('/collection/workflows'));
      setActionMessage(`已${next === 1 ? '启用' : '停用'}流程：${flow.name}`);
    } catch (err: unknown) {
      setActionMessage(`启用状态更新失败：${errorMessage(err)}`);
    } finally {
      setTogglingId(null);
    }
  };

  const selectedName = workflows.find((flow) => flow.id === selectedId)?.name ?? '示意流程';

  return (
    <div className="animate-fade-up space-y-8">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="section-title">采集流程</h1>
          <p className="body-text mt-3">
            配置一次，按触发自己跑，人只看结果；本页不提供买卖时机或具体标的结论。
          </p>
        </div>
        <span className="rounded-lg border border-brand-mid px-3 py-1 text-[13px] text-brand-mid">
          AI 生成
        </span>
      </section>

      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => setView('list')} className={view === 'list' ? 'primary-button' : 'ghost-button'}>
          流程列表
        </button>
        <button type="button" onClick={() => setView('runs')} className={view === 'runs' ? 'primary-button' : 'ghost-button'}>
          运行详情
        </button>
        <button type="button" onClick={() => { setEditingWorkflow(null); setView('edit'); }} className={view === 'edit' ? 'primary-button' : 'ghost-button'}>
          流程编辑
        </button>

      </div>

      {actionMessage && <p className="text-[13px] text-ink-sub">{actionMessage}</p>}

      {view === 'list' && (
        <section className="glass-panel p-5 md:p-7">
          <h2 className="section-subtitle">已配置的流程</h2>
          {state === 'loading' && <p className="mt-4 text-[13px] text-ink-sub">正在加载流程…</p>}
          {state === 'error' && <p className="mt-4 text-[13px] text-state-error">加载失败：{message}</p>}
          {state === 'ok' && workflows.length === 0 && (
            <p className="mt-4 text-[13px] text-ink-sub">暂无流程</p>
          )}
          {state === 'ok' && workflows.length > 0 && (
            <div className="mt-5 space-y-4">
              {workflows.map((flow) => (
                <article key={flow.id} className="rounded-panel border border-line p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-[16px] font-medium text-ink-main">{flow.name}</span>
                    <div className="flex items-center gap-2">
                      <EnabledSwitch
                        enabled={flow.enabled}
                        label={`${flow.name} 启用状态`}
                        disabled={togglingId !== null}
                        onChange={() => void toggleEnabled(flow)}
                      />
                      <span className="text-[13px] text-brand-mid">{flow.enabled === 1 ? '启用' : '停用'}</span>
                    </div>
                  </div>
                  <p className="mt-2 text-[13px] text-ink-sub">
                    触发方式：{TRIGGER_LABELS[flow.trigger_type] ?? '示意'} · 创建时间：{flow.created_at}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <button type="button" onClick={() => void runOnce(flow.id)} className="ghost-button">试跑</button>
                    <button type="button" onClick={() => openRuns(flow.id)} className="ghost-button">查看运行</button>
                    <button type="button" onClick={() => openEdit(flow)} className="ghost-button">编辑</button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {view === 'runs' && (
        <>
          <section className="glass-panel p-5 md:p-7">
            <h2 className="section-subtitle">运行记录</h2>
            <p className="mt-2 text-[13px] text-ink-sub">当前流程：{selectedName}</p>
            {selectedId === null && <p className="mt-4 text-[13px] text-ink-sub">请先在流程列表点「查看运行」。</p>}
            {runsState === 'loading' && <p className="mt-4 text-[13px] text-ink-sub">正在加载运行记录…</p>}
            {runsState === 'error' && <p className="mt-4 text-[13px] text-state-error">加载失败：{runsMessage}</p>}
            {runsState === 'ok' && runs.length === 0 && (
              <p className="mt-4 text-[13px] text-ink-sub">暂无运行记录</p>
            )}
            {runsState === 'ok' && runs.length > 0 && (
              <div className="mt-5 space-y-3">
                {runs.map((run) => (
                  <button
                    key={run.id}
                    type="button"
                    onClick={() => void loadSteps(run.id)}
                    className="w-full rounded-panel border border-line p-4 text-left"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="text-[16px] font-medium text-ink-main">运行 {run.id}</span>
                      <span className={`rounded-lg border border-line px-3 py-1 text-[13px] ${statusTone(run.status)}`}>
                        {statusText(run.status)}
                      </span>
                    </div>
                    <p className="mt-2 text-[13px] text-ink-sub">
                      触发：{TRIGGER_LABELS[run.trigger_type] ?? '示意'} · 开始：{run.started_at}
                    </p>
                    {run.failure_reason && (
                      <p className="mt-1 text-[13px] text-state-error">失败原因：{run.failure_reason}</p>
                    )}
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="glass-panel p-5 md:p-7">
            <h2 className="section-subtitle">节点状态</h2>
            {selectedRunId === null && <p className="mt-4 text-[13px] text-ink-sub">点一条运行记录查看节点状态。</p>}
            {stepsState === 'loading' && <p className="mt-4 text-[13px] text-ink-sub">正在加载节点状态…</p>}
            {stepsState === 'error' && <p className="mt-4 text-[13px] text-state-error">加载失败：{runsMessage}</p>}
            {stepsState === 'ok' && steps.length === 0 && (
              <p className="mt-4 text-[13px] text-ink-sub">暂无节点状态</p>
            )}
            {stepsState === 'ok' && steps.length > 0 && (
              <div className="mt-5 space-y-3">
                {steps.map((step) => (
                  <article key={step.id} className="rounded-panel border border-line p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="text-[16px] font-medium text-ink-main">{step.node_name}</span>
                      <span className={`rounded-lg border border-line px-3 py-1 text-[13px] ${statusTone(step.status)}`}>
                        {statusText(step.status)}
                      </span>
                    </div>
                    <p className="mt-2 text-[13px] text-ink-sub">
                      节点类型：{step.node_type} · 数据源：{step.provider ?? '未指定'}
                    </p>
                    {step.failure_reason && (
                      <p className="mt-1 text-[13px] text-state-error">失败原因：{step.failure_reason}</p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="glass-panel p-5 md:p-7">
            <h2 className="section-subtitle">本次采集</h2>
            {selectedRunId === null && <p className="mt-4 text-[13px] text-ink-sub">点一条运行记录看这次抓了什么。</p>}
            {snapshotsState === 'loading' && <p className="mt-4 text-[13px] text-ink-sub">正在加载采集台账…</p>}
            {snapshotsState === 'error' && <p className="mt-4 text-[13px] text-state-error">加载失败：{runsMessage}</p>}
            {snapshotsState === 'ok' && snapshots.length === 0 && (
              <p className="mt-4 text-[13px] text-ink-sub">这次没有采集台账（旧运行或没取到数据）。</p>
            )}
            {snapshotsState === 'ok' && snapshots.length > 0 && (
              <div className="mt-5 space-y-3">
                {snapshots.map((item) => (
                  <article key={item.id} className="rounded-panel border border-line p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="text-[16px] font-medium text-ink-main">{item.code}</span>
                      <span className="text-[13px] text-brand-mid">共 {item.rows_total} 条</span>
                    </div>
                    <p className="mt-2 text-[13px] text-ink-sub">
                      最新交易日：{item.last_trade_date ?? '无'} · 来源：{item.source} · 口径：{item.caliber}
                    </p>
                    <p className="mt-1 text-[13px] text-ink-sub">
                      和上次比：新增 {item.inserted} 条 · 有变化 {item.updated} 条 · 没变 {item.unchanged} 条
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {view === 'edit' && (
        <WorkflowEditor
          editing={editingWorkflow}
          onSaved={() => {
            void apiFetch<Workflow[]>('/collection/workflows').then(setWorkflows);
          }}
          onDone={() => setEditingWorkflow(null)}
        />
      )}

      <Link to="/data" className="ghost-button inline-flex">返回数据页</Link>
    </div>
  );
}
