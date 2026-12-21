import type { DiscoveryGroup, ModelCard } from "@/config/modelDiscovery";
import { REQUEST_COST_NOTE } from "@/config/modelPricing.config";
import { chatLocale } from "@/lib/chat/reasoning";

const groups: Record<DiscoveryGroup | "All", string> = {
  All: "Усі", Chat: "Чат", Images: "Зображення", Realtime: "Наживо",
  "Voice to text": "Голос у текст", Custom: "Власні моделі",
};

const subtitles: Record<string, string> = {
  "gpt-6.3-astra": "Код і дизайн інтерфейсів",
  "gpt-6.2-astra": "Поглиблений аналіз",
  "gpt-6-astra": "Розв’язання задач",
  "gpt-5.5": "Складне програмування",
  "gpt-5.4": "Складні завдання",
  "gpt-6.2-sol": "Щоденні завдання",
  "gpt-6.1-sol": "Робота з текстом",
  "gpt-6.1-terra": "Редагування документів",
  "gpt-5.4-mini": "Швидкі завдання",
  "gpt-6-luna": "Швидкі відповіді",
  "preview-image": "Створення зображень",
  "preview-realtime": "Розмова наживо",
  dictation: "Диктування",
};

export function modelSubtitle(card: ModelCard) {
  if (chatLocale() !== "uk") return card.subtitle;
  return card.group === "Custom" ? "Спеціалізований помічник" : subtitles[card.id] ?? card.subtitle;
}

export function pickerText() {
  const uk = chatLocale() === "uk";
  return {
    group: (name: keyof typeof groups) => uk ? groups[name] : name,
    levelNote: uk
      ? "Оцінки для запиту з 30 слів англійською. Для обраної моделі показано поточний рівень, для інших — середній. Фактичні витрати залежать від історії чату, файлів і довжини відповіді."
      : "Estimates are for a 30-word English prompt at your selected effort or Medium for other models. Actual costs vary with context, files and reply length.",
    costNote: uk
      ? "Ціни наведено для прикладу на рівні Medium за запит із 30 слів англійською. Вартість залежить від історії чату, файлів і довжини відповіді."
      : REQUEST_COST_NOTE,
    refresh: uk ? "Оновити каталог" : "Refresh catalog",
    retry: uk ? "Повторити" : "Retry",
    unavailable: uk ? "Недоступна" : "Unavailable",
    error: uk ? "Не вдалося оновити список моделей." : "Couldn’t refresh the model list.",
    loading: uk ? "Завантаження моделей…" : "Loading models…",
    empty: uk ? "Немає доступних моделей." : "No chat models are available.",
    allModels: uk ? "Усі моделі" : "All models",
    selected: uk ? "Обрано" : "Selected",
    default: uk ? "Типова" : "Default",
  };
}
