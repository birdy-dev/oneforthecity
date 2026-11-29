import { createFileRoute } from "@tanstack/react-router";

import { ProductsPage } from "@/src/features/store/catalog/products-page";

export const Route = createFileRoute("/store/products")({
  component: ProductsPage,
});
