import assert from "node:assert/strict";
import test from "node:test";
import {
  comparisonGroups, comparisonName, comparisons, comparisonsFor, comparisonSources,
} from "../components/AIModelGuide/comparisons";
import { modelCitations, modelGuides } from "../components/AIModelGuide/modelGuides";
import { findModelCard } from "../config/modelDiscovery";
import { requestCostLabel, requestExampleTiti } from "../config/modelPricing.config";
import { blockIndexing, frontendUrl } from "../config/publicSite.json";
import { buildMetadata } from "../lib/metadata";

test("comparison URLs resolve in both directions through the correct chat guides", () => {
  for (const slug of [
    "compare-gpt-6-luna-vs-gpt-5-4-mini",
    "compare-gpt-6-3-astra-vs-gpt-6-2-astra",
    "compare-gpt-6-3-astra-vs-gpt-6-2-sol",
    "compare-gpt-6-3-astra-vs-gpt-5-5",
    "compare-gpt-5-4-mini-vs-gpt-5-4",
    "compare-gpt-6-1-terra-vs-gpt-5-4-mini",
    "compare-gpt-6-2-sol-vs-gpt-6-2-astra",
    "compare-gpt-6-1-sol-vs-gpt-6-2-sol",
    "compare-gpt-6-luna-vs-gpt-6-1-terra",
    "compare-gpt-6-astra-vs-gpt-6-3-astra",
  ]) assert.ok(comparisons.has(slug), slug);

  const pairs = new Set<string>();
  for (const [slug, article] of comparisons) {
    const pair = [...article.models].sort().join("/");
    assert.ok(!pairs.has(pair), pair);
    pairs.add(pair);
    assert.notEqual(article.models[0], article.models[1]);
    for (const model of article.models) {
      const guide = modelGuides.get(model);
      assert.ok(guide, model);
      const card = findModelCard(guide.modelId);
      assert.equal(card?.group, "Chat");
      assert.equal(card?.guide, model);
      assert.equal(card?.name, guide.name);
      assert.ok(comparisonsFor(model).some(([key]) => key === slug));
    }
  }
});

test("the guide groups link each comparison once with the matching heading", () => {
  const links = comparisonGroups.flatMap(group => group.links);
  assert.deepEqual(links.map(link => link.slug).sort(), [...comparisons.keys()].sort());
  for (const { slug, label } of links) assert.equal(label, comparisons.get(slug)?.headline);
});

test("model guides credit OpenAI in the text and cite its publications without URLs", () => {
  for (const guide of modelGuides.values()) {
    assert.match(guide.documented, /OpenAI/);
    const citations = modelCitations([guide]);
    assert.deepEqual(citations, [`OpenAI. ${guide.releaseTitle}`, `OpenAI. ${guide.name} model reference`]);
    assert.doesNotMatch(citations.join(" "), /https?:|www\./i);
  }
});

test("comparisons retain distinct text citations even when two models share a release", () => {
  for (const article of comparisons.values()) {
    const { citations, furtherReading } = comparisonSources(article);
    assert.match(article.evidence, /OpenAI/);
    assert.equal(new Set(citations).size, citations.length);
    assert.ok(citations.includes("OpenAI. Model selection"));
    assert.doesNotMatch(citations.join(" "), /https?:|www\./i);
    assert.deepEqual(furtherReading, []);
    for (const slug of article.models) {
      const guide = modelGuides.get(slug)!;
      for (const title of modelCitations([guide])) assert.ok(citations.includes(title));
    }
  }
});

test("each comparison has distinct metadata, worked examples and questions", () => {
  const articles = [...comparisons.values()];
  assert.equal(new Set(articles.map(a => a.meta.title)).size, articles.length);
  assert.equal(new Set(articles.map(a => a.meta.desc)).size, articles.length);
  const prompts = new Set<string>();
  for (const article of articles) {
    assert.ok(article.headline.includes(comparisonName(article)));
    assert.ok(article.examples.length >= 2);
    assert.ok(new Set(article.faq.map(item => item.question)).size >= 3);
    for (const example of article.examples) {
      assert.ok(example.prompt && example.expected && example.check);
      assert.ok(!prompts.has(example.prompt));
      prompts.add(example.prompt);
    }
  }
});

test("the calculator uses the same rounded TITI examples as the catalog", () => {
  for (const [, { models }] of comparisons) {
    for (const slug of models) {
      const id = modelGuides.get(slug)!.modelId;
      const amount = requestExampleTiti(id);
      assert.ok(amount && amount > 0);
      assert.equal(requestCostLabel(id), "≈ " + amount.toLocaleString("en-US") + " TITI");
    }
  }
  assert.equal(requestExampleTiti("gpt-6.1-terra"), 700);
  assert.equal(requestExampleTiti("unknown"), null);
});

test("the site indexing setting preserves guide canonicals and applies to the app root", () => {
  const expected = blockIndexing ? { index: false, follow: false, noimageindex: true } : undefined;
  assert.deepEqual(buildMetadata("GPTiTi", "").robots, expected);
  for (const [slug, { meta }] of comparisons) {
    const path = "/ai-models-guide/" + slug;
    const metadata = buildMetadata(meta.title, meta.desc, path);
    assert.deepEqual(metadata.robots, expected);
    assert.equal(metadata.alternates?.canonical, frontendUrl + path);
    assert.equal(metadata.openGraph?.url, frontendUrl + path);
  }
});
