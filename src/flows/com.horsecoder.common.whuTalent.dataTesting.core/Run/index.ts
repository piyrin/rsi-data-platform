import type { ViewState } from '@horsecoder/visual-core';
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
  const { data: { value } } =  await flowRun(params);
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

export type DynamicRunResult = {
  status: 'finished' | 'failed';
  run_id: string;
  registration?: { passed: boolean; id?: string };
  skill_sequence?: string[];
  result?: DynamicQuery;
  error?: string;
};

type DynamicRunParams = {
  action: 'run';
  sample_id: string;
  structure: (ViewState & { planning_note?: string }) | null;
};

export async function runDynamicCourse(params: DynamicRunParams): Promise<DynamicRunResult> {
  const response: Awaited<StandardPromise<FlowRunResults>> = await request('/course-dynamic/api/engine/flow', {
    method: 'POST',
    data: {
      flowId: '@com.horsecoder.common.whuTalent.dataTesting.core/FLOW_RUN',
      params: { structure: JSON.stringify(params) },
    },
  });
  return JSON.parse(response.data.value.result) as DynamicRunResult;
}
