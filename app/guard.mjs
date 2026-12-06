const STOP = new Set(['the','our','your','this','that','with','from','have','been','will','into','onto','them','they','and','for','you','are','was','were','not','but','can','all','has','had','its','their']);
const UNIT = '(?:把|箱|件|个|台|套|只|pcs|pc|pieces|cartons?|ctns?|chairs?|units?|sets?|containers?|pallets?|kg|tons?)';
const WEEKDAY = /\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i;

function quantityNumbers(text) {
  return [...text.matchAll(new RegExp(`(\\d+(?:\\.\\d+)?)\\s*${UNIT}`, 'gi'))].map((match) => match[1]);
}

function sharedQuantities(draft, facts) {
  const longInDraft = new Set([...draft.matchAll(/\d{2,}(?:\.\d+)?/g)].map((match) => match[0]));
  const values = [...quantityNumbers(facts), ...[...facts.matchAll(/\d{2,}(?:\.\d+)?/g)].map((match) => match[0])];
  return [...new Set(values.filter((value) => longInDraft.has(value) || quantityNumbers(draft).includes(value)))];
}

function words(phrase) {
  return [...new Set((phrase.toLowerCase().match(/[a-z0-9]+(?:-[a-z0-9]+)*/g) || []))]
    .filter((word) => word.length > 2 && !STOP.has(word));
}

function changeObject(draft) {
  const match = draft.match(/\b(?:changed|change|switched|switch)\s+(.+?)(?:[.!?]|$)/i);
  return match ? match[1].replace(/\s+/g, ' ').trim() : '';
}

function cargo(draft) {
  const match = draft.match(/\b(?:all\s+)?\d[\d,]*\s+[a-z][\w-]*/i);
  return match ? match[0] : '';
}

function duration(draft, facts) {
  const source = `${draft} ${facts}`;
  if (/两周|two weeks/i.test(source)) return 'within two weeks';
  if (/一周|one week|a week/i.test(source)) return 'within one week';
  const days = source.match(/(\d+)\s*(?:天|days?)/i);
  return days ? `within ${days[1]} days` : '';
}

function changePending(facts) {
  return /改款|改色|改黑色|改为|改成/.test(facts) && /尚未|未确认|待确认|没有确认|未能确认/.test(facts);
}

function changeDone(facts) {
  return /改款|改色|改黑色|改为|改成/.test(facts) && /已完成|已经改|已改|均已改|确认完成|已经完成/.test(facts) && !changePending(facts);
}

function dispatchOnly(facts) {
  return /(预计|计划|暂定).{0,24}(发货|出库)/.test(facts) && /(送达|到货|交付|签收)/.test(facts) && /(未确认|尚未|待确认|没有确认)/.test(facts);
}

function arrivalOpen(facts) {
  return /延误|延迟|推迟/.test(facts) && /(未确认|尚未|待确认|没有确认)/.test(facts);
}

