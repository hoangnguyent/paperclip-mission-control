import assert from "node:assert/strict";
import { test } from "node:test";
import { translator } from "../src/shared/i18n/index.js";

const en = translator("en");
const vi = translator("vi");
import { answersOf, cardPasses, emptyDraft, parseCard, pick, pickOwn, sendAnswer } from "../src/ui/answer.js";
import { arrowsFrom } from "../src/ui/arrows.js";

const confirm = (payload: object, more: object = {}) => [{ id: "c", kind: "request_confirmation", status: "pending", title: "H0", payload: { version: 1, prompt: "Go?", ...payload }, ...more }];
const ask = (payload: object) => parseCard([{ id: "c", kind: "ask_user_questions", status: "pending", payload }], "c", vi)!;
const old = { questions: [
  { id: "frame", prompt: "Dọc hay ngang?", selectionMode: "single", required: true, options: [{ id: "v", label: "Dọc" }, { id: "h", label: "Ngang" }] },
  { id: "set", prompt: "Bộ quân?", selectionMode: "multi", options: [{ id: "w", label: "Gỗ" }, { id: "o", label: "Khác", description: "Nói rõ", freeText: true }] },
  { id: "note", prompt: "Ghi chú", selectionMode: "single", options: [{ id: "t", label: "x", freeText: true }] },
] };

test("a confirmation keeps its own labels; defaults follow Paperclip", () => {
  const c = parseCard(confirm({ acceptLabel: "Đồng ý", detailsMarkdown: "**x**\n\ny", rejectRequiresReason: true }), "c", vi)!;
  assert.deepEqual([c.kind, c.acceptLabel, c.rejectLabel, c.canExplain, c.mustExplain, c.details], ["confirm", "Đồng ý", "Từ chối", true, true, "**x**\n\ny"]);
  const e = parseCard(confirm({}), "c", en)!;
  assert.deepEqual([e.acceptLabel, e.rejectLabel, e.reasonHint], ["Accept", "Decline", "What should change?"]);
  assert.equal(parseCard(confirm({ allowDeclineReason: false }), "c", en)!.canExplain, false);
});

test("a card with a hidden consequence, a document or an unknown shape is left to the task page", () => {
  for (const k of ["toolAction", "secretProposal", "projectGitAuthorization", "qualityReview", "target"]) assert.equal(parseCard(confirm({ [k]: {} }), "c", en)!.kind, "other", k);
  assert.equal(parseCard([{ id: "c", kind: "suggest_tasks", status: "pending", payload: {} }], "c", en)!.kind, "other");
  assert.equal(parseCard([{ id: "c", kind: "request_confirmation", status: "pending", payload: null }], "c", en)!.kind, "other");
  assert.equal(ask({ questions: [{ id: "a", prompt: "?", selectionMode: "strange", options: [] }] }).kind, "other");
  assert.equal(ask({ questions: [{ id: "a", prompt: "?", selectionMode: "single", options: [{ id: "x" }] }] }).kind, "other");
});

test("a missing card is null, a wrong reply is an error", () => {
  assert.equal(parseCard([], "c", en), null);
  assert.throws(() => parseCard({ error: "no" }, "c", en), /unexpected list of cards/);
  assert.throws(() => parseCard({ error: "no" }, "c", vi), /không đúng dạng/);
});

test("both question formats are read as Paperclip reads them", () => {
  const c = ask(old);
  assert.deepEqual(c.questions.map((q) => [q.mode, q.options.map((o) => o.id), q.custom?.label ?? null]), [["single", ["v", "h"], "Ý khác"], ["multi", ["w"], "Khác"], ["text", [], null]]);
  const m = ask({ questions: [], questionSet: { questions: [
    { id: "a", prompt: "A", required: true, answerMode: "single_select", options: [{ id: "x", label: "X", recommended: true }] },
    { id: "b", prompt: "B", required: false, answerMode: "text", initialText: "nháp" }] } });
  assert.deepEqual(m.questions.map((q) => [q.mode, q.required, q.options[0]?.recommended ?? null, q.custom]), [["single", true, true, null], ["text", false, null, null]]);
  assert.equal(emptyDraft(m).text.b, "nháp");
});

