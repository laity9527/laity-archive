-- CreateTable
CREATE TABLE "SiteConfig" (
    "id" TEXT NOT NULL,
    "siteName" TEXT,
    "siteDescription" TEXT,
    "brandMark" TEXT,
    "heroTitle" TEXT,
    "heroSubtitle" TEXT,
    "contactEmail" TEXT,
    "icp" TEXT,
    "policeIcp" TEXT,
    "authorName" TEXT,
    "authorTitle" TEXT,
    "authorBio" TEXT,
    "authorLocation" TEXT,
    "githubUrl" TEXT,
    "repoUrl" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SiteConfig_pkey" PRIMARY KEY ("id")
);
