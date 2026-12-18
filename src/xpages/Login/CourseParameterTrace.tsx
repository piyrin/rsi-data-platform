'use client';

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { QueryScore } from '@/src/flows/com.horsecoder.common.whuTalent.dataTesting.core/Run';
import { caseTransfers } from './course-trace-contracts';
import styles from './course-parameter-trace.module.css';

type TraceStep = { id: string; from?: string[]; output: unknown };
export type CourseRun = {
  run_id: string;
  course_flow_id: string;
  score?: QueryScore;
  steps: TraceStep[];
};
type ArchivedRun = CourseRun & { sample_id: string; database: string };
type Replay = Record<string, { original_id: string; runs: Record<'pre' | 'post', ArchivedRun> }>;
type FlowView = {
  id: string;
  elements: { id: string; name: string }[];
  links: { fromElementId: string; toElementId: string }[];
};
type Field = { id: string; label: string; value: string };

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? value as Record<string, unknown> : {};
}

function read(output: unknown, field: string): unknown {
  return field.split('.').reduce<unknown>((part, key) => record(part)[key], output);
}

function brief(value: unknown, field = ''): string {
  if (value == null) return '—';
  if (typeof value === 'string') {
    const text = value.replace(/\s+/g, ' ').trim();
    const keyClause = field.endsWith('sql') ? text.match(/\bORDER BY\b.+|\bWHERE\b.+/i)?.[0] : undefined;
    return truncate(keyClause ?? text, 90);
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return '[]';
    const shown = value.slice(0, 3).map((item) => brief(item)).join(', ');
    return truncate(shown, 100) + (value.length > 3 ? ' …（' + value.length + ' 项）' : '');
  }
  if (typeof value !== 'object') return String(value);
  const data = record(value);
  if (data.column && data.unit) return String(data.column) + ' · ' + String(data.unit);
  if (data.route && data.count) return String(data.route) + ' · ' + brief(data.count);
  if (data.column && (data.value != null || data.term != null || data.table)) {
    const name = data.table ? String(data.table) + '.' + String(data.column) : String(data.column);
    if (Array.isArray(data.examples)) {
      return name + ' [' + data.examples.map((example) => brief(record(example).value)).join(', ') + ']';
    }
    const operand = data.stored_value ?? data.value ?? data.term;
    return operand == null ? name : name + ' ' + (data.operator ?? '=') + ' ' + brief(operand);
  }
  if (data.parent_table && data.detail_table) return [data.parent_table, data.detail_table, data.operator, data.threshold].filter(x => x != null).join(' ');
  if (data.rule && data.key) return String(data.rule) + ' · ' + brief(data.key);
  return truncate(JSON.stringify(value), 100);
}

function truncate(text: string, length: number) {
  return text.length > length ? text.slice(0, length - 1) + '…' : text;
}

function port(id: string, fields: readonly string[], output: unknown): Field {
  return { id, label: fields.join(' / '), value: fields.map((field) => brief(read(output, field), field)).join(' · ') };
}

