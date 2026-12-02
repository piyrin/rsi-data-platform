'use client';

import VisualDiagram, { type ViewState, type VisualCanvasConfig, type VisualDiagramHandle,
  type VisualElementProps } from '@horsecoder/visual-core';
import { useEffect, useRef, useState } from 'react';
import { flowRunFacade, runDynamicCourse, type DynamicRunResult } from '@/src/flows/com.horsecoder.common.whuTalent.dataTesting.core/Run';
import { courseCases } from './case-options';
import QueryResult, { QueryOutput, type QueryScore } from './QueryResult';
import styles from './course-cases.module.css';

type Side = 'pre' | 'post';
type RunMode = 'fixed' | 'dynamic' | 'canvas';
const planningNotes: Record<string, string> = {
  case1: 'Use a schema-grounded output contract to separate requested person fields from filter-only fields.',
  case2: 'Use exact or normalized evidence from the column storing the named value.',
  case3: 'Look up the original term in its actual filter column and use verified same-column evidence.',
  case4: 'Verify the storage type and values of the status predicate. Choose sampling or literal lookup as appropriate to the schema.',
  case5: 'Check the count grain and how entities without matching detail rows enter the result.',
  case6: 'Check how name fields are represented in the current schema and preserve the requested output grain.',
  case7: 'Check the ranking grain, repeated records, requested sort direction and the role of the limit.',
  case8: 'Bind the ordering to the field available in the current schema and check the sort direction against its meaning.',
  case9: 'Resolve the correct value and column, and preserve the entity scope of the requested join.',
  case10: 'Verify the filter encoding and determine whether the question counts people or event rows.',
};
type CaseView = ViewState & { title: string; samples: Record<Side, { id: string; question: string }> };
type CourseResult = {
  run_id: string;
  course_flow_id: string;
  score: QueryScore;
  steps: { id: string; output: unknown }[];
};

function NodeCard({ element }: VisualElementProps) {
  return <div className={styles.node}>{element.state.name}</div>;
}

const config: VisualCanvasConfig = {
  elementConfig: { components: { 'task2-card': { component: NodeCard, minSize: { width: 210, height: 56 } } } },
  linkConfig: { components: { 'task2-line': { hasArrow: true, showName: false } } },
  toolbarConfig: [],
  globalConfig: { gridSize: 25 },
};
const columnGap = 262;
const rowGap = 126;

