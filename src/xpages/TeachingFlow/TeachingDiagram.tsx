'use client';

import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ThunderboltOutlined } from '@ant-design/icons';
import VisualDiagram, {
  type ElementState, type LinkState, type ViewState, type VisualCanvasConfig,
  type VisualDiagramHandle, type VisualElementProps,
} from '@horsecoder/visual-core';
import type { NodeDetail, Parameter } from './flowModel';
import styles from './teaching.module.css';

type PortValue = (node: string, direction: 'in' | 'out', field: string) => string | undefined;
const ValueContext = createContext<PortValue>(() => undefined);
const coreNodes: Record<string,string[]> = {
  case1: ['normalize','recheck','constraint'],
  case3: ['exact','match','verify'],
  case4: ['lookup','generate'],
  case8: ['probe','direction'],
  case10: ['verify','generate'],
};
const FocusContext = createContext<readonly string[]>([]);
type Branch = { exact?: string; match?: string; route?: string };
const Width = 246;
const gap = 68;
const margin = 82;

function Ports({ id, parameters, direction }: { id: string; parameters: Parameter[]; direction: 'in' | 'out' }) {
  const valueOf = useContext(ValueContext);
  if (!parameters.length) return null;
  return <div className={styles.portGroup}>
    <div className={styles.portHeading}>{direction === 'in' ? '入参' : '出参'} <span>{direction === 'in' ? 'INPUT' : 'OUTPUT'}</span></div>
    {parameters.map(param => {
      const value = valueOf(id,direction,param.name);
      const name = param.name.startsWith('mapping_') ? param.name.replace('mapping_','mapping.') : param.name;
      return <div key={param.name} data-input={direction === 'in' ? param.name : undefined}
        data-output={direction === 'out' ? param.name : undefined} className={styles.portRow}
        title={[param.name, param.type, value].filter(Boolean).join(' · ')}>
        <span className={direction === 'in' ? styles.inDot : styles.outDot} />
        <strong>{name}</strong>
        <code>{param.type}</code>
        {value !== undefined && <small data-value={value}>{value}</small>}
      </div>;
    })}
  </div>;
}

function FlowNode({ element }: VisualElementProps) {
  const detail = element.state.pendant?.data.detail as NodeDetail | undefined;
  const focus = useContext(FocusContext);
  if (!detail) return null;
  const focused = focus.includes(element.id);
  return <div className={styles.flowNode} data-flow-node={element.id} data-focus={focused || undefined}>
    <Ports id={element.id} direction="in" parameters={detail.inputs} />
    <div className={styles.nodeTitle} style={{ borderTopColor: focused ? undefined : element.state.color }} title={detail.reference}>
      {detail.kind === 'step' ? <span className={styles.skill}><ThunderboltOutlined /></span>
        : <span className={styles.nodeDot} style={{ background: element.state.color }} />}
      <strong>{element.state.name}</strong>
      <small>{focused ? '核心 SKILL' : detail.kind.toUpperCase()}</small>
    </div>
    <Ports id={element.id} direction="out" parameters={detail.outputs} />
  </div>;
}

function frameHeight(element: ElementState) {
  const detail = element.pendant?.data.detail as NodeDetail;
  return 46 + [detail.inputs, detail.outputs].reduce((height,list) => height + (list.length ? 32 + list.length * 28 : 0),0);
}

function layout(view: ViewState, caseId: string) {
  const center = Boolean(coreNodes[caseId]);
  // Leave room below the probe so the sorting decision sits beside it at the center.
  const sortingSlots = [0, 1, 2, 4, 5, 6, 7];
  const slot = (index: number) => caseId === 'case8' && view.elements.length === sortingSlots.length
    ? sortingSlots[index] : index;
  const columns = Math.ceil(view.elements.length / 2);
  const upper = view.elements.filter((_: ElementState, index: number) => center ? slot(index) % 2 === 0 : index < columns);
  const lower = view.elements.filter((node: ElementState) => !upper.includes(node));
  const firstRow = Math.max(...upper.map(frameHeight));
  const secondRow = Math.max(...lower.map(frameHeight));
  const rowTop = firstRow + 90;
  const yUpper=28;
  const arranged = view.elements.map((node: ElementState, index: number) => {
    const top = upper.includes(node);
    const column = center ? Math.floor(slot(index)/2) : top ? index : columns - 1 - index % columns;
    return {...node,x:margin+column*(Width+gap),y:top ? yUpper : rowTop};
  });
  return {
    width: columns * Width + (columns - 1) * gap + margin + 46,
    height: rowTop + secondRow + 29,
    rowRail: rowTop - 28,
    view: {...view,elements:arranged},
  };
}

function linkTone(link: LinkState, caseId: string, branch?: Branch): 'normal' | 'active' | 'muted' {
  if (!branch) {
    const focus = coreNodes[caseId];
    return caseId !== 'case3' && focus?.includes(link.fromElementId) &&
      (focus.includes(link.toElementId) || link.toElementId === 'generate') ? 'active' : 'normal';
  }
  const edge = link.fromElementId + ':' + link.toElementId;
  if (edge === 'exact:match') {
    return branch.exact === 'miss' ? 'active' : 'muted';
  }
  if (edge === 'match:verify') {
    return branch.match === 'selected' ? 'active' : 'muted';
  }
  if (edge === 'exact:verify' || edge === 'verify:generate') {
    return branch.route === 'synonym' || branch.route === 'exact' ? 'active' : 'normal';
  }
  return 'normal';
}

