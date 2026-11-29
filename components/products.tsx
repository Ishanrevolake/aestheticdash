"use client";
import { useState } from "react";
import type { Product } from "@/types";
import { ProductForm, type Values } from "./forms";
import { Modal, SearchInput } from "./ui";
import { money } from "@/lib/utils";

export default function Products({
  products,
  save,
}: {
  products: Product[];
  save: (values: Values, id?: string) => Promise<unknown>;
}) {
  const [editor, setEditor] = useState<Product | null | undefined>();
  const [query, setQuery] = useState("");
  return (
    <>
      <div className="service-filters">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search products"
        />
        <button className="primary" onClick={() => setEditor(null)}>
          + Add product
        </button>
      </div>
      <div className="service-grid">
        {products
          .filter((p) => p.name.toLowerCase().includes(query.toLowerCase()))
          .map((p) => (
            <section className="panel service-card" key={p.id}>
              <span
                className={`badge ${p.is_active ? "completed" : "cancelled"}`}
              >
                {p.is_active ? "Active" : "Inactive"}
              </span>
              <h2>{p.name}</h2>
              <div className="service-price">
                <strong>{money(p.price)}</strong>
              </div>
              <button onClick={() => setEditor(p)}>Edit product</button>
            </section>
          ))}
      </div>
      {!products.length && (
        <p className="muted">
          Add your cosmetics here, then select them when recording a visit or
          sale.
        </p>
      )}
      {editor !== undefined && (
        <Modal
          title={editor ? "Edit product" : "Add product"}
          onClose={() => setEditor(undefined)}
        >
          <ProductForm
            initial={editor || undefined}
            onClose={() => setEditor(undefined)}
            onSave={async (values) => {
              await save(values, editor?.id);
              setEditor(undefined);
            }}
          />
        </Modal>
      )}
    </>
  );
}
