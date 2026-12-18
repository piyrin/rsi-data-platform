'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { CheckCircleFilled, CloseCircleFilled, CodeOutlined, DatabaseOutlined, DownloadOutlined, PlayCircleOutlined } from '@ant-design/icons';
import { flowRunFacade, type QueryScore } from '@/src/flows/com.horsecoder.common.whuTalent.dataTesting.core/Run';
import { courseCases } from '@/src/xpages/Login/case-options';
import { buildFlowView, parseFlowJson, type FlowDocument } from './flowModel';
import TeachingDiagram from './TeachingDiagram';
import styles from './teaching.module.css';

type Side = 'pre' | 'post';
type Step = { id: string; output: unknown };
type Run = { run_id: string; score?: QueryScore; steps: Step[]; error?: string };
type Table = { name: string; primary: boolean; columns: {name: string; type: string; key: string}[] };
type Details = {
  original_id: string;
  schema: Record<Side,Table[]>;
  ports: Record<string,[string,string]>;
  outputFields: Record<string,Record<string,string>>;
};
type CaseMetadata = { samples: Record<Side,{id:string;question:string}> };
type Archive = Record<string,{runs:Record<Side,Run & {database:string}>}>;
type Bundle = { id: string; graph: FlowDocument; samples: CaseMetadata['samples']; details: Details; archive: Archive[string] };

async function data<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url,{signal});
  if (!response.ok) throw Error('无法读取 '+url+'（HTTP '+response.status+'）');
  return response.json() as Promise<T>;
}

function read(data: unknown, field: string): unknown {
  return field.split('.').reduce<unknown>((value,key) => value && typeof value === 'object'
    ? (value as Record<string,unknown>)[key] : undefined,data);
}

function brief(value: unknown, field: string): string | undefined {
  if (value === undefined) return undefined;
  if (value === null) return 'null';
  if (Array.isArray(value) && field === 'rows') return value.length+' 行'+(value.length?' · '+JSON.stringify(value[0]):'');
  if (typeof value === 'string') {
    const oneLine=value.replace(/\s+/g,' ');
    return field.endsWith('sql') ? oneLine.match(/\bORDER BY\b.+|\bWHERE\b.+/i)?.[0] ?? oneLine : oneLine;
  }
  if (typeof value === 'object' && !Array.isArray(value)) {
    const object=value as Record<string,unknown>;
    const operand=object.stored_value??object.value??object.term;
    if (object.column && operand != null) return [object.table,object.column].filter(Boolean).join('.')+' '+(object.operator??'=')+' '+operand;
  }
  if (Array.isArray(value) && field === 'targets') {
    return value.map(item => brief(item, 'target')).filter(Boolean).join(', ');
  }
  if (Array.isArray(value) && value[0] && typeof value[0] === 'object' && 'examples' in value[0]) {
    return value.map(item=>item.column+' '+JSON.stringify(item.examples?.map((entry:{value:unknown})=>entry.value))).join(', ');
  }
  return JSON.stringify(value);
}

