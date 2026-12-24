export type {
  CreateProductInput,
  ProductImageInput,
  ProductListFilters,
  ProductVariantInput,
  ReservedOrderItem,
  UpdateProductInput,
} from "./catalog.contract";

export {
  getAvailableStockForCart,
  getCatalogSnapshotsForCart,
  reserveOrderItemsStock,
  restoreOrderItemsStock,
} from "./services/product-inventory.service";
export {
  createProduct,
  deleteProduct,
  updateProduct,
  updateProductRating,
} from "./services/product-mutation.service";
export {
  getCatalogAnalytics,
  getProductById,
  getProductByIdOrSlug,
  getProductBySlug,
  getProductsByIdsForWishlist,
  listProducts,
} from "./services/product-query.service";

export {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
  type CategoryRow,
  type CategoryTreeNode,
} from "./category.service";

export {
  createBrand,
  deleteBrand,
  listBrands,
  updateBrand,
} from "./brand.service";

export {
  brandSchema,
  categorySchema,
  productImageSchema,
  productSchema,
  productVariantSchema,
  updateProductSchema,
} from "./validators";
