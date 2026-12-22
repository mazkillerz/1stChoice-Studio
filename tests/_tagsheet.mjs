/* The Filter sheet (assets/tagfilter.js) from a test. btn: '.tp-head .tf-btn' (Templates), '#tagBtn' (Saved), '#crTags' (Create).
   listTags → [{t,n,past}], pickTags → sets exactly these tags; both leave the sheet closed. picked() = the tags on now, read from the sheet. */
export const TPL='.tp-head .tf-btn', SAVED='#tagBtn', CREATE='#crTags';
const DLG='dialog.tf-dlg[open]';
export async function openSheet(pg,btn){ await pg.waitForSelector(btn+':not([hidden])',{timeout:15000}); await pg.locator(btn).first().click(); await pg.waitForSelector(DLG+' [data-ok]',{timeout:8000}); }
export async function closeSheet(pg){ await pg.locator(DLG+' [data-ok]').click(); await pg.waitForFunction(()=>!document.querySelector('dialog.tf-dlg[open]'),null,{timeout:8000});
  await pg.evaluate(()=>new Promise(r=>{ const N=window.Studio&&Studio.nav, end=()=>requestAnimationFrame(()=>setTimeout(r,0)); N&&N.idle?N.idle(end):end(); })); }   // the choice is applied on the dialog's close event, a moment after it is gone
const read=pg=>pg.$$eval(DLG+' .tf-chip',l=>l.map(c=>({t:c.dataset.t,n:+c.querySelector('i').textContent,past:!!c.closest('.tf-past'),on:c.getAttribute('aria-pressed')==='true',h:c.offsetHeight})));
export async function listTags(pg,btn){ if(!await pg.locator(btn).isVisible().catch(()=>false)) return []; await openSheet(pg,btn); const l=await read(pg); await closeSheet(pg); return l; }
export const picked=async(pg,btn)=>(await listTags(pg,btn)).filter(x=>x.on).map(x=>x.t);
export async function pickTags(pg,btn,tags){ await openSheet(pg,btn);
  if(await pg.locator(DLG+' [data-clear]').isVisible()) await pg.locator(DLG+' [data-clear]').click();
  for(const t of tags){ const c=pg.locator(DLG+' [data-t="'+t+'"]'); if(!await c.isVisible()) await pg.locator(DLG+' .tf-past summary').click(); await c.click(); }
  await closeSheet(pg); }
