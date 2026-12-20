import {test,expect} from '@playwright/test';

// Local QA only; never transmit synthetic events to the analytics provider.
test.beforeEach(async({page})=>{
 await page.route('**/*',route=>{const url=new URL(route.request().url());return url.pathname.includes('/_vercel/insights')||url.hostname==='va.vercel-scripts.com'?route.fulfill({status:200,body:''}):route.continue();});
});

test('portfolio records no optional script before consent and remembers withdrawal',async({page})=>{
 await page.goto('/');
 await expect(page.getByRole('group',{name:'Portfolio visitor analytics permission'})).toHaveCount(0);
 await page.getByRole('button',{name:'Change optional analytics consent'}).click();
 await expect(page.getByRole('group',{name:'Portfolio visitor analytics permission'})).toBeVisible();
 await expect(page.locator('script[src*="_vercel/insights"]')).toHaveCount(0);
 await page.getByRole('button',{name:'Allow analytics'}).click();
 await expect(page.getByRole('button',{name:'Change optional analytics consent'})).toBeVisible();
 expect(await page.evaluate(()=>localStorage.getItem('hajihaz-portfolio-analytics-consent-v1'))).toBe('yes');
 await page.getByRole('button',{name:'Change optional analytics consent'}).click();
 await page.getByRole('button',{name:'No thanks'}).click();
 await page.waitForLoadState('domcontentloaded');
 expect(await page.evaluate(()=>localStorage.getItem('hajihaz-portfolio-analytics-consent-v1'))).toBe('no');
 await expect(page.locator('script[src*="_vercel/insights"]')).toHaveCount(0);
 await expect(page.getByRole('heading',{name:'BUILDING THE UNBUILT.',level:1,exact:true})).toBeVisible();
});

test('Do Not Track defeats previously saved consent',async({page})=>{
 await page.addInitScript(()=>{
  localStorage.setItem('hajihaz-portfolio-analytics-consent-v1','yes');
  Object.defineProperty(navigator,'doNotTrack',{get:()=> '1'});
 });
 await page.goto('/');
 await expect(page.getByRole('button',{name:'Change optional analytics consent'})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Allow analytics'})).toHaveCount(0);
 await expect(page.locator('script[src*="_vercel/insights"]')).toHaveCount(0);
});

test('decline persists and privacy control can reopen consent',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'Change optional analytics consent'}).click();
 await page.getByRole('button',{name:'No thanks'}).click();
 await page.reload();
 await expect(page.getByRole('button',{name:'Change optional analytics consent'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Allow analytics'})).toHaveCount(0);
 await expect(page.locator('script[src*="_vercel/insights"]')).toHaveCount(0);
 await page.getByRole('button',{name:'Change optional analytics consent'}).click();
 await expect(page.getByRole('button',{name:'Allow analytics'})).toBeVisible();
});

test('dismissal is not consent and cross-tab withdrawal stops the optional provider',async({page,context})=>{
 await context.route('**/_vercel/insights/**',route=>route.fulfill({status:200,body:''}));
 await page.goto('/');
 await page.getByRole('button',{name:'Change optional analytics consent'}).click();
 await page.getByRole('button',{name:'Close'}).click();
 expect(await page.evaluate(()=>localStorage.getItem('hajihaz-portfolio-analytics-consent-v1'))).toBeNull();
 await page.getByRole('button',{name:'Change optional analytics consent'}).click();
 await page.getByRole('button',{name:'Allow analytics'}).click();
 const second=await context.newPage();
 await second.goto('/');
 await second.getByRole('button',{name:'Change optional analytics consent'}).click();
 await second.getByRole('button',{name:'No thanks'}).click();
 await expect.poll(()=>page.evaluate(()=>localStorage.getItem('hajihaz-portfolio-analytics-consent-v1'))).toBe('no');
 await page.getByRole('button',{name:'Change optional analytics consent'}).click();
 await expect(page.getByRole('button',{name:'Allow analytics'})).toBeVisible();
 await second.close();
});
