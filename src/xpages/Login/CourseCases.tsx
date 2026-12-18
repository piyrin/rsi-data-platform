'use client';

import VisualDiagram, {
  type ViewState,
  type VisualCanvasConfig,
  type VisualDiagramHandle,
  type VisualElementProps,
} from '@horsecoder/visual-core';
import { useEffect, useRef, useState } from 'react';
import {
  execAutoFlow,
  fetchAutoCatalog,
  fetchDatasetSample,
  flowRunFacade,
  registerAutoFlow,
  type AutoExecResult,
  type AutoSkillContract,
  type DatasetSampleResult,
} from '@/src/flows/com.horsecoder.common.whuTalent.dataTesting.core/Run';
import { courseCases } from './case-options';
import QueryResult from './QueryResult';
import CourseParameterTrace, { type CourseRun } from './CourseParameterTrace';
import styles from './course-cases.module.css';

type Side = 'pre' | 'post';
type RunMode = 'route_a' | 'fixed_ref';
type PresetKey = 'g4-semantic-loop' | 'g3-evolved' | 'g0-minimal' | 'g1-grounded' | 'g2-verified-loop';

type CaseView = ViewState & {
  title: string;
  samples: Record<Side, { id: string; question: string }>;
};

type RouteAPreset = {
  id: PresetKey;
  title: string;
  description: string;
  view: ViewState;
  sub_flows: Record<string, unknown>[];
  flow: Record<string, unknown> & { id: string };
};

const PRESETS: { id: PresetKey; label: string }[] = [
  { id: 'g4-semantic-loop', label: 'G4 · 13 原子双轮取证+语义对齐流 (72.92%)' },
  { id: 'g3-evolved', label: 'G3 · 扩大演化最优复合流 (AUTO_FLOW_G3_P2)' },
  { id: 'g1-grounded', label: 'G1 · 先导演化分支流 (AUTO_FLOW_G1_P1)' },
  { id: 'g0-minimal', label: 'G0 · 最小原子基线流 (AUTO_FLOW_G0)' },
  { id: 'g2-verified-loop', label: 'G2 · Schema Linking + 自检修复循环' },
];

function NodeCard({ element }: VisualElementProps) {
  return <div className={styles.node}>{element.state.name}</div>;
}

const config: VisualCanvasConfig = {
  elementConfig: { components: { 'task2-card': { component: NodeCard, minSize: { width: 210, height: 56 } } } },
  linkConfig: { components: { 'task2-line': { hasArrow: true, showName: true } } },
  toolbarConfig: [],
  globalConfig: { gridSize: 25 },
};
const columnGap = 262;
const rowGap = 126;

type EditableFlowNode = { id: string; reference: string };
type EditableFlowRoute = { source: string; target: string; condition?: string };
type EditableFlowSpec = Record<string, unknown> & {
  id: string;
  name?: string;
  nodes: EditableFlowNode[];
  routes: EditableFlowRoute[];
};

function flowJsonToView(flow: EditableFlowSpec, fallbackId: string): ViewState {
  const elements: ViewState['elements'] = flow.nodes.map((node, index) => ({
    id: node.id,
    name: `${node.id} (${node.reference})`,
    type: 'task2-card',
    x: 76 + (index % 3) * columnGap,
    y: 58 + Math.floor(index / 3) * rowGap,
    color: node.reference.includes('AUTO_SUB_') ? '#1d4e89' : '#24645e',
    select: false,
    locked: false,
    pendant: { data: { type: 'task2-node', detail: { kind: node.reference } } },
  }));
  const links: ViewState['links'] = flow.routes
    .filter((edge) => edge.source !== 'start' && edge.target !== 'end')
    .map((edge, index) => ({
      id: `edge-${index}-${edge.source}-${edge.target}`,
      fromElementId: edge.source,
      toElementId: edge.target,
      name: edge.condition ?? 'true',
      type: 'task2-line',
      color: edge.condition && edge.condition !== 'true' ? '#b45309' : '#557575',
      points: [],
    }));
  return { id: flow.id || fallbackId, elements, links } as ViewState;
}

