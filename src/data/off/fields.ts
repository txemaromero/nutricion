/**
 * Open Food Facts API fields requested for a product (verified against the
 * live API v3.4 on 2026-12-16). Only what the app needs: smaller, faster
 * responses.
 */
export const OFF_FIELDS = [
  'product_name',
  'product_name_es',
  'brands',
  'image_front_url',
  'nutriscore_grade',
  'nutriscore_score',
  'nutriscore_version',
  'nutriments',
  'allergens_tags',
  'traces_tags',
  'ingredients_text_es',
  'ingredients_text',
  'ingredients_tags',
  'additives_tags',
  'labels_tags',
  'nova_group',
  'categories_tags',
  'quantity',
  'ingredients_non_nutritive_sweeteners_n',
] as const;
