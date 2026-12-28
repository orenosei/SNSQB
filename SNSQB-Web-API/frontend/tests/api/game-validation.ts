import { label, need, test } from "./runner";
import { call } from "./client";
import { enabled, env } from "./inputs";
import type { Row } from "./contract";

export function invalidGameInput(id: string, title: string, operation: string, body: Row) {
  test(label + id + " · " + title, async ({ api }) => {
    test.skip(env("VALIDATION") !== "1", "Bật SNSQB_TEST_VALIDATION=1 để kiểm tra đầu vào");
    test.skip(!enabled(operation), "Chưa bật thao tác ghi riêng cho " + operation);
    need("student");
    await call(await api.get("student"), operation, { body }, 400);
  });
}
