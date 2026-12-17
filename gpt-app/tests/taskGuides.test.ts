import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { comparisonModels, comparisonSources, comparisons } from "../components/AIModelGuide/comparisons";
import { modelGuides } from "../components/AIModelGuide/modelGuides";
import { taskGuides, tasksForModels } from "../components/AIModelGuide/taskGuides";
import { findModelCard } from "../config/modelDiscovery";
import { requestExampleTiti } from "../config/modelPricing.config";
import { buildMetadata } from "../lib/metadata";
import { frontendUrl, blockIndexing } from "../config/publicSite.json";

const expected = {
  "best-ai-model-for-coding": ["gpt-6.3-astra", "gpt-6.2-astra", "gpt-5.5", "gpt-6.2-sol"],
  "best-ai-model-for-excel-and-spreadsheets": ["gpt-6.3-astra", "gpt-6.2-astra", "gpt-5.4", "gpt-6.1-terra"],
  "best-ai-model-for-pdf-and-document-editing": ["gpt-6.1-terra", "gpt-6.2-sol", "gpt-5.4", "gpt-6-luna"],
  "best-ai-model-for-translation": ["gpt-6-luna", "gpt-5.4-mini", "gpt-6.1-terra", "gpt-6.2-sol"],
  "best-ai-model-for-writing-and-seo": ["gpt-6.1-sol", "gpt-6.2-sol", "gpt-6.3-astra"],
  "cheapest-ai-models-compared": ["gpt-6-luna", "gpt-5.4-mini", "gpt-6.1-terra", "gpt-6.2-sol"],
  "best-ai-model-for-image-analysis": ["gpt-6.1-terra", "gpt-6.2-astra", "gpt-6.3-astra"],
  "best-ai-model-for-research": ["gpt-6.3-astra", "gpt-6.2-astra", "gpt-6-astra", "gpt-6.2-sol"],
};

test("task guides keep the requested model selections, order and working links", () => {
  for (const [slug, ids] of Object.entries(expected)) {
    const task = taskGuides.get(slug);
    assert.ok(task, slug);
    assert.equal(task.headline.toLowerCase().replaceAll(" ", "-"), slug);
    const keys = comparisonModels(task);
    assert.deepEqual(keys.map(key => modelGuides.get(key)?.modelId), ids);
    for (const key of keys) {
      const guide = modelGuides.get(key)!;
      const card = findModelCard(guide.modelId);
      assert.equal(card?.group, "Chat");
      assert.equal(card.guide, key);
      assert.ok((requestExampleTiti(guide.modelId) ?? 0) > 0);
      assert.ok(tasksForModels(key).includes(task));
    }
    assert.ok([...comparisons.values()].some(pair => pair.models.every(key => keys.includes(key))), slug);
  }
  for (const pair of comparisons.values()) {
    for (const task of taskGuides.values()) {
      assert.equal(tasksForModels(...pair.models).includes(task),
        pair.models.every(key => comparisonModels(task).includes(key)));
    }
  }
});

test("task pages have distinct searchable metadata, prompts, and references without pricing links", () => {
  const articles = [...comparisons.values(), ...taskGuides.values()];
  assert.equal(new Set(articles.map(article => article.meta.title)).size, articles.length);
  assert.equal(new Set(articles.map(article => article.meta.desc)).size, articles.length);
  const prompts = articles.flatMap(article => article.examples.map(example => example.prompt));
  assert.equal(new Set(prompts).size, prompts.length);
  for (const [slug, task] of taskGuides) {
    assert.ok(!modelGuides.has(slug) && !comparisons.has(slug));
    assert.equal(task.examples.length, 2);
    assert.ok(task.examples.every(example => example.prompt && example.expected && example.check));
    assert.ok(new Set(task.faq.map(item => item.question)).size >= 3);
    const urls = comparisonSources(task).map(source => source.url);
    assert.equal(new Set(urls).size, urls.length);
    assert.ok(urls.every(url => url.startsWith("https://") && !url.includes("/pricing")));
    for (const { model } of task.picks) {
      const guide = modelGuides.get(model)!;
      assert.ok(urls.includes("https://developers.openai.com/api/docs/models/" + guide.modelId));
    }
    const path = "/ai-models-guide/" + slug;
    const meta = buildMetadata(task.meta.title, task.meta.desc, path);
    assert.equal(meta.alternates?.canonical, frontendUrl + path);
    if (blockIndexing) assert.deepEqual(meta.robots, { index: false, follow: false, noimageindex: true });
  }
});

test("the three file exercises refer to the appropriate practice material", () => {
  for (const [topic, sample] of [
    ["excel-and-spreadsheets", "workbook"],
    ["pdf-and-document-editing", "document"],
    ["image-analysis", "tickets"],
  ]) {
    assert.equal(taskGuides.get("best-ai-model-for-" + topic)?.examples[0].sample, sample);
  }
  assert.equal(readFileSync("public/guide-samples/harbor-studio.pdf").subarray(0, 5).toString(), "%PDF-");
  assert.equal(readFileSync("public/guide-samples/orders.xlsx").subarray(0, 2).toString(), "PK");
});
