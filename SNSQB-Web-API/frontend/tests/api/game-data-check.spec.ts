import { test } from "./runner";
import { call } from "./client";
test("check game fixtures", async ({api}) => {
  const c = await api.get("student");
  for (const key of ["GET /sessions/my-submissions","GET /subjects","GET /games/my-predictions"]) {
    const data = await call(c,key,key.includes("submissions") ? {query:{limit:50}} : {});
    const rows = data.contents ?? data.value ?? data.items;
    if (Array.isArray(rows)) console.log(key,rows.map(x=>[x.session_id,x.subject_id,x.status,x.game_type,x.target_id].filter(v=>v!=null)).slice(0,25));
  }
});
