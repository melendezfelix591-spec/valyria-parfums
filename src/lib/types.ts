export type Gender = 'H' | 'M' | 'U';
export type Status = 'disponible' | 'por-llegar' | 'agotado';
export type Kind = 'perfume' | 'body' | 'set';
export type Family = 'dulce' | 'fresco' | 'frutal' | 'floral' | 'amaderado' | 'especiado';
export type When = 'dia' | 'noche' | 'ambos' | '';

export interface Product {
  id: string;
  slug: string;
  brand: string;
  name: string;
  size: string;
  gender: Gender;
  arabe: boolean;
  kind: Kind;
  /** Precio de referencia en divisas (Zelle, Binance, efectivo) */
  div: number;
  /** Precio de referencia para pago en Bs (tasa BCV) */
  bcv: number;
  status: Status;
  featured: boolean;
  img: string;
  notes: string;
  description: string;
  /** Familias olfativas; la primera es la principal (se usa en el test) */
  families: Family[];
  when: When;
  /** 1 suave, 2 equilibrado, 3 intenso; 0 = sin definir */
  intensity: number;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface Settings {
  whatsapp: string;
  instagram: string;
  tiktok: string;
  /** true cuando las redes se guardaron desde el panel (entonces vacío = sin botón) */
  socialSet?: boolean;
  announce: string[];
}

export interface StoreDoc {
  products: Product[];
  settings: Settings;
  updatedAt: string;
}

/** Versión liviana para el carrito y el buscador en el navegador */
export type ProductLite = Pick<Product, 'id' | 'slug' | 'brand' | 'name' | 'size' | 'img' | 'div' | 'bcv' | 'status' | 'gender' | 'kind' | 'arabe'>;