function PortLinks({ view, rowRail, caseId, branch }: { view: ViewState; rowRail: number; caseId: string; branch?: Branch }) {
  const surface = useRef<SVGSVGElement>(null);
  const [paths,setPaths] = useState<{id:string;d:string; a:[number,number]; b:[number,number]; tone: ReturnType<typeof linkTone>}[]>([]);
  useEffect(() => {
    let frame = 0;
    let previous = '';
    const draw = () => {
      const svg = surface.current;
      if (svg) {
        const canvas = svg.getBoundingClientRect();
        const nodes = new Map(Array.from(svg.parentElement?.querySelectorAll<HTMLElement>('[data-flow-node]') ?? [])
          .map(node => [node.dataset.flowNode,node]));
        const next = view.links.flatMap((link: LinkState, index: number) => {
          const detail = link.pendant?.data.detail as { sourcePort?: string; targetPort?: string } | undefined;
          const from = nodes.get(link.fromElementId);
          const to = nodes.get(link.toElementId);
          if (!from || !to || !detail?.sourcePort || !detail.targetPort) return [];
          const source = Array.from(from.querySelectorAll<HTMLElement>('[data-output]')).find(row => row.dataset.output === detail.sourcePort);
          const target = Array.from(to.querySelectorAll<HTMLElement>('[data-input]')).find(row => row.dataset.input === detail.targetPort);
          if (!source || !target) return [];
          const a = source.getBoundingClientRect(), b = target.getBoundingClientRect();
          const sc = from.getBoundingClientRect(), tc = to.getBoundingClientRect();
          const sameColumn = Math.abs(sc.left-tc.left) < 10;
          const right = sc.left <= tc.left;
          const x1=(right ? a.right : a.left)-canvas.left;
          const x2=(sameColumn || !right ? b.right : b.left)-canvas.left;
          const y1=a.top+a.height/2-canvas.top, y2=b.top+b.height/2-canvas.top;
          const lane=(index%3-1)*7;
          const bend = sameColumn ? Math.max(x1,x2)+22+lane : (x1+x2)/2+lane;
          let d = 'M '+x1+' '+y1+' H '+bend+' V '+y2+' H '+x2;
          const scale = sc.width / Width;
          if (!sameColumn && Math.abs(sc.top-tc.top)>10 && Math.abs(sc.left-tc.left)>(Width+gap+10)*scale) {
            const sourceNode = view.elements.find((item: ElementState) => item.id === link.fromElementId);
            const routeY = rowRail * scale + sc.top-canvas.top - (sourceNode?.y ?? 28)*scale + lane;
            const k1=x1+(right?18:-18)+lane, k2=x2+(right?-18:18)+lane;
            d='M '+x1+' '+y1+' H '+k1+' V '+routeY+' H '+k2+' V '+y2+' H '+x2;
          }
          return [{id:link.id,d,a:[x1,y1] as [number,number],b:[x2,y2] as [number,number],tone:linkTone(link,caseId,branch)}];
        });
        const signature = JSON.stringify(next);
        if (signature !== previous) {
          previous=signature;
          setPaths(next);
        }
      }
      frame=requestAnimationFrame(draw);
    };
    frame=requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  },[view,rowRail,caseId,branch]);
  return <svg ref={surface} className={styles.links} aria-hidden="true">
    {paths.map(({ id,d,a,b,tone }) => {
      const color=tone==='active'?'#6244bd':tone==='muted'?'#9da6be':'#7774cf';
      return <g key={id} data-teaching-link={id} data-tone={tone}>
        <path d={d} fill="none" stroke={color} strokeWidth={tone==='active'?3:1.7}
          strokeDasharray={tone==='muted'?'5 4':undefined} strokeLinejoin="round" />
        <circle cx={a[0]} cy={a[1]} r="3.3" fill={color} />
        <circle cx={b[0]} cy={b[1]} r="3.3" fill={color} />
      </g>;
    })}
  </svg>;
}

export default function TeachingDiagram({ view, valueOf, caseId, branch }: {
  view: ViewState; valueOf: PortValue; caseId: string; branch?: Branch;
}) {
  const focus=coreNodes[caseId];
  const actual = useMemo(() => layout(view,caseId),[view,caseId]);
  const diagram = useRef<VisualDiagramHandle>(null);
  const config = useMemo<VisualCanvasConfig>(() => ({
    toolbarConfig: [],
    elementConfig: { components: { flowNode: { component: FlowNode, minSize: { width: Width,height: 160 } } } },
    linkConfig: { components: { route: { component: () => null,hasArrow: false,showName: false } } },
    globalConfig: { gridSize: 25 },
  }),[]);
  useEffect(() => {diagram.current?.setView(actual.view);},[actual]);
  return <div className={styles.scrollCanvas} tabIndex={0} aria-label="教学流程画布，可横向滚动">
    <div className={styles.canvas} style={{width:actual.width,height:actual.height}}>
      <FocusContext.Provider value={focus ?? []}>
        <ValueContext.Provider value={valueOf}><VisualDiagram ref={diagram} canvasConfig={config} /></ValueContext.Provider>
      </FocusContext.Provider>
      <PortLinks view={actual.view} rowRail={actual.rowRail} caseId={caseId} branch={branch} />
    </div>
  </div>;
}