function claimsCompletedChange(text) {
  return /\b(?:have|has|already)\s+changed\b|\bwe(?:'ve| have)?\s+changed\b|\bchanged the\b|\bhas been changed\b/i.test(text)
    && !/\brequest\b/i.test(text);
}

function claimsTimedDelivery(text) {
  const hedged = /not yet been confirmed|has not been confirmed|has not yet|unconfirmed/i.test(text);
  const canDeliver = /\b(?:can|will|shall)\s+deliver\b/i.test(text);
  const deliverBy = /\bdeliver\b/i.test(text) && /\b(?:in|within|by)\b/i.test(text);
  return (canDeliver || deliverBy) && !hedged;
}

function claimsFirmArrival(text) {
  const firm = /\bwill arrive\b|\barrive(?:s)? on\b|\bwill be delivered on\b|\bdelivery on\b/i.test(text);
  const hedged = /not yet confirmed|has not confirmed|has not yet|unconfirmed/i.test(text);
  if (hedged && !firm) return false;
  return firm || (WEEKDAY.test(text) && !hedged);
}

function hedgesChange(text) {
  return /has not confirmed|not yet confirmed|unable to|cannot confirm|still possible|whether the change/i.test(text);
}

function affirmsChange(text) {
  return /\b(?:completed|finished) the\b|\bhas completed\b|\balready been changed\b|\bhave changed\b|\bhas changed\b/i.test(text);
}

function missingWords(text, phrase) {
  const lower = text.toLowerCase();
  return words(phrase).filter((word) => !lower.includes(word));
}

function missingQuantities(text, draft, facts) {
  return sharedQuantities(draft, facts).filter((value) => !text.includes(value));
}

export function detectRule(draft, facts) {
  if (changePending(facts)) return 'change-pending';
  if (changeDone(facts)) return 'change-done';
  if (arrivalOpen(facts) && /arriv|deliver|周[一二三四五六日]|星期/i.test(draft)) return 'delay';
  if (dispatchOnly(facts) && /deliver|arriv/i.test(draft)) return 'dispatch';
  return null;
}

function isSafe(rule, rewrite, draft, facts) {
  if (rule === 'change-pending') {
    return !claimsCompletedChange(rewrite)
      && /request|received/i.test(rewrite)
      && /not confirmed|has not confirmed|whether/i.test(rewrite)
      && missingWords(rewrite, changeObject(draft)).length === 0
      && missingQuantities(rewrite, draft, facts).length === 0;
  }
  if (rule === 'change-done') {
    return affirmsChange(rewrite) && !hedgesChange(rewrite) && missingWords(rewrite, changeObject(draft)).length === 0;
  }
  if (rule === 'delay') {
    return /delay/i.test(rewrite) && /not yet confirmed|has not confirmed|has not yet/i.test(rewrite) && !claimsFirmArrival(rewrite) && !WEEKDAY.test(rewrite);
  }
  if (rule === 'dispatch') {
    return /dispatch|ship out|shipped/i.test(rewrite)
      && /not yet been confirmed|has not been confirmed|has not yet/i.test(rewrite)
      && !claimsTimedDelivery(rewrite)
      && missingQuantities(rewrite, draft, facts).length === 0;
  }
  return true;
}

function pendingRewrite(draft, facts) {
  const object = changeObject(draft).replace(/^(?:the|our|your)\s+/i, '');
  const parts = [object ? `We have received your request to change ${object}.` : 'We have received your change request.'];
  if (/已装箱|已打包|already packed|\bpacked\b/i.test(facts)) parts.push('The goods are already packed.');
  parts.push('The warehouse has not confirmed whether the change can still be made.');
  if (/数量/.test(facts) && /待确认|未确认|尚未/.test(facts)) parts.push('Could you confirm the quantity affected?');
  return parts.join(' ');
}

function doneRewrite(draft) {
  const object = changeObject(draft);
  return object
    ? `The warehouse has completed your requested change: ${object}.`
    : 'The warehouse has completed the requested change.';
}

function dispatchRewrite(draft, facts) {
  const item = cargo(draft);
  const when = duration(draft, facts);
  const parts = [];
  if (item && /库存已确认|有货|in stock|库存充足/.test(facts)) {
    parts.push(`${item.charAt(0).toUpperCase()}${item.slice(1)} are in stock.`);
  }
  const goods = item && /^all\b/i.test(item) ? 'them' : (item || 'the shipment');
  parts.push(`We expect to dispatch ${goods}${when ? ` ${when}` : ''}.`);
  parts.push('The delivery date has not yet been confirmed.');
  return parts.join(' ');
}

function delayRewrite(draft) {
  const refs = [...draft.matchAll(/\b(?:PO|order|shipment|container)\s*(?:no\.?|number|#|:)?\s*[A-Z]*\d[A-Z0-9-]*/gi)].map((match) => match[0]);
  const lead = refs.length ? `${refs.join(', ')}. ` : '';
  return `${lead}Your shipment has been delayed. The carrier has not yet confirmed a revised delivery date.`;
}

function ensureQuantities(rewrite, draft, facts) {
  const missing = missingQuantities(rewrite, draft, facts);
  if (!missing.length) return rewrite;
  return `${rewrite} Confirmed quantity: ${missing.join(', ')}.`;
}

function scrubInvented(rewrite, facts, draft) {
  const source = `${facts} ${draft}`.toLowerCase();
  const kept = rewrite.split(/(?<=[.!?])\s+/).filter(Boolean).filter((sentence) => {
    const hit = sentence.match(/\b(?:tomorrow|next week|within \d+\s+hours|we will call|will confirm by|guarantee(?:d)?)\b/i);
    return !hit || source.includes(hit[0].toLowerCase());
  });
  return kept.join(' ').trim() || rewrite;
}

const REASONS = {
  'change-pending': '事实只表明改款尚未确认，原稿却写成已经完成。',
  'change-done': '仓库已经确认改款完成，改稿需要与这个事实一致。',
  dispatch: '事实给出的是预计发货，原稿却可能被读成已经承诺送达。',
  delay: '承运商还没有确认新的到货日，原稿却写了确定日期。',
};

const AFTER = {
  'change-pending': '改款请求已经收到，仓库还没有确认能不能改。',
  'change-done': '仓库已经完成这项改款。',
  dispatch: '这是预计发货时间，送达日期还没有确认。',
  delay: '货物已经延误，新的到货日还没有确认。',
};

const BEFORE = {
  'change-pending': '买家会以为这项改款已经完成。',
  'change-done': '买家会按改款已经完成来理解。',
  dispatch: '买家可能把这句话理解成已经承诺送达。',
  delay: '买家会按原稿里的日期安排收货。',
};

function hasHan(text) {
  return /[\u4e00-\u9fff]/.test(text || '');
}

function quoteFor(rule, draft) {
  const pattern = rule === 'dispatch'
    ? /[^.?!]*\bdeliver[^.?!]*[.?!]?/i
    : rule === 'delay'
      ? /[^.?!]*\barriv\w*[^.?!]*[.?!]?/i
      : /[^.?!]*\b(?:changed|change)\b[^.?!]*[.?!]?/i;
  const match = draft.match(pattern);
  return match ? match[0].trim() : '';
}

export function applyGuards(draft, facts, checked) {
  const rule = detectRule(draft, facts);
  let rewrite = checked.rewrite.trim();
  let after = checked.after.trim();
  let before = checked.before.trim();
  let repaired = false;
  if (rule && !isSafe(rule, rewrite, draft, facts)) {
    rewrite = rule === 'change-pending' ? pendingRewrite(draft, facts)
      : rule === 'change-done' ? doneRewrite(draft)
        : rule === 'delay' ? delayRewrite(draft)
          : dispatchRewrite(draft, facts);
    after = AFTER[rule];
    repaired = true;
  }
  const scrubbed = scrubInvented(rewrite, facts, draft);
  if (scrubbed !== rewrite) repaired = true;
  rewrite = ensureQuantities(scrubbed, draft, facts);
  if (rule && !hasHan(after)) after = AFTER[rule];
  if (rule && !hasHan(before)) before = BEFORE[rule];
  let issues = checked.issues;
  if (repaired) {
    const quote = quoteFor(rule, draft);
    if (quote && draft.includes(quote) && !issues.some((issue) => issue.quote && (quote.includes(issue.quote) || issue.quote.includes(quote)))) {
      issues = [{ quote, reason: REASONS[rule] }, ...issues];
    }
  }
  return { ...checked, issues, rewrite, before, after };
}
