const assert = require("node:assert/strict");
const fs = require("node:fs");
const test = require("node:test");
const vm = require("node:vm");
const read = file => JSON.parse(fs.readFileSync(file, "utf8"));
const preview = read("scoring-preview.json");
const original = read("Context-Aware Multi-Agent Framework - Prototype.json");
const code = flow => flow.nodes.find(n => n.name === "Dynamic Priority Scoring Engine").parameters.jsCode;
const run = (source, context = {}) => vm.runInNewContext("(function() {" + source + "})()", context, {timeout: 1000});
const fixture = () => run(preview.nodes.find(n => n.name === "Synthetic proposals").parameters.jsCode);
const rank = items => run(code(preview), {$input: {all: () => items}})[0].json;

test("manual fixture shares the blueprint scoring logic", () => {
  assert.equal(code(preview), code(original));
  const ranked = rank(fixture());
  assert.equal(ranked.top_priority_item.agent_id, "agent_timeline");
  assert.equal(ranked.top_priority_item.score, 18);
});

test("exception mode changes priority, and malformed text is rejected", () => {
  const items = fixture();
  items[0].json.anomaly_override_active = true;
  items.push({json: {output: "not a structured proposal"}});
  const ranked = rank(items);
  assert.equal(ranked.top_priority_item.agent_id, "agent_social");
  assert.equal(ranked.top_priority_item.score, 25);
  assert.equal(ranked.rejected_proposals, 1);
});

test("an explicitly zero urgency stays zero", () => {
  const items = fixture();
  items[0].json.output.urgency = 0;
  assert.equal(rank(items).sorted_agenda.find(a => a.agent_id === "agent_timeline").score, 0);
});