function Ports({ node, kind, fields }: { node: string; kind: 'in' | 'out'; fields: Field[] }) {
  return (
    <div className={kind === 'out' ? styles.outputs : styles.inputs}>
      <div className={styles.portTitle}>{kind === 'out' ? '出参 OUTPUT' : '入参 INPUT'}</div>
      <dl>
        {fields.map(({ id, label, value }) => (
          <div key={id} data-port={node + ':' + kind + ':' + id} title={value}>
            <dt>{label}</dt>
            <dd><code>{value}</code></dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export default function CourseParameterTrace({
  view, side, result, running,
}: { view: FlowView; side: 'pre' | 'post'; result?: CourseRun; running: boolean }) {
  const diagram = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const arrow = useId();
  const dot = arrow + '-origin';
  const [archive, setArchive] = useState<Replay>();
  const [archiveError, setArchiveError] = useState(false);
  const [selected, select] = useState<string>();
  const [paths, setPaths] = useState<{ id: string; d: string }[]>([]);
  const entry = archive?.[view.id];
  const archived = entry?.runs[side];
  const run = running ? undefined : result ?? archived;
  const steps = new Map(run?.steps.map((step) => [step.id, step]));
  const columns = view.elements.length === 4 ? 2 : 3;
  const database = archived?.database ?? '当前数据库';

  useEffect(() => {
    const abort = new AbortController();
    fetch('/task2-traces/acceptance.json', { signal: abort.signal })
      .then((response) => {
        if (!response.ok) throw new Error('验收归档读取失败');
        return response.json() as Promise<Replay>;
      })
      .then(setArchive)
      .catch(() => { if (!abort.signal.aborted) setArchiveError(true); });
    return () => abort.abort();
  }, []);

  const transfers = useMemo(() => {
    const dependencies = Object.fromEntries(view.elements.map(({ id }) => [
      id, run?.steps.find(step => step.id === id)?.from ??
        view.links.filter(link => link.toElementId === id).map(link => link.fromElementId),
    ]));
    return caseTransfers(view.id, dependencies);
  }, [view, run]);

  useLayoutEffect(() => {
    const board = diagram.current;
    if (!board) return;
    function measure() {
      if (!board) return;
      const bounds = board.getBoundingClientRect();
      const portRects = new Map(Array.from(board.querySelectorAll<HTMLElement>('[data-port]'),
        (element) => [element.dataset.port, element.getBoundingClientRect()]));
      const cards = new Map(Array.from(board.querySelectorAll<HTMLElement>('[data-node]'),
        (element) => [element.dataset.node, element.getBoundingClientRect()]));
      setPaths(transfers.flatMap(([source, target, ...fields], index) => {
        const key = fields.join('/');
        const start = portRects.get(source + ':out:' + key);
        const end = portRects.get(target + ':in:' + source + ':' + key);
        const from = cards.get(source);
        const to = cards.get(target);
        if (!start || !end || !from || !to) return [];
        const forward = from.left <= to.left;
        const sameColumn = Math.abs(from.left - to.left) < 5;
        const x1 = (forward ? from.right : from.left) - bounds.left;
        const x2 = (sameColumn ? to.right + 2 : forward ? to.left - 2 : to.right + 2) - bounds.left;
        const y1 = start.top - bounds.top + start.height / 2;
        const y2 = end.top - bounds.top + end.height / 2;
        const lane = ((index % 3) - 1) * 9;
        const crossRows = Math.abs(from.top - to.top) > 5;
        let route: string;
        if (crossRows && !sameColumn) {
          const gap = (from.bottom + to.top) / 2 - bounds.top + lane;
          const entry = x1 + (forward ? 22 : -22) + lane;
          const exit = x2 + (forward ? -22 : 22) + lane;
          route = 'H ' + entry + ' V ' + gap + ' H ' + exit + ' V ' + y2;
        } else {
          const bend = sameColumn ? Math.max(x1, x2) + 25 + lane : (x1 + x2) / 2 + lane;
          route = 'H ' + bend + ' V ' + y2;
        }
        return [{ id: source + ':' + key + ' → ' + target + ':' + key,
          d: 'M ' + x1 + ' ' + y1 + ' ' + route + ' H ' + x2 }];
      }));
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(board);
    board.querySelectorAll('article').forEach(card => observer.observe(card));
    return () => observer.disconnect();
  }, [transfers]);

  const selectedStep = selected ? steps.get(selected) : undefined;

  return (
    <section aria-label={'第 ' + view.id.slice(4) + ' 题 Skill 参数流向'} className={styles.trace}>
      <header className={styles.traceHeader}>
        <strong>Skill 参数流向</strong>
        <span>{[
          running ? '等待本次运行返回参数' : result ? '本次运行' : archived ? '课程验收归档回放' : archiveError ? '验收归档暂不可用' : '读取验收归档',
          archived?.sample_id,
          entry && '原题 ID ' + entry.original_id,
          archived?.database,
        ].filter(Boolean).join(' · ')}</span>
      </header>
      <div className={styles.scroller} tabIndex={0} aria-label="参数连线画布，可横向滚动">
        <div ref={diagram} className={styles.diagram} data-columns={columns}>
          <svg aria-hidden="true" className={styles.connections}>
            <defs>
              <marker id={arrow} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto" markerUnits="userSpaceOnUse"><polygon points="0,0 8,4 0,8" /></marker>
              <marker id={dot} viewBox="0 0 8 8" refX="4" refY="4" markerWidth="7" markerHeight="7" markerUnits="userSpaceOnUse"><circle cx="4" cy="4" r="3" /></marker>
            </defs>
            {paths.map(({ id, d }) => <path key={id} data-link={id} d={d} markerStart={'url(#' + dot + ')'} markerEnd={'url(#' + arrow + ')'} />)}
          </svg>
          {view.elements.map(({ id, name }, index) => {
            const data = steps.get(id)?.output;
            const row = Math.floor(index / columns);
            const slot = index % columns;
            const inputs = transfers.filter(([, target]) => target === id).map(([source, , ...fields]) => (
              port(source + ':' + fields.join('/'), fields, steps.get(source)?.output)
            ));
            if (inputs.length === 0) inputs.push(
              { id: 'question', label: 'question', value: '当前题面' },
              { id: 'database', label: 'SQLite', value: database },
            );
            const outgoing = transfers.filter(([source]) => source === id);
            const groups = new Map(outgoing.map(([, , ...fields]) => [fields.join('/'), fields]));
            const outputs = Array.from(groups, ([key, fields]) => port(key, fields, data));
            const excluded = new Set(outgoing.flatMap(([, , ...fields]) => fields.map(field => field.split('.')[0])));
            const preferred = ['route', 'status', 'gate', 'stored_value', 'candidates', 'value', 'columns', 'row_count', 'check', 'contract_check'];
            const extra = Array.from(new Set([...preferred, ...Object.keys(record(data))]))
              .filter(key => read(data, key) !== undefined && !excluded.has(key) && key !== 'rows' && key !== 'reason')
              .slice(0, id === 'execute' ? 4 : 2);
            if (view.id === 'case3' && id === 'verify') extra.push('mapping.stored_value');
            for (const key of extra) outputs.push(port(key, [key], data));
            const firstRow = read(data, 'rows.0');
            if (firstRow !== undefined) outputs.push({ id: 'first-row', label: 'rows[0]', value: brief(firstRow) });
            const column = row % 2 ? columns - slot : slot + 1;
            return (
              <article key={id} data-node={id} style={{ gridRow: row + 1, gridColumn: column }} className={styles.card}>
                <h3><button type="button" disabled={!steps.has(id)} onClick={() => {
                  select(id);
                  dialog.current?.showModal();
                }}><span>{index + 1}</span>{name}<code>{id}</code></button></h3>
                <Ports node={id} kind="in" fields={inputs} />
                <Ports node={id} kind="out" fields={outputs} />
              </article>
            );
          })}
        </div>
      </div>
      {run && (
        <footer className={styles.traceFooter}>
          <strong>{run.score ? run.score.correct ? '通过 · 与参考结果一致' : '结果与参考不一致' : '评分暂不可用'}</strong>
          {run.score && <span>实际 {run.score.prediction_rows ?? '—'} 行 · 参考 {run.score.reference_rows} 行</span>}
          <code>运行 ID {run.run_id}</code>
        </footer>
      )}
      <dialog className={styles.details} ref={dialog} aria-label="节点运行详情">
        <header><strong>{view.elements.find(({ id }) => id === selected)?.name}</strong><form method="dialog"><button>关闭</button></form></header>
        {selectedStep && (
          <pre>{JSON.stringify({
            from: selectedStep.from ?? [],
            inputs: Object.fromEntries((selectedStep.from ?? []).map(id => [id, steps.get(id)?.output])),
            output: selectedStep.output,
          }, null, 2)}</pre>
        )}
      </dialog>
    </section>
  );
}
