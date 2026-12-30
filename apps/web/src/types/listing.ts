export type ProductAnalysis = {
  brand: string | null;
  category: string;
  model: string | null;
  color: string | null;
  material: string | null;
  visibleCondition: string | null;
  title: string;
  description: string;
};

export type Listing = ProductAnalysis & {
  id: string;
  imagePath: string;
  imageUrl: string;
  status: string;
  createdAt: string;
  updatedAt: string;
};
