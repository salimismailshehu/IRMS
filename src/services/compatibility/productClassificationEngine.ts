import {
  CURATED_HS_CLASSIFICATIONS,
  HS_PREFIX_CLASSIFICATION_RULES,
  PRODUCT_CLASSIFICATIONS,
} from '../../data/knowledgeBase/productClassifications';
import type { ProductClassCode } from '../../types/compatibility';
import type { ImportProduct } from '../../types/nisms';

export function classifyProductByHS(
  hsCode: string,
): { code: ProductClassCode; secondaryApplications: string[]; requiresReview: boolean } {
  const clean = String(hsCode || '').replace(/\D/g, '');
  if (CURATED_HS_CLASSIFICATIONS[clean]) {
    const c = CURATED_HS_CLASSIFICATIONS[clean];
    return {
      code: c.code,
      secondaryApplications: c.secondaryApplications,
      requiresReview: Boolean(c.reviewRequired),
    };
  }

  // Longest matching HS prefix rule wins
  const matches = HS_PREFIX_CLASSIFICATION_RULES.filter((r) => clean.startsWith(r.prefix)).sort(
    (a, b) => b.prefix.length - a.prefix.length,
  );
  if (matches.length > 0) {
    return {
      code: matches[0].code,
      secondaryApplications: matches[0].apps,
      requiresReview: false,
    };
  }

  return {
    code: 'RM10',
    secondaryApplications: [],
    requiresReview: true,
  };
}

export function getClassificationMeta(code?: ProductClassCode) {
  return PRODUCT_CLASSIFICATIONS[code ?? 'RM10'];
}

export function classifyAllProducts(products: ImportProduct[]): ImportProduct[] {
  return products.map((p) => {
    const res = classifyProductByHS(p.hsCode);
    return {
      ...p,
      classification: p.classification && p.classification !== 'RM10' ? p.classification : res.code,
      secondaryApplications: p.secondaryApplications?.length
        ? p.secondaryApplications
        : res.secondaryApplications,
      requiresClassificationReview: p.classification ? p.requiresClassificationReview ?? res.requiresReview : res.requiresReview,
    };
  });
}
