-- CreateTable
CREATE TABLE "TeachProfile" (
    "userId" TEXT NOT NULL,
    "lang" TEXT NOT NULL,
    "uiLang" TEXT NOT NULL DEFAULT 'en',
    "startLevel" TEXT,
    "placedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TeachProfile_pkey" PRIMARY KEY ("userId","lang")
);

-- CreateTable
CREATE TABLE "TeachLesson" (
    "userId" TEXT NOT NULL,
    "lang" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "packVersion" TEXT NOT NULL,
    "answers" JSONB NOT NULL DEFAULT '{}',
    "done" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TeachLesson_pkey" PRIMARY KEY ("userId","lang","lessonId")
);

-- CreateTable
CREATE TABLE "TeachWord" (
    "userId" TEXT NOT NULL,
    "lang" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "box" INTEGER NOT NULL,
    "dueDay" INTEGER NOT NULL,
    "misses" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "TeachWord_pkey" PRIMARY KEY ("userId","lang","itemId")
);

-- CreateTable
CREATE TABLE "TeachAiDay" (
    "userId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "turns" INTEGER NOT NULL DEFAULT 0,
    "units" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "TeachAiDay_pkey" PRIMARY KEY ("userId","day")
);

-- CreateIndex
CREATE INDEX "TeachWord_userId_lang_dueDay_idx" ON "TeachWord"("userId", "lang", "dueDay");

-- AddForeignKey
ALTER TABLE "TeachProfile" ADD CONSTRAINT "TeachProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeachLesson" ADD CONSTRAINT "TeachLesson_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeachWord" ADD CONSTRAINT "TeachWord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeachAiDay" ADD CONSTRAINT "TeachAiDay_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

