-- AlterTable
ALTER TABLE "Athlete" ADD COLUMN     "profileId" INTEGER;

-- CreateTable
CREATE TABLE "AthleteProfile" (
    "id" SERIAL NOT NULL,
    "normalizedName" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "gender" "Gender" NOT NULL,
    "country" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AthleteProfile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AthleteProfile_normalizedName_idx" ON "AthleteProfile"("normalizedName");

-- CreateIndex
CREATE INDEX "Athlete_profileId_idx" ON "Athlete"("profileId");

-- AddForeignKey
ALTER TABLE "Athlete" ADD CONSTRAINT "Athlete_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "AthleteProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

