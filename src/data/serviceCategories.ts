import type { LocalizedText } from "@shared/schemas";
import rawCatalog from "./serviceCategories.json";

export interface CategoryCatalogItem {
  id: string;
  icon: string;
  journeys: boolean;
  title: Partial<LocalizedText>;
  subtitle: Partial<LocalizedText>;
  services: string[];
  needsCheck?: Partial<LocalizedText> | string;
  sources: string[];
}

export const SERVICE_CATEGORIES: CategoryCatalogItem[] =
  rawCatalog.categories as CategoryCatalogItem[];
