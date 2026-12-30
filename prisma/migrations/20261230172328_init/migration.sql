-- CreateTable
CREATE TABLE "Listing" (
    "id" TEXT NOT NULL,
    "imagePath" TEXT NOT NULL,
    "brand" TEXT,
    "category" TEXT NOT NULL,
    "model" TEXT,
    "color" TEXT,
    "material" TEXT,
    "visibleCondition" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Listing_pkey" PRIMARY KEY ("id")
);