test("nothing is chosen in advance and required questions block sending", () => {
  const c = ask(old);
  let d = emptyDraft(c);
  assert.match(answersOf(c, d, vi).blocked!, /1 câu bắt buộc/);
  assert.equal(answersOf(c, d, en).blocked, "1 required question is still open.");
  assert.equal(answersOf(c, d, vi).stuckAt, "frame");
  assert.equal(answersOf(c, pickOwn(pick(d, c.questions[0]!, "v"), c.questions[1]!, true), vi).stuckAt, "set");
  d = pick(d, c.questions[0]!, "v");
  assert.deepEqual([answersOf(c, d, vi).blocked, answersOf(c, d, vi).open], [null, 2]);
  assert.deepEqual(answersOf(c, d, vi).answers, [{ questionId: "frame", optionIds: ["v"] }, { questionId: "set", optionIds: [] }, { questionId: "note", optionIds: [] }]);
});

test("own words replace a single choice and join several", () => {
  const c = ask(old), [frame, set] = c.questions;
  let d = pickOwn(pick(emptyDraft(c), frame!, "v"), frame!, true);
  assert.match(answersOf(c, d, vi).blocked!, /còn để trống/);
  d = { ...d, text: { frame: "  vuông ", set: "đá" } };
  d = pickOwn(pick(d, set!, "w"), set!, true);
  assert.deepEqual(answersOf(c, d, vi).answers.slice(0, 2), [{ questionId: "frame", optionIds: [], otherText: "vuông" }, { questionId: "set", optionIds: ["w"], otherText: "đá" }]);
  // Back to a choice: the typed words are kept in the draft but not sent.
  assert.deepEqual(answersOf(c, pick(d, frame!, "h"), vi).answers[0], { questionId: "frame", optionIds: ["h"] });
  assert.deepEqual(answersOf(c, pick(d, set!, "w"), vi).answers[1], { questionId: "set", optionIds: [], otherText: "đá" });
});

test("sending uses the user's session and trusts only a recorded answer", async () => {
  const calls: Array<[string, RequestInit]> = [];
  const reply = (status: number, body: unknown) => (async (u: string, i: RequestInit) => { calls.push([u, i]); return new Response(JSON.stringify(body), { status }); }) as unknown as typeof fetch;
  await sendAnswer("i/1", "c", "respond", { answers: [] }, vi, reply(200, { status: "answered" }));
  assert.equal(calls[0]![0], "/api/issues/i%2F1/interactions/c/respond");
  assert.deepEqual([calls[0]![1].method, calls[0]![1].credentials, calls[0]![1].body], ["POST", "same-origin", '{"answers":[]}']);
  await assert.rejects(sendAnswer("i", "c", "accept", {}, vi, reply(403, { error: "Humans only" })), /Humans only/);
  await assert.rejects(sendAnswer("i", "c", "accept", {}, vi, reply(200, { status: "expired" })), /chưa ghi nhận.*đã hết hạn/);
  await assert.rejects(sendAnswer("i", "c", "accept", {}, en, reply(200, { status: "expired" })), /did not record.*"expired"/);
  await assert.rejects(sendAnswer("i", "c", "accept", {}, en, (async () => new Response("<html>", { status: 502 })) as unknown as typeof fetch), /502/);
});

test("asking and answering draw one line between the agent and the user", () => {
  const row = (id: string, action: string, actorType: string, actorId: string, card: string, more: object = {}) => ({ id, action: `issue.thread_interaction_${action}`, actorType, actorId, entityId: "i1", createdAt: `2026-12-26T01:00:0${id}.000Z`, details: { interactionId: card, ...more } });
  const raw = [
    row("4", "accepted", "user", "u", "k2"), row("3", "created", "agent", "plan", "k2"), row("2", "accepted", "user", "u", "k1"), row("1", "created", "agent", "plan", "k1"),
    row("5", "created", "agent", "plan", "k3", { addresseeAgentId: "qa" }), row("6", "answered", "agent", "qa", "k3"), row("7", "accepted", "user", "u", "unknown"),
  ];
  const passes = cardPasses(raw);
  assert.equal(passes.length, 4);
  const people = [{ id: "user:u", kind: "user" as const }, { id: "plan", kind: "agent" as const }];
  const out = arrowsFrom(passes, people, [], Date.parse("2026-12-26T01:01:00Z"));
  assert.deepEqual(out.map((a) => [a.fromId, a.toId, a.twoWay, a.count]), [["user:u", "plan", true, 4]]);
  assert.deepEqual(cardPasses({ error: "x" }), []);
});
