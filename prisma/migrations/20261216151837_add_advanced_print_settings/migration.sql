-- CreateEnum
CREATE TYPE "PrintOrientation" AS ENUM ('PORTRAIT', 'LANDSCAPE');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "PrintFormat" ADD VALUE 'A5';
ALTER TYPE "PrintFormat" ADD VALUE 'A6';
ALTER TYPE "PrintFormat" ADD VALUE 'LETTER';
ALTER TYPE "PrintFormat" ADD VALUE 'LEGAL';
ALTER TYPE "PrintFormat" ADD VALUE 'CUSTOM';

-- AlterTable
ALTER TABLE "shops" ADD COLUMN     "printCustomHeightMm" DOUBLE PRECISION,
ADD COLUMN     "printCustomWidthMm" DOUBLE PRECISION,
ADD COLUMN     "printFontScale" INTEGER NOT NULL DEFAULT 100,
ADD COLUMN     "printMarginMm" INTEGER,
ADD COLUMN     "printOrientation" "PrintOrientation" NOT NULL DEFAULT 'PORTRAIT',
ADD COLUMN     "printShowBusinessDetails" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "printShowCustomerDetails" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "printShowGstDetails" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "printShowLogo" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "printSignatureImageUrl" TEXT,
ADD COLUMN     "printSignatureText" TEXT,
ADD COLUMN     "printTermsAndConditions" TEXT;