export default function CourseCases({ initialCase }: { initialCase: string }) {
  const diagram = useRef<VisualDiagramHandle>(null);
  const surface = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<RunMode>('route_a');
  const [presetId, setPresetId] = useState<PresetKey>('g3-evolved');
  const [preset, setPreset] = useState<RouteAPreset>();
  const [originalPreset, setOriginalPreset] = useState<RouteAPreset>();
  const [jsonDraft, setJsonDraft] = useState('');
  const [jsonError, setJsonError] = useState('');
  const [caseId, setCaseId] = useState(initialCase);
  const [caseView, setCaseView] = useState<CaseView>();
  const [side, setSide] = useState<Side>('post');
  const [customSampleId, setCustomSampleId] = useState('');
  const [loadedDataset, setLoadedDataset] = useState<DatasetSampleResult>();
  const [catalog, setCatalog] = useState<AutoSkillContract[]>([]);
  const [regStatus, setRegStatus] = useState<string>('');
  const [autoResult, setAutoResult] = useState<AutoExecResult>();
  const [fixedResult, setFixedResult] = useState<CourseRun>();
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [columns, setColumns] = useState(1);

  const activeSampleId = loadedDataset?.sample_id ?? caseView?.samples[side].id ?? '';
  const activeQuestion = loadedDataset?.question ?? caseView?.samples[side].question ?? '';
  const showCourseTrace = mode === 'fixed_ref' && caseView?.id === caseId &&
    activeSampleId === caseView.samples[side].id;

  useEffect(() => {
    const canvas = surface.current;
    if (!canvas) return;
    const resize = new ResizeObserver(([entry]) => {
      setColumns(Math.max(1, Math.min(3, Math.floor((entry.contentRect.width - 60) / columnGap))));
    });
    resize.observe(canvas);
    return () => resize.disconnect();
  }, [showCourseTrace]);

  useEffect(() => {
    const abort = new AbortController();
    setError('');
    setAutoResult(undefined);
    setFixedResult(undefined);
    fetch(`/task2-cases/${caseId}.json`, { signal: abort.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`无法加载 ${caseId}（HTTP ${response.status}）`);
        const loaded = (await response.json()) as CaseView;
        if (!abort.signal.aborted) {
          setCaseView(loaded);
          setLoadedDataset(undefined);
        }
      })
      .catch((failure) => { if (!abort.signal.aborted) setError(String(failure)); });
    return () => abort.abort();
  }, [caseId]);

  useEffect(() => {
    const abort = new AbortController();
    setError('');
    setRegStatus('');
    setJsonError('');
    setAutoResult(undefined);
    fetch(`/route-a-flows/${presetId}.json`, { signal: abort.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`无法加载流程预设 ${presetId}（HTTP ${response.status}）`);
        const loaded = (await response.json()) as RouteAPreset;
        if (!abort.signal.aborted) {
          setPreset(loaded);
          setOriginalPreset(loaded);
          setJsonDraft(JSON.stringify({ sub_flows: loaded.sub_flows, flow: loaded.flow }, null, 2));
        }
      })
      .catch((failure) => { if (!abort.signal.aborted) setError(String(failure)); });
    return () => abort.abort();
  }, [presetId]);

  const activeView = mode === 'route_a' ? preset?.view : caseView;

  useEffect(() => {
    if (!activeView) return;
    diagram.current?.setView({
      ...activeView,
      elements: activeView.elements.map((element: ViewState['elements'][number], index: number) => {
        const row = Math.floor(index / columns);
        const cell = index % columns;
        const column = row % 2 ? columns - cell - 1 : cell;
        return { ...element, x: 76 + column * columnGap, y: 58 + row * rowGap };
      }),
    });
  }, [columns, activeView, showCourseTrace]);

  async function refreshCatalog() {
    setError('');
    try {
      const reply = await fetchAutoCatalog();
      if (reply.error) throw new Error(reply.error);
      setCatalog(reply.registry ?? []);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
    }
  }

  async function loadSampleFromBackend() {
    const trimmed = customSampleId.trim();
    if (!trimmed) return;
    setError('');
    try {
      const sample = await fetchDatasetSample(trimmed);
      setLoadedDataset(sample);
      setAutoResult(undefined);
      setFixedResult(undefined);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
    }
  }

  async function run() {
    if (!activeSampleId) return;
    setRunning(true);
    setError('');
    setAutoResult(undefined);
    setFixedResult(undefined);
    try {
      if (mode === 'fixed_ref') {
        const displayed = showCourseTrace ? caseView : diagram.current?.getView();
        if (!caseView || !displayed) return;
        const structure = JSON.stringify({ ...displayed, id: caseView.id, sample_id: activeSampleId });
        const response = await flowRunFacade({ structure });
        const result = JSON.parse(response.result) as (CourseRun & { error?: string }) | null;
        if (!Array.isArray(result?.steps)) {
          throw new Error(result?.error || '固定流程未返回节点轨迹。');
        }
        setFixedResult(result);
      } else {
        if (!preset) return;
        const statuses: string[] = [];
        for (const sub of preset.sub_flows) {
          const subRes = await registerAutoFlow(sub, 'subflow', true);
          if (subRes.error) throw new Error(subRes.error);
          statuses.push(`${String(sub.id)}: ${subRes.status}`);
          if (subRes.registry) setCatalog(subRes.registry);
        }
        const flowRes = await registerAutoFlow(preset.flow, 'flow', true);
        if (flowRes.error) throw new Error(flowRes.error);
        statuses.push(`${preset.flow.id}: ${flowRes.status}`);
        if (flowRes.registry) setCatalog(flowRes.registry);
        setRegStatus(statuses.join(' | '));
        const exec = await execAutoFlow(activeSampleId, preset.flow.id);
        setAutoResult(exec);
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
    } finally {
      setRunning(false);
    }
  }

  function applyJsonDraft() {
    if (!preset) return;
    setJsonError('');
    try {
      const parsed = JSON.parse(jsonDraft) as { sub_flows?: unknown; flow?: unknown };
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.sub_flows)) {
        throw new Error('JSON 必须包含数组字段 sub_flows 和对象字段 flow');
      }
      const flow = parsed.flow as Partial<EditableFlowSpec> | undefined;
      if (!flow || typeof flow !== 'object' || typeof flow.id !== 'string' || !flow.id.trim()) {
        throw new Error('flow 必须包含非空字符串字段 id');
      }
      if (!Array.isArray(flow.nodes) || !Array.isArray(flow.routes)) {
        throw new Error('flow 必须包含 nodes 和 routes 数组');
      }
      for (const node of flow.nodes) {
        if (!node || typeof node.id !== 'string' || typeof node.reference !== 'string') {
          throw new Error('flow.nodes 每项必须包含字符串 id 与 reference');
        }
      }
      for (const edge of flow.routes) {
        if (!edge || typeof edge.source !== 'string' || typeof edge.target !== 'string') {
          throw new Error('flow.routes 每项必须包含字符串 source 与 target');
        }
      }
      const validatedFlow = flow as EditableFlowSpec;
      const updated: RouteAPreset = {
        ...preset,
        title: `${validatedFlow.name ?? validatedFlow.id} (${validatedFlow.id})`,
        view: flowJsonToView(validatedFlow, preset.id),
        sub_flows: parsed.sub_flows as Record<string, unknown>[],
        flow: validatedFlow,
      };
      setPreset(updated);
      setRegStatus('');
      setAutoResult(undefined);
    } catch (failure) {
      setJsonError(failure instanceof Error ? failure.message : String(failure));
    }
  }

  function resetJsonPreset() {
    if (!originalPreset) return;
    setPreset(originalPreset);
    setJsonDraft(JSON.stringify({ sub_flows: originalPreset.sub_flows, flow: originalPreset.flow }, null, 2));
    setJsonError('');
    setRegStatus('');
    setAutoResult(undefined);
  }

  const rows = Math.ceil((activeView?.elements.length ?? 4) / columns);
  const downloadHref = mode === 'route_a' ? `/route-a-flows/${presetId}.json` : `/task2-cases/${caseId}.json`;

  return (
    <main className={styles.page}>
      <header>
        <div className={styles.heading}>
          <h1>Dr.Spider · 自底向上原子编排与演进工作台</h1>
          <span>{mode === 'route_a' ? '无人工经验注入 · 全部 Skill 在 FlowEngine 内注册执行' : '课程历史流程 · 可查看验收结果'}</span>
        </div>
        <div className={styles.controls}>
          <label>
            运行模式
            <select
              value={mode}
              disabled={running}
              onChange={(event) => {
                setMode(event.target.value as RunMode);
                setAutoResult(undefined);
                setFixedResult(undefined);
                setError('');
              }}
            >
              <option value="route_a">路线 A · 原子与演化复合流</option>
              <option value="fixed_ref">历史参照 · 任务 2 固定流程</option>
            </select>
          </label>
          {mode === 'route_a' && (
            <label>
              对齐流程结构
              <select
                value={presetId}
                disabled={running}
                onChange={(event) => setPresetId(event.target.value as PresetKey)}
              >
                {PRESETS.map((item) => (
                  <option key={item.id} value={item.id}>{item.label}</option>
                ))}
              </select>
            </label>
          )}
          <label>
            代表题目
            <select
              aria-label="代表题目"
              value={caseId}
              disabled={running}
              onChange={(event) => setCaseId(event.target.value)}
            >
              {courseCases.map((item) => (
                <option key={item.id} value={item.id}>{item.id} · {item.title}</option>
              ))}
            </select>
          </label>
          <label>
            题面
            <select
              aria-label="题面"
              value={side}
              disabled={running}
              onChange={(event) => {
                setSide(event.target.value as Side);
                setLoadedDataset(undefined);
                setAutoResult(undefined);
                setFixedResult(undefined);
                setError('');
              }}
            >
              <option value="pre">扰动前（pre）</option>
              <option value="post">扰动后（post）</option>
            </select>
          </label>
          <label>
            任意样本 ID（可选）
            <input
              type="text"
              value={customSampleId}
              disabled={running}
              placeholder="如 DB_DBcontent_equivalence-00047-post"
              onChange={(event) => setCustomSampleId(event.target.value)}
            />
          </label>
          <button type="button" onClick={loadSampleFromBackend} disabled={running || !customSampleId.trim()}>
            读取题面
          </button>
          <button type="button" onClick={refreshCatalog} disabled={running}>
            拉取 Skill 目录
          </button>
          <button type="button" onClick={run} disabled={!activeSampleId || running}>
            运行
          </button>
          <a href={downloadHref} download>下载对齐 JSON</a>
          <a href={'/teaching-flow?case=' + caseId}>教学 Flow</a>
        </div>
        {activeQuestion && (
          <p className={styles.question}>
            {activeQuestion}
            <small>{activeSampleId}{loadedDataset ? ` · db=${loadedDataset.db_id}` : ''}</small>
          </p>
        )}
      </header>

      <section aria-labelledby="course-case-flow">
        <div className={styles.flowHeading}>
          <h2 id="course-case-flow">
            {mode === 'route_a' ? (preset?.title ?? '路线 A 流程结构') : '任务 2 历史固定参照流程'}
          </h2>
          <span>
            {mode === 'route_a'
              ? (preset?.description ?? '节点 ID 与后端 @course/ATOM_* / @course/AUTO_SUB_* 契约一一对齐')
              : '仅作历史对比基准，不再作为方法'}
          </span>
        </div>
        {showCourseTrace && caseView && (
          <details className={styles.jsonPanel}>
            <summary>查看结构 JSON · 运行入参 structure</summary>
            <textarea key={activeSampleId} className={styles.jsonEditor} readOnly spellCheck={false}
              aria-label="固定流程结构 JSON" value={JSON.stringify({...caseView, sample_id:activeSampleId}, null, 2)} />
          </details>
        )}
        {showCourseTrace && caseView ? (
          <CourseParameterTrace key={caseView.id} view={caseView} side={side} result={fixedResult} running={running} />
        ) : (
          <div className={styles.canvas} ref={surface} style={{ height: Math.max(332, 88 + rows * rowGap) }}>
            <VisualDiagram ref={diagram} canvasConfig={config} />
          </div>
        )}
        {mode === 'route_a' && (
          <details className={styles.jsonPanel}>
            <summary>查看 / 编辑当前对齐流程 JSON（可修改后直接同步画布并注册运行）</summary>
            <p className={styles.jsonHint}>
              修改 <code>sub_flows</code> / <code>flow</code> 后点击「应用 JSON 并同步画布」，再点击「运行」即可通过后端{' '}
              <code>addFlow</code> 注册并实测新结构。
            </p>
            <textarea
              className={styles.jsonEditor}
              aria-label="对齐流程 JSON 编辑器"
              value={jsonDraft}
              disabled={running}
              onChange={(event) => setJsonDraft(event.target.value)}
            />
            {jsonError && <p role="alert" className={styles.jsonError}>{jsonError}</p>}
            <div className={styles.jsonActions}>
              <button type="button" onClick={applyJsonDraft} disabled={running || !jsonDraft.trim()}>
                应用 JSON 并同步画布
              </button>
              <button type="button" onClick={resetJsonPreset} disabled={running || !originalPreset}>
                重置当前预设
              </button>
            </div>
          </details>
        )}
      </section>

      {running && <p role="status">课程 FlowEngine 正在执行…</p>}
      {error && <p role="alert">{error}</p>}

      {catalog.length > 0 && (
        <section className={styles.result} aria-label="引擎 Skill 目录">
          <h2>AUTO_RETRIEVE 引擎可用 Skill 目录（共 {catalog.length} 个）</h2>
          <p>
            原子 Skill（{catalog.filter((s) => s.kind === 'atomic').length}）：{' '}
            {catalog.filter((s) => s.kind === 'atomic').map((s) => s.id).join(', ')}
          </p>
          {catalog.some((s) => s.kind === 'composite') && (
            <p>
              复合子流程（{catalog.filter((s) => s.kind === 'composite').length}）：{' '}
              {catalog.filter((s) => s.kind === 'composite').map((s) => s.id).join(', ')}
            </p>
          )}
        </section>
      )}

      {autoResult && (
        <section className={styles.result} aria-label="路线 A 执行结果">
          <h2>路线 A 执行结果</h2>
          <p>运行 ID <code>{autoResult.run_id}</code> · 流程 <code>{autoResult.flow_id}</code></p>
          {regStatus && <p>addFlow 注册状态 · {regStatus}</p>}
          <p>
            执行步数 · {autoResult.step_count ?? 0} · 实际路径 ·{' '}
            {autoResult.skill_sequence?.length ? autoResult.skill_sequence.join(' → ') : '无执行记录'}
          </p>
          {autoResult.error && <p role="alert">{autoResult.error}</p>}
          {autoResult.result?.error && <p role="alert">{autoResult.result.error}</p>}
          <QueryResult score={autoResult.score} output={autoResult.result} />
        </section>
      )}

      {fixedResult && (
        <section className={styles.result} aria-label="历史参照结果">
          <h2>历史固定流程参照结果</h2>
          <QueryResult score={fixedResult.score} output={fixedResult.steps.at(-1)?.output} />
          <details>
            <summary>查看节点输出与运行标识</summary>
            <p>课程编排 <code>{fixedResult.course_flow_id}</code> · 运行 ID <code>{fixedResult.run_id}</code></p>
            <pre>{JSON.stringify(fixedResult.steps, null, 2)}</pre>
          </details>
        </section>
      )}
    </main>
  );
}
