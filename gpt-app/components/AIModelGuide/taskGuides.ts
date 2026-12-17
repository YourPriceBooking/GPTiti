import type { TaskGuide } from "./tasks/types";
import coding from "./tasks/coding";
import excel from "./tasks/excel";
import pdf from "./tasks/pdf";
import translation from "./tasks/translation";
import writing from "./tasks/writing";
import cheapest from "./tasks/cheapest";
import image from "./tasks/image";
import research from "./tasks/research";

const articles = [coding, excel, pdf, translation, writing, cheapest, image, research];

export const taskGuides = new Map<string, TaskGuide>(
  articles.map(article => [article.slug, article]),
);

export function tasksForModels(...models: string[]) {
  return articles.filter(article => models.every(model =>
    article.picks.some(pick => pick.model === model),
  ));
}
