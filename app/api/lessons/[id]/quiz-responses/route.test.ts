import { beforeEach, describe, expect, it, vi } from "vitest";

type StoredResponse = {
  id: number;
  userId: number;
  quizQuestionId: number;
  selectedOptions: string[];
  isCorrect: boolean;
  attemptNumber: number;
};

const responses: StoredResponse[] = [];
const questions = new Map([
  [101, { id: 101, lessonId: 7, correctOption: "a" }],
  [102, { id: 102, lessonId: 7, correctOption: "a,c" }],
]);
let sessionUserId: string | null = "42";

function uniqueConstraintError() {
  return Object.assign(new Error("Unique constraint failed"), { code: "P2002" });
}

async function storeResponse({
  data,
}: {
  data: Omit<StoredResponse, "id">;
}) {
  const duplicate = responses.some(
    (row) =>
      row.userId === data.userId &&
      row.quizQuestionId === data.quizQuestionId &&
      row.attemptNumber === data.attemptNumber
  );
  if (duplicate) throw uniqueConstraintError();

  const created = { id: responses.length + 1, ...data };
  responses.push(created);
  return created;
}

const quizResponse = {
  count: vi.fn(async ({ where }: { where: { userId: number; quizQuestionId: number } }) =>
    responses.filter(
      (row) =>
        row.userId === where.userId && row.quizQuestionId === where.quizQuestionId
    ).length
  ),
  create: vi.fn(storeResponse),
};

vi.mock("@/lib/auth", () => ({
  auth: vi.fn(async () =>
    sessionUserId ? { user: { id: sessionUserId } } : null
  ),
}));

vi.mock("@/lib/db", () => ({
  db: {
    quizQuestion: {
      findFirst: vi.fn(
        async ({ where }: { where: { id: number; lessonId: number } }) => {
          const question = questions.get(where.id);
          return question?.lessonId === where.lessonId ? question : null;
        }
      ),
    },
    quizResponse,
    $transaction: vi.fn(
      async (callback: (tx: { quizResponse: typeof quizResponse }) => unknown) =>
        callback({ quizResponse })
    ),
  },
}));

const { POST } = await import("./route");

function submit(body: Record<string, unknown>) {
  return POST(
    new Request("http://localhost/api/lessons/7/quiz-responses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: "7" }) }
  );
}

describe("POST /api/lessons/[id]/quiz-responses", () => {
  beforeEach(() => {
    responses.length = 0;
    sessionUserId = "42";
    vi.clearAllMocks();
    quizResponse.create.mockReset().mockImplementation(storeResponse);
  });

  it("appends every attempt and derives attempt numbers on the server", async () => {
    await submit({ questionId: 101, selectedOptions: ["b"], attempt: 88 });
    await submit({ questionId: 101, selectedOptions: ["d"], attempt: 88 });
    await submit({ questionId: 101, selectedOptions: ["a"], attempt: 88 });

    expect(responses).toEqual([
      expect.objectContaining({
        selectedOptions: ["b"],
        isCorrect: false,
        attemptNumber: 1,
      }),
      expect.objectContaining({
        selectedOptions: ["d"],
        isCorrect: false,
        attemptNumber: 2,
      }),
      expect.objectContaining({
        selectedOptions: ["a"],
        isCorrect: true,
        attemptNumber: 3,
      }),
    ]);
  });

  it("records every selected option and compares multi-select answers as a set", async () => {
    const response = await submit({
      questionId: 102,
      selectedOptions: ["c", "a"],
    });

    expect(response.status).toBe(201);
    expect(responses[0]).toEqual(
      expect.objectContaining({
        selectedOptions: ["a", "c"],
        isCorrect: true,
        attemptNumber: 1,
      })
    );
  });

  it("retries a concurrent attempt-number conflict with a fresh number", async () => {
    const [first, second] = await Promise.all([
      submit({ questionId: 101, selectedOptions: ["b"] }),
      submit({ questionId: 101, selectedOptions: ["a"] }),
    ]);

    expect([first.status, second.status]).toEqual([201, 201]);
    expect(responses).toHaveLength(2);
    expect(responses.map((row) => row.attemptNumber).sort()).toEqual([1, 2]);
  });

  it("returns a conflict when the single retry also violates uniqueness", async () => {
    quizResponse.create
      .mockRejectedValueOnce(uniqueConstraintError())
      .mockRejectedValueOnce(uniqueConstraintError());
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await submit({
      questionId: 101,
      selectedOptions: ["a"],
    });

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({
      error: "Quiz response conflict",
    });
    expect(quizResponse.create).toHaveBeenCalledTimes(2);
    expect(responses).toHaveLength(0);
    expect(errorSpy).toHaveBeenCalledWith(
      "Quiz response attempt number conflict",
      expect.objectContaining({ userId: 42, lessonId: 7, questionId: 101 })
    );
    errorSpy.mockRestore();
  });

  it("rejects a submission without a session and creates no row", async () => {
    sessionUserId = null;

    const response = await submit({
      questionId: 101,
      selectedOptions: ["a"],
    });

    expect(response.status).toBe(401);
    expect(responses).toHaveLength(0);
  });

  it("logs identifying context when recording fails", async () => {
    const databaseError = new Error("database unavailable");
    quizResponse.create.mockRejectedValueOnce(databaseError);
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await submit({
      questionId: 101,
      selectedOptions: ["a"],
    });

    expect(response.status).toBe(500);
    expect(responses).toHaveLength(0);
    expect(quizResponse.create).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalledWith(
      "Failed to record quiz response",
      expect.objectContaining({
        userId: 42,
        lessonId: 7,
        questionId: 101,
        error: databaseError,
      })
    );
    errorSpy.mockRestore();
  });
});
