import { describe, expect, it } from "vite-plus/test";

import { getProductById, getProductSizes, products } from "@/src/features/store/catalog/products";

describe("store products", () => {
  it("lists products in merchandising order", () => {
    expect(products.map((product) => product.id)).toEqual([
      "vol-6-tee",
      "blue-embroidered-tee",
      "classic-tee",
    ]);
  });

  it("lists the Blue Embroidered Tee with its allocated inventory", () => {
    const product = getProductById("blue-embroidered-tee");

    expect(product).toMatchObject({
      name: "Blue Embroidered Tee",
      image: "/store/blue-embroidered-front.png",
      stockBySize: {
        S: 1,
        L: 10,
        XL: 10,
        XXL: 3,
      },
    });
    expect(product && getProductSizes(product)).toEqual(["S", "L", "XL", "XXL"]);
  });
});
