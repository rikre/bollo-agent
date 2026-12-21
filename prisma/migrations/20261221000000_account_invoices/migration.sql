-- CreateEnum
CREATE TYPE "InvoiceSubject" AS ENUM ('personal', 'company');

-- CreateEnum
CREATE TYPE "InvoiceStatus" AS ENUM ('pending', 'issued', 'rejected');

-- CreateTable
CREATE TABLE "InvoiceTitle" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "subject" "InvoiceSubject" NOT NULL,
    "name" TEXT NOT NULL,
    "taxId" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InvoiceTitle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvoiceApplication" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "titleId" TEXT NOT NULL,
    "subject" "InvoiceSubject" NOT NULL,
    "name" TEXT NOT NULL,
    "taxId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "amountCent" INTEGER NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "status" "InvoiceStatus" NOT NULL DEFAULT 'pending',
    "rejectionReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvoiceApplication_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvoiceFile" (
    "applicationId" TEXT NOT NULL,
    "pdf" BYTEA NOT NULL,

    CONSTRAINT "InvoiceFile_pkey" PRIMARY KEY ("applicationId")
);

-- CreateIndex
CREATE UNIQUE INDEX "InvoiceTitle_userId_id_key" ON "InvoiceTitle"("userId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "InvoiceTitle_userId_subject_name_taxId_email_key" ON "InvoiceTitle"("userId", "subject", "name", "taxId", "email");

-- CreateIndex
CREATE INDEX "InvoiceApplication_userId_createdAt_idx" ON "InvoiceApplication"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "InvoiceApplication_userId_requestId_key" ON "InvoiceApplication"("userId", "requestId");

-- AddForeignKey
ALTER TABLE "InvoiceTitle" ADD CONSTRAINT "InvoiceTitle_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvoiceApplication" ADD CONSTRAINT "InvoiceApplication_userId_titleId_fkey" FOREIGN KEY ("userId", "titleId") REFERENCES "InvoiceTitle"("userId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvoiceFile" ADD CONSTRAINT "InvoiceFile_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "InvoiceApplication"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "InvoiceApplication" ADD CONSTRAINT "InvoiceApplication_positive_amount" CHECK ("amountCent" > 0);