export default function CourseCases({ initialCase }: { initialCase: string }) {
  const diagram = useRef<VisualDiagramHandle>(null);
  const surface = useRef<HTMLDivElement>(null);
  const [caseId, setCaseId] = useState(initialCase);
  const [view, setView] = useState<CaseView>();
  const [side, setSide] = useState<Side>('post');
  const [mode, setMode] = useState<RunMode>('fixed');
  const [dynamic, setDynamic] = useState<DynamicRunResult>();
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<CourseResult>();
  const [columns, setColumns] = useState(1);

  useEffect(() => {
    const canvas = surface.current;
    if (!canvas) return;
    const resize = new ResizeObserver(([entry]) => {
      setColumns(Math.max(1, Math.min(3, Math.floor((entry.contentRect.width - 60) / columnGap))));
    });
    resize.observe(canvas);
    return () => resize.disconnect();
  }, []);

  useEffect(() => {
    const abort = new AbortController();
    setView(undefined);
    setResult(undefined);
    setDynamic(undefined);
    setError('');
    fetch(`/task2-cases/${caseId}.json`, { signal: abort.signal })
      .then(async response => {
        if (!response.ok) throw new Error(`无法加载 ${caseId}（HTTP ${response.status}）`);
        const loaded = await response.json() as CaseView;
        if (abort.signal.aborted) return;
        setView(loaded);
      })
      .catch(failure => { if (!abort.signal.aborted) setError(String(failure)); });
    return () => abort.abort();
  }, [caseId]);

  useEffect(() => {
    if (!view) return;
    diagram.current?.setView({ ...view, elements: view.elements.map((element, index) => {
      const row = Math.floor(index / columns);
      const cell = index % columns;
      const column = row % 2 ? columns - cell - 1 : cell;
      return { ...element, x: 76 + column * columnGap, y: 58 + row * rowGap };
    }) });
  }, [columns, view]);

  async function run() {
    const displayed = diagram.current?.getView();
    if (!view || (mode !== 'dynamic' && !displayed)) return;
    setRunning(true);
    setError('');
    setResult(undefined);
    setDynamic(undefined);
    const sample_id = view.samples[side].id;
    try {
      if (mode === 'fixed' && displayed) {
        const structure = JSON.stringify({ ...displayed, id: view.id, sample_id });
        const response = await flowRunFacade({ structure });
        setResult(JSON.parse(response.result) as CourseResult);
      } else {
        const structure = mode === 'canvas' && displayed
          ? { ...displayed, id: view.id, planning_note: planningNotes[view.id] }
          : null;
        setDynamic(await runDynamicCourse({ action: 'run', sample_id, structure }));
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
    } finally {
      setRunning(false);
    }
  }

  const rows = Math.ceil((view?.elements.length ?? 3) / columns);
  return <main className={styles.page}>
    <header>
      <div className={styles.heading}><h1>Dr.Spider 十题验收</h1></div>
      <div className={styles.controls}>
        <label>案例 <select aria-label="案例" value={caseId} disabled={running} onChange={event => setCaseId(event.target.value)}>
          {courseCases.map(item => <option key={item.id} value={item.id}>{item.id} · {item.title}</option>)}
        </select></label>
        <label>题面 <select aria-label="题面" value={side} disabled={running} onChange={event => {
          setSide(event.target.value as Side);
          setResult(undefined);
          setDynamic(undefined);
          setError('');
        }}>
          <option value="pre">扰动前（pre）</option><option value="post">扰动后（post）</option>
        </select></label>
        <label>运行模式 <select value={mode} disabled={running} onChange={event => {
          setMode(event.target.value as RunMode);
          setResult(undefined);
          setDynamic(undefined);
          setError('');
        }}>
          <option value="fixed">固定人工流程</option>
          <option value="dynamic">LLM 动态编排 · 无人工结构</option>
          <option value="canvas">LLM 动态编排 · 使用当前画布结构</option>
        </select></label>
        <button type="button" onClick={run} disabled={!view || running}>运行</button>
        <a href={`/task2-cases/${caseId}.json`} download>下载前端 JSON</a>
      </div>
      {view && <p className={styles.question}>{view.samples[side].question}<small>{view.samples[side].id}</small></p>}
    </header>
    <section aria-labelledby="course-case-flow">
      <div className={styles.flowHeading}><h2 id="course-case-flow">编排流程</h2><span>同一编排运行 pre 和 post · Thinking high</span></div>
      <div className={styles.canvas} ref={surface} style={{ height: Math.max(332, 88 + rows * rowGap) }}>
        <VisualDiagram ref={diagram} canvasConfig={config} />
      </div>
    </section>
    {running && <p role="status">课程后端正在执行…</p>}
    {error && <p role="alert">{error}</p>}
    {dynamic && <section className={styles.result} aria-label="动态编排结果">
      <h2>动态编排结果</h2>
      <p>运行 ID <code>{dynamic.run_id}</code></p>
      <p>addFlow 注册 · {dynamic.registration?.passed === true ? '成功'
        : dynamic.registration?.passed === false ? '未成功' : '状态不可用'}</p>
      <p>实际 Skill 顺序 · {dynamic.skill_sequence?.length ? dynamic.skill_sequence.join(' → ') : '无执行记录'}</p>
      {dynamic.error && <p role="alert">{dynamic.error}</p>}
      {dynamic.result?.error && <p role="alert">{dynamic.result.error}</p>}
      <div className={styles.dynamicQuery}><QueryOutput query={dynamic.result} /></div>
    </section>}
    {result && <section className={styles.result} aria-label="运行结果">
      <h2>运行结果</h2>
      <QueryResult score={result.score} output={result.steps.at(-1)?.output} />
      <details><summary>查看节点输出与运行标识</summary>
        <p>课程编排 <code>{result.course_flow_id}</code> · 运行 ID <code>{result.run_id}</code></p>
        <pre>{JSON.stringify(result.steps, null, 2)}</pre>
      </details>
    </section>}
  </main>;
}
