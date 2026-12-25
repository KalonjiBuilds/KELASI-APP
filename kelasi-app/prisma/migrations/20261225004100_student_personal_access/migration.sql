ALTER TABLE "Student" ADD COLUMN "userId" TEXT;
CREATE UNIQUE INDEX "Student_userId_key" ON "Student"("userId");
