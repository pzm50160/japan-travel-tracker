// 想去清單的投票：怎麼算票、怎麼排名、提醒誰
import { test } from 'node:test'; import assert from 'node:assert/strict'; import * as X from '../v2/tools.js';
const T = (wish, vote) => ({ name: '四人旅行', members: ['阿明', '小美', '大華', '小安'].map((n, i) => ({ id: 'm' + (i + 1), n })), wish: wish.map(t => ({ id: t, t })), vote: vote.map(([w, m, v]) => ({ id: `vote:${w}:${m}`, w, by: m, ...(v && { v }) })) });
const one = (...v) => X.tally(T(['館'], v.map(([m, x]) => ['館', m, x])))[0];
test('三種票分開算，沒投的人也列出來', () => { const r = one(['m1'], ['m2', 'ok'], ['m3', 'no']); assert.deepEqual([r.yes, r.ok, r.no, r.wait], [['m1'], ['m2'], ['m3'], ['m4']]); });
test('改版以前投的票沒有寫選項，都算「想去」，不會不見', () => assert.deepEqual(one(['m1'], ['m2']).yes, ['m1', 'm2']));
test('已經不在旅程裡的人，他的票不算', () => { const r = one(['m1'], ['m9', 'no']); assert.deepEqual([r.yes, r.no], [['m1'], []]); });
test('結果一句話：有人反對要最先看到；全部投完才說大家都想去', () => {
  assert.equal(one().state, 'none'); assert.equal(one(['m1']).state, 'wait'); assert.equal(one(['m1'], ['m2', 'no']).state, 'no', '還沒投完，但已經有人不想去'); assert.equal(one(['m1'], ['m2'], ['m3'], ['m4']).state, 'yes'); assert.equal(one(['m1'], ['m2'], ['m3'], ['m4', 'ok']).state, 'ok', '有人只是都可以，不能說成大家都想去');
});
test('排名：想去的人多的在前；一樣多時反對的人少的在前，再一樣照加入順序', () => {
  const r = X.tally(T(['甲', '乙', '丙', '丁'], [['甲', 'm1'], ['甲', 'm2'], ['甲', 'm3', 'no'], ['乙', 'm1'], ['丙', 'm1'], ['丙', 'm2']])); assert.deepEqual(r.map(x => x.w.t), ['丙', '甲', '乙', '丁']);
});
test('提醒文字：寫清楚誰還有哪些沒投；都投完的人不會被點名', () => {
  const s = X.voteText(T(['流冰館', '小樽運河'], [['流冰館', 'm1'], ['小樽運河', 'm1', 'no'], ['流冰館', 'm2'], ['流冰館', 'm3'], ['小樽運河', 'm3'], ['流冰館', 'm4', 'ok'], ['小樽運河', 'm4']])); assert.match(s, /四人旅行/); assert.match(s, /小美：小樽運河/); assert.doesNotMatch(s, /阿明|大華|小安/); assert.doesNotMatch(s, /不想去/, '不把誰反對傳到群組');
});
test('意見跟著票走：寫得出是誰、投什麼、說什麼；空白的、已經離開的人的不列', () => {
  const t = T(['館'], [['館', 'm1'], ['館', 'm2', 'no'], ['館', 'm3', 'ok'], ['館', 'm9', 'no']]); Object.assign(t.vote[0], { say: '想看企鵝' }); Object.assign(t.vote[1], { say: '太遠了' }); Object.assign(t.vote[2], { say: '  ' }); Object.assign(t.vote[3], { say: '離開的人' });
  assert.deepEqual(X.tally(t)[0].says, [{ by: 'm1', v: 'yes', txt: '想看企鵝' }, { by: 'm2', v: 'no', txt: '太遠了' }]);
});
test('提醒文字不會把別人寫的意見傳到群組', () => { const t = T(['館'], [['館', 'm2', 'no']]); t.vote[0].say = '太遠了'; assert.doesNotMatch(X.voteText(t), /太遠了/); });
test('等我投票的：我還沒投、而且不是我自己提的；投了什麼都算投過', () => {
  const t = { ...T(['館', '山', '海', '湖'], [['館', 'm2', 'no'], ['山', 'm1']]), end: '2027-02-24' }; t.wish[2].by = 'm2'; t.wish[3].by = 'm9';
  assert.deepEqual(X.toVote(t, 'm2', '2027-02-01').map(w => w.t), ['山', '湖'], '館投過不想去、海是自己提的，都不用再提醒'); assert.deepEqual(X.toVote(t, 'm1', '2027-02-24').map(w => w.t), ['館', '海', '湖'], '最後一天還可以投');
});
test('等我投票的：旅程結束、封存、不是成員，都不提醒', () => { const t = { ...T(['館'], []), end: '2027-02-24' }; assert.deepEqual(X.toVote(t, 'm1', '2027-02-25'), []); assert.deepEqual(X.toVote({ ...t, archived: true }, 'm1', '2027-02-01'), []); assert.deepEqual(X.toVote(t, undefined, '2027-02-01'), []); });
test('提出想去時傳給旅伴的文字：誰提的、想去哪、要做什麼', () => { const t = T(['流冰館'], []); t.wish[0].by = 'm2'; const s = X.wishText(t, t.wish[0]); for (const x of ['四人旅行', '小美', '流冰館', '投票']) assert.ok(s.includes(x), s); });