export default function TeachingFlows() {
  const search=useSearchParams();
  const initial=search.get('case');
  const [caseId,setCaseId]=useState(courseCases.some(item=>item.id===initial) ? initial! : 'case3');
  const [side,setSide]=useState<Side>('post');
  const [loaded,setLoaded]=useState<Bundle>();
  const [error,setError]=useState('');
  const [running,setRunning]=useState(false);
  const [live,setLive]=useState<Run>();
  const bundle=loaded?.id===caseId?loaded:undefined;
  const archived=bundle?.archive.runs[side];
  const run=running||error?undefined:live??archived;
  const score=run?.score;
  const caseName=courseCases.find(item=>item.id===caseId)?.title;
  const sample=bundle?.samples[side];
  const structure = useMemo(() => bundle && sample
    ? { case_id: bundle.id, sample_id: sample.id, flow: bundle.graph } : undefined, [bundle,sample]);
  const view=useMemo(()=>bundle?buildFlowView(bundle.graph):undefined,[bundle]);

  useEffect(()=>{
    const controller=new AbortController();
    const {signal}=controller;
    Promise.all([
      data<unknown>('/teaching-flows/'+caseId+'.json',signal),
      data<Record<string,Details>>('/teaching-flows/registry.json',signal),
      data<CaseMetadata>('/task2-cases/'+caseId+'.json',signal),
      data<Archive>('/task2-traces/acceptance.json',signal),
    ]).then(([definition,registry,{samples},replay])=>{
      if (!signal.aborted) setLoaded({id:caseId,graph:parseFlowJson(JSON.stringify(definition)),
        details:registry[caseId],samples,archive:replay[caseId]});
    }).catch(reason=>{if(!signal.aborted)setError(String(reason));});
    return ()=>controller.abort();
  },[caseId]);

  const steps=new Map(run?.steps.map(step=>[step.id,step.output]));
  const exact = read(steps.get('exact'),'status');
  const match = read(steps.get('match'),'status');
  const route = read(steps.get('verify'),'route');
  const branch=useMemo(()=>caseId==='case3'&&typeof exact==='string'?{
    exact,match:typeof match==='string'?match:undefined,route:typeof route==='string'?route:undefined,
  }:undefined,[caseId,exact,match,route]);
  const valueOf=(node:string,direction:'in'|'out',name:string)=>{
    if(!bundle||!run)return undefined;
    if(name==='question')return '当前题面';
    if(name==='schema')return archived?.database;
    if(node==='end')return brief(read(steps.get(bundle.graph.nodes.at(-1)?.id??''),name),name);
    if(direction==='in'){
      const source=bundle.details.ports[name];
      return source?brief(read(steps.get(source[0]),source[1]),source[1]):undefined;
    }
    const field=bundle.details.outputFields[node]?.[name];
    return field?brief(read(steps.get(node),field),field):undefined;
  };

  async function execute() {
    if(!structure)return;
    setRunning(true);
    setLive(undefined);
    setError('');
    try{
      const response=await flowRunFacade({structure:JSON.stringify(structure)});
      const result=JSON.parse(response.result) as Run;
      if(result?.error || !Array.isArray(result?.steps))throw Error(result?.error??'课程后端未返回节点轨迹。');
      setLive(result);
    }catch(reason){setError(reason instanceof Error?reason.message:String(reason));}
    finally{setRunning(false);}
  }

  return <main className={styles.page}>
    <header className={styles.topbar}>
      <h1>Dr.Spider · Text-to-SQL 工作流分析与评测</h1>
      <a href={'/?case='+caseId}>打开编排工作台</a>
    </header>
    <div className={styles.controls}>
      <label>问题类型<select aria-label="问题类型" value={caseId} disabled={running} onChange={event=>{
        setCaseId(event.target.value);setLive(undefined);setError('');
      }}>{courseCases.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
      <label>题面<select aria-label="题面" value={side} disabled={running} onChange={event=>{
        setSide(event.target.value as Side);setLive(undefined);setError('');
      }}><option value="pre">扰动前（pre）</option><option value="post">扰动后（post）</option></select></label>
      <button type="button" onClick={execute} disabled={!bundle||running}>
        <PlayCircleOutlined /> {running?'正在执行':'运行工作流'}
      </button>
      <a href={'/teaching-flows/'+caseId+'.json'} download><DownloadOutlined /> 下载流程 JSON</a>
      {bundle && <section role="status" aria-label="执行结果" className={styles.result}
        data-state={error?'fail':!score?'waiting':score.correct?'pass':'fail'}>
        <span>{running?'正在执行':error?'本次执行失败':live?'本次执行':'验收记录回放'}</span>
        {score ? <>
          <strong>{score.correct?<CheckCircleFilled />:<CloseCircleFilled />}
            {score.correct?'通过 · 与参考结果一致':'未通过 · 与参考结果不一致'}</strong>
          <span>实际 {score.prediction_rows??'—'} 行 · 参考 {score.reference_rows} 行</span>
        </> : <strong>{running?'等待执行结果':error?'请检查下方错误信息':'暂无评测结果'}</strong>}
      </section>}
    </div>
    {sample && <header className={styles.question}>
      <strong>{sample.question}</strong>
      <span>{sample.id} · 原题 ID {bundle?.details.original_id} · {archived?.database}</span>
    </header>}
    {error && <p role="alert" className={styles.error}>{error}</p>}
    {bundle && view && <div className={styles.workspace}>
      <aside className={styles.sidebar}>
        <section aria-label="数据库结构" className={styles.schema}>
          <header><DatabaseOutlined /><strong>数据库结构</strong><code>{archived?.database}</code></header>
          <div className={styles.tables} key={caseId+side}>
            {bundle.details.schema[side].map(table=><details key={table.name} open={table.primary || undefined}>
              <summary>{table.name}</summary>
              <table><thead><tr><th>字段</th><th>类型</th><th>键</th></tr></thead>
                <tbody>{table.columns.map(column=><tr key={column.name}><td>{column.name}</td><td>{column.type}</td><td>{column.key}</td></tr>)}</tbody>
              </table>
            </details>)}
          </div>
        </section>
        {structure && <section className={styles.jsonPanel} aria-label="结构 JSON">
          <header><CodeOutlined /><strong>结构 JSON</strong></header>
          <textarea key={structure.sample_id} readOnly spellCheck={false} aria-label="运行结构 JSON"
            value={JSON.stringify(structure,null,2)} />
        </section>}
      </aside>
      <section aria-label="工作流" className={styles.flow}>
        <header className={styles.flowHeader}>
          <strong>{caseName}工作流</strong>
          {run && <code>运行 ID {run.run_id}</code>}
        </header>
        {caseId==='case3' && <div className={styles.branchLegend} aria-label="同义值处理分支">
          <strong>原值查找后的执行分支</strong>
          <span data-current={exact==='exact'}>命中原值：跳过同义配对</span>
          <span data-current={exact==='miss'}>未命中：尝试配对，再复核候选库值</span>
          {route==='fallback'&&<span data-current>同义映射未确认，回退原提示</span>}
        </div>}
        <TeachingDiagram view={view} valueOf={valueOf} caseId={caseId} branch={branch} />
      </section>
    </div>}
    {!bundle&&!error&&<p role="status" className={styles.loading}>正在加载工作流…</p>}
  </main>;
}
