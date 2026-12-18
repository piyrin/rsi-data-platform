// Business fields read from each upstream result. The runner still receives the
// full JSON object, which the node details show alongside the projected ports.
type Link = readonly [source: string, target: string, ...fields: string[]];
const contracts: Record<string, readonly Link[]> = {
  case1: [
    ['match', 'normalize', 'field'], ['normalize', 'recheck', 'candidate'],
    ['match', 'constraint', 'status', 'field'], ['recheck', 'constraint', 'status', 'field'],
    ['constraint', 'generate', 'route', 'field', 'hint'], ['generate', 'execute', 'sql'],
  ],
  case2: [
    ['extract', 'exact', 'targets'], ['exact', 'normalize', 'status', 'target'],
    ['exact', 'generate', 'status', 'target', 'value'], ['normalize', 'generate', 'status', 'value'],
    ['generate', 'execute', 'sql'],
  ],
  case3: [
    ['extract', 'exact', 'targets'], ['exact', 'match', 'status'], ['exact', 'match', 'target'],
    ['exact', 'verify', 'target'], ['match', 'verify', 'value'],
    ['verify', 'generate', 'mapping'], ['generate', 'execute', 'sql'],
  ],
  case4: [
    ['extract', 'lookup', 'targets'], ['lookup', 'generate', 'route', 'evidence'],
    ['generate', 'execute', 'sql'],
  ],
  case5: [
    ['intent', 'policy', 'targets'], ['policy', 'generate', 'route', 'operator', 'threshold'],
    ['policy', 'check', 'route', 'role'], ['generate', 'check', 'sql'], ['check', 'execute', 'sql'],
  ],
  case6: [
    ['draft', 'audit', 'sql'], ['audit', 'gate', 'draft.sql', 'proposal.action'],
    ['gate', 'confirm', 'gate', 'draft.sql', 'proposal.action'], ['confirm', 'execute', 'final.sql', 'revision'],
  ],
  case7: [
    ['intent', 'inspect', 'targets'], ['inspect', 'policy', 'selected_rule', 'keys', 'verified_limit'],
    ['policy', 'generate', 'rule', 'sql'], ['generate', 'execute', 'sql', 'rule'],
  ],
  case8: [
    ['intent', 'probe', 'targets'], ['probe', 'direction', 'column', 'values'],
    ['direction', 'generate', 'column', 'direction', 'relation'], ['generate', 'execute', 'sql'],
  ],
  case9: [
    ['draft', 'inspect', 'sql'], ['inspect', 'revise', 'route', 'options', 'draft.sql'],
    ['revise', 'execute', 'final.sql', 'revision'],
  ],
  case10: [
    ['intent', 'verify', 'targets', 'count'], ['verify', 'generate', 'filters', 'count'],
    ['generate', 'execute', 'sql', 'contract'],
  ],
};

export function caseTransfers(caseId: string, from: Record<string, string[]>) {
  return (contracts[caseId] ?? []).filter(([source, target]) => from[target]?.includes(source));
}

