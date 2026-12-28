import { expect, ok, signIn, test } from "./fixtures";
import { installSocialMock, socialState } from "./social-fixture";
test("Explore keeps long results and profile actions within every responsive layout", async ({page}) => {
 await installSocialMock(page, socialState());
 await page.route("**/api/v1/sessions/my-enrolled-course-classes**", route => route.fulfill({ json: ok([]) }));
 await page.route("**/api/v1/games/leaderboard?*", route => route.fulfill({ json: ok({ entries: [] }) }));
 const giant = "https://example.test/" + "duongdan".repeat(42);
 const question = (id:number,content:string) => ({ type:"QUESTION", question:{question_id:id,content,subject_name:"Công nghệ Web",session_id:12} });
 const data: Record<string,unknown[]> = {
 SUBJECT:[{type:"SUBJECT",subject:{subject_id:7,subject_name:"Công nghệ Web và dịch vụ trực tuyến",subject_code:"IT4409"}}],
 USER:[{type:"USER",user:{user_id:202,full_name:"Trần Hoàng Nam "+ "Tendai".repeat(14),bio:giant,role:"STUDENT"}}],
 QUESTION:[question(1,"DNS có vai trò gì trên Web?"),question(2,"DNS có vai trò gì trên Web?"),question(3,"Thiết kế Web đáp ứng sử dụng tính năng nào của CSS để thích nghi với chiều rộng màn hình?"),question(4,"Giao thức truyền siêu văn bản phổ biến nhất là gì?")],
 SESSION:[{type:"SESSION",session:{session_id:12,title:"Ôn tập Công nghệ Web và thiết kế giao diện thích ứng " + "TieuDeRatDai".repeat(7),subject_name:"Công nghệ Web",question_count:18,content:giant}}],
 POST:[{type:"POST",post:{post_id:10,content:"Trao đổi về Web"}}],
 };
 await page.route("**/api/v1/search?**",r=>{ const q=new URL(r.request().url()).searchParams;const items=data[q.get("type")||""]||[];return r.fulfill({json:ok({items:items.slice(0, Number(q.get("limit")) || 10),total_hits:items.length,pagination:{has_next:false}})});});
 await signIn(page);
 for(const width of [1920,1440,1280,768,390]){
  await page.setViewportSize({width,height:900});
  for(const type of ["ALL","USER","POST","QUESTION","SESSION","SUBJECT"]){
   await page.evaluate(type=>{history.pushState({}, "", "/search?query=web&type="+type);window.dispatchEvent(new PopStateEvent("popstate"));},type);
   await expect(page.locator('.explore-result-group').first()).toBeVisible();
   if(type==="ALL") await expect(page.locator('.explore-result-group')).toHaveCount(5);
   if(type==="USER") await expect(page.locator('.x-user-row-actions a')).toBeVisible();
   if(type==="ALL"){
    await expect(page.locator('[data-kind="QUESTION"] article')).toHaveCount(3);
    await expect(page.locator('.explore-universal')).toBeVisible();
    const columns=await page.locator('.explore-universal').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(" ").length);
    expect(columns).toBe(width>990 ? 2 : 1);
   }
   if(type==="QUESTION") await expect(page.locator('[data-kind="QUESTION"] article')).toHaveCount(4);
   if (type==="USER") {
    const bio=await page.locator('.x-user-row-description').evaluate(el=>({lines:getComputedStyle(el).webkitLineClamp, fits:el.scrollWidth<=el.clientWidth+1}));
    expect(bio).toEqual({lines:"2",fits:true});
   }
   const fitsViewport = await page.locator(".explore-result-group article, .x-user-row-actions a").evaluateAll(elements =>
    elements.every(element => {
     const bounds = element.getBoundingClientRect();
     const group = element.closest(".explore-result-group")!.getBoundingClientRect();
     return bounds.left >= group.left - 1 && bounds.right <= Math.min(group.right, innerWidth) + 1;
    }));
   expect(fitsViewport, `${width} ${type}`).toBe(true);
   expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
 }
 await page.evaluate(() => {
  history.pushState({}, "", "/search?query=web&type=ALL");
  window.dispatchEvent(new PopStateEvent("popstate"));
  document.documentElement.dataset.theme = "dark";
 });
 await expect(page.locator(".explore-result-group")).toHaveCount(5);
 await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
 await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
 const header = page.locator(".x-sticky-header");
 await expect(header.getByRole("heading", { name: "Khám phá" })).toBeInViewport();
 await expect(header.getByRole("combobox", { name: "Từ khóa tìm kiếm" })).toBeInViewport();
 await expect(header).toHaveCSS("backdrop-filter", "blur(12px)");
 await expect(header).toHaveCSS("background-color", "rgba(0, 0, 0, 0.65)");
 const top = await header.evaluate(element => element.getBoundingClientRect().top);
 const mobileHeader = await page.locator(".x-mobile-bar").evaluate(element => element.getBoundingClientRect().bottom);
 expect(top).toBeGreaterThanOrEqual(mobileHeader - 1);
});
