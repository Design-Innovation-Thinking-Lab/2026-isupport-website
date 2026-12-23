import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

const OPTION_KEYS = new Set(["a", "b", "c", "d", "e"]);

function normalizeOptions(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  const normalized = [...new Set(value.map((option) =>
    typeof option === "string" ? option.trim().toLowerCase() : ""
  ))].sort();
  return normalized.every((option) => OPTION_KEYS.has(option))
    ? normalized
    : null;
}

function correctOptions(value: string): string[] {
  return [...new Set(value.split(",").map((option) =>
    option.trim().toLowerCase()
  ))].sort();
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  const userId = Number(session?.user?.id);
  if (!Number.isInteger(userId) || userId <= 0) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const lessonId = Number(id);

  if (!Number.isInteger(lessonId) || lessonId <= 0) {
    return Response.json({ error: "Invalid lesson id" }, { status: 400 });
  }

  let body: { questionId?: unknown; selectedOptions?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body" }, { status: 400 });
  }

  const questionId = Number(body.questionId);
  const selectedOptions = normalizeOptions(body.selectedOptions);
  if (!Number.isInteger(questionId) || questionId <= 0 || !selectedOptions) {
    return Response.json({ error: "Invalid quiz response" }, { status: 400 });
  }

  const question = await db.quizQuestion.findFirst({
    where: { id: questionId, lessonId },
    select: { correctOption: true },
  });
  if (!question) {
    return Response.json({ error: "Question not found" }, { status: 404 });
  }

  const expectedOptions = correctOptions(question.correctOption);
  const isCorrect =
    selectedOptions.length === expectedOptions.length &&
    selectedOptions.every((option, index) => option === expectedOptions[index]);

  const createResponse = () =>
    db.$transaction(async (tx) => {
      const existingCount = await tx.quizResponse.count({
        where: { userId, quizQuestionId: questionId },
      });
      return tx.quizResponse.create({
        data: {
          userId,
          quizQuestionId: questionId,
          selectedOptions,
          isCorrect,
          attemptNumber: existingCount + 1,
        },
      });
    });

  try {
    let response;
    try {
      response = await createResponse();
    } catch (error) {
      if (!isUniqueConstraintError(error)) throw error;

      try {
        response = await createResponse();
      } catch (retryError) {
        if (!isUniqueConstraintError(retryError)) throw retryError;

        console.error("Quiz response attempt number conflict", {
          userId,
          lessonId,
          questionId,
          error: retryError,
        });
        return Response.json(
          { error: "Quiz response conflict" },
          { status: 409 }
        );
      }
    }

    return Response.json({ response }, { status: 201 });
  } catch (error) {
    console.error("Failed to record quiz response", {
      userId,
      lessonId,
      questionId,
      error,
    });
    return Response.json(
      { error: "Failed to record quiz response" },
      { status: 500 }
    );
  }
}
