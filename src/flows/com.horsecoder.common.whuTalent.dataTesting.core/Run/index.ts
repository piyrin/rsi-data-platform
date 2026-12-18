import request from '@/utils/axios';
import type { StandardPromise } from '@/utils/axios';

/**
 * 入参明细:
 * structure 结构
 */
export interface FlowRunParams {
  structure: string;
}

/**
 * 出参明细:
 * result 结果
 */
export interface FlowRunResults {
  result: string;
}

/**
 * 运行
 * @com.horsecoder.common.whuTalent.dataTesting.core/FLOW_RUN
 */
export const flowRun = async (params: FlowRunParams): StandardPromise<FlowRunResults> => {
  return request('/dataTesting-core/api/engine/flow', {
    method: 'POST',
    data: {
      flowId: '@com.horsecoder.common.whuTalent.dataTesting.core/FLOW_RUN',
      params: { ...params },
    },
  });
};

export const flowRunFacade = async (params: FlowRunParams): Promise<FlowRunResults> => {
  const { data: { value } } = await flowRun(params);
  return value;
};

export type DynamicQuery = {
  status: 'executed' | 'execution_error' | 'clarification';
  sql?: string;
  columns?: string[];
  rows?: unknown[][];
  row_count?: number;
  reason?: string;
  error?: string;
};

export type AutoSkillContract = {
  id: string;
  kind: 'atomic' | 'composite';
  description: string;
  params: { name: string; type: string; notnull: boolean }[];
  results: { name: string; type: string; notnull: boolean }[];
};

export type AutoCatalogResult = {
  status: string;
  registry: AutoSkillContract[];
  error?: string;
};

export type AutoRegisterResult = {
  status: 'registered' | 'already_registered' | 'failed';
  id?: string;
  registry?: AutoSkillContract[];
  error?: string;
};

export type QueryScore = {
  correct: boolean;
  status: string;
  reference_rows: number;
  prediction_rows: number | null;
};

export type AutoExecResult = {
  status: 'finished' | 'failed';
  run_id: string;
  sample_id?: string;
  flow_id?: string;
  step_count?: number;
  skill_sequence?: string[];
  result?: DynamicQuery;
  score?: QueryScore;
  error?: string;
};

export type DatasetSampleResult = {
  sample_id: string;
  question: string;
  original_id: string;
  side: 'pre' | 'post';
  db_id: string;
  schema: string;
};

async function invokeCourseFlow<T>(payload: Record<string, unknown>): Promise<T> {
  const response: Awaited<StandardPromise<FlowRunResults>> = await request('/course-dynamic/api/engine/flow', {
    method: 'POST',
    data: {
      flowId: '@com.horsecoder.common.whuTalent.dataTesting.core/FLOW_RUN',
      params: { structure: JSON.stringify(payload) },
    },
  });
  return JSON.parse(response.data.value.result) as T;
}

export async function fetchAutoCatalog(): Promise<AutoCatalogResult> {
  return invokeCourseFlow<AutoCatalogResult>({ action: 'auto_catalog' });
}

export async function registerAutoFlow(
  flow: Record<string, unknown>,
  kind: 'flow' | 'subflow',
  allowExisting = true,
): Promise<AutoRegisterResult> {
  return invokeCourseFlow<AutoRegisterResult>({
    action: 'auto_register',
    kind,
    flow,
    allow_existing: allowExisting,
  });
}

export async function execAutoFlow(sampleId: string, flowId: string): Promise<AutoExecResult> {
  return invokeCourseFlow<AutoExecResult>({
    action: 'auto_exec',
    include_score: true,
    sample_id: sampleId,
    flow_id: flowId,
  });
}

export async function fetchDatasetSample(sampleId: string): Promise<DatasetSampleResult> {
  return invokeCourseFlow<DatasetSampleResult>({
    action: 'dataset',
    sample_id: sampleId,
  });
}
