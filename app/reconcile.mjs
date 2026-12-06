export const stages = {
  requested: '客户已提出', conflict: '记录对不上', ready: '可以执行', executed: '已经执行',
};

export const sample = {
  email: 'Can we switch the chairs for the window tables to black?',
  record: '订单共 80 把餐椅，已按原颜色装箱。装箱单按批次记录，未标注哪些是窗边桌用椅。',
};

const portRequest = 'change the destination port for order A125 from Hamburg to Rotterdam';
const quantityRequest = 'ship 40 cartons';
const readyEntry = `可执行：${portRequest}`;
const executedEntry = `已执行：${portRequest}`;
const portEmail = `Could you ${portRequest} and ${quantityRequest}?`;
const portBase = 'Order A125: 80 cartons in total. The quantity affected by this change has not been confirmed.';
const portConflict = 'Current booking: Hamburg. The carrier has not accepted Rotterdam.';
const portReady = 'Carrier has accepted Rotterdam. The booking has not been updated.';
const portExecuted = 'Carrier accepted Rotterdam for order A125.';

export const portDemo = [
  {state:'requested', action:'载入客户请求', email:portEmail, record:portBase, proof:''},
  {state:'conflict', action:'核对原订舱', email:portEmail, record:`${portBase}\n${portConflict}`, proof:''},
  {state:'ready', action:'载入承运商确认', email:portEmail, record:`${portBase}\n${portReady}\n${readyEntry}`, proof:''},
  {state:'executed', action:'录入执行凭证', email:portEmail, record:`${portBase}\n${portExecuted}\n${readyEntry}`, proof:executedEntry},
];

const wording = {
  port: ['destination change','The requested destination change'],
  address: ['delivery address change','The requested address change'],
  quantity: ['quantity change','The quantity for this change'],
  date: ['schedule change','The requested schedule change'],
  product: ['product change','The requested product change'],
  other: ['order change','The requested order change'],
};
export const dimensions = Object.keys(wording);
const names = {port:'目的港',address:'送货地址',quantity:'变更数量',date:'交付时间',product:'商品规格',other:'订单变更'};
const owners = {port:'承运商',address:'跟单员',quantity:'买家',date:'仓库',product:'仓库',other:'跟单员'};
const normalize = value => value.trim().replace(/\s+/g, ' ');
const scopeCount = (rows, quote) => rows.filter(row => normalize(row.emailQuote) === normalize(quote)).length;
const exactEntry = (record, prefix, scope) =>
  record.split(/\r?\n/).find(line => normalize(line) === prefix + normalize(scope));

// Only interpolate a destination when the request names one unambiguous target.
function destination(quote) {
  const place = "[A-Z][a-zA-Z'-]*(?: [A-Z][a-zA-Z'-]*){0,3}";
  const targets = [...quote.matchAll(new RegExp("\\bto (" + place + ")(?=\\s*(?:$|[,.!?;]|and\\b|for\\b))", "g"))];
  if (targets.length !== 1 || /\b(?:or|instead of|not|either|unless|if)\b/i.test(quote)) return '';
  return targets[0][1];
}

function clause(kind, state, quote, recordQuote, record) {
  const port = kind === 'port' && destination(quote);
  if (port) {
    const target = port.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const denial = new RegExp("^(?:the )?carrier (?:has not|hasn't) (?:accepted|approved|confirmed) (?:the (?:change|diversion) to )?" + target + "$", 'i');
    const denied = record.split(/[.!;。；\n]/).some(sentence =>
      denial.test(sentence.trim()) && recordQuote?.toLowerCase().includes(sentence.trim().toLowerCase())
    );
    if (state === 'executed') return `The destination change to ${port} has been completed.`;
    if (state === 'ready') return `The change to ${port} can be processed and is pending execution.`;
    if (denied) return `We have received your request to change the destination to ${port}, which the carrier has not yet accepted.`;
    if (state === 'conflict') return `The requested change to ${port} remains unconfirmed against the current booking record.`;
    return `We have received your request to change the destination to ${port}.`;
  }
  const [request, subject] = wording[kind];
  if (state === 'executed') return `${subject} has been completed.`;
  if (kind === 'quantity' && state !== 'ready') return 'The quantity for this change remains unconfirmed.';
  if (state === 'ready') return `${subject} can be processed and is still pending execution.`;
  if (state === 'conflict') return `${subject} remains unconfirmed against our current records.`;
  return `We have received your request for a ${request}.`;
}

export function authorize(rows, record, proof = '') {
  const proofLines = proof.trim().split(/\r?\n/).filter(line => line.trim());
  // A manually entered, exact request scope can authorize one row only.
  const authorized = rows.map((row, index) => {
    const {emailQuote, recordQuote, kind} = row;
    const scopeUnique = Boolean(emailQuote) && scopeCount(rows,emailQuote) === 1;
    const executed = scopeUnique && proofLines.length === 1 && normalize(proofLines[0]) === '已执行：' + normalize(emailQuote);
    const readyLine = scopeUnique && exactEntry(record,'可执行：',emailQuote);
    const hold = kind==='product' && scopeUnique && row.state==='ready' &&
      /云仓确认可以拦截|仓库确认可以拦截|warehouse confirmed (?:the shipment )?can be held/i.test(recordQuote || '') &&
      !/无法拦截|不能拦截|未确认|cannot be held|not confirmed/i.test(record);
    const state = executed ? 'executed' : readyLine || hold ? 'ready' : row.state === 'conflict' && recordQuote ? 'conflict' : 'requested';
    return {
      ...row, id:`clause-${index}`, title:names[kind], state,status:stages[state],
      tone:state==='executed'?'done':state==='ready'?'step':'gap',
      owner:state==='executed'?'操作员录入':state==='ready'?'待执行':owners[kind]+'确认',
      clause:emailQuote ? state==='ready' && hold && !readyLine ? 'The shipment can be held while we check the requested change.' : clause(kind,state,emailQuote,recordQuote,record) : '',
      recordQuote:readyLine || recordQuote,
      proof:executed ? proofLines[0] : '',
    };
  });
  return {
    rows:authorized,
    rejection:Boolean(proof.trim()) && !authorized.some(row=>row.proof),
    reply:authorized.filter(row=>row.clause).map(row=>row.clause).join(' '),
  };
}

export function demoLedger(email, record, proof = '') {
  if (email === portEmail) {
    const step = portDemo.find(item => item.record === record);
    if (step) return authorize([
      {kind:'port', emailQuote:portRequest, recordQuote: record.includes(portConflict)?portConflict:record.includes(portReady)?portReady:record.includes(portExecuted)?portExecuted:'', state:record.includes(portConflict)?'conflict':'requested'},
      {kind:'quantity',emailQuote:quantityRequest,recordQuote:portBase,state:'requested',recordNote:'80 箱是订单总量，不能确认本次变更的数量。'},
    ], record, proof);
  }
  if (email === sample.email && record === sample.record) return authorize([
    {kind:'product',emailQuote:'switch the chairs for the window tables to black',recordQuote:'已按原颜色装箱',state:'conflict',recordNote:'装箱单没有对应窗边桌的箱号。'},
    {kind:'quantity',emailQuote:'chairs for the window tables',recordQuote:'80 把餐椅',state:'requested',recordNote:'订单总量不能当作改色数量。'},
  ], record, proof);
  return null;
}
