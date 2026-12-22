/* bc-work: Save pictures moved from Home to the Unfinished page: See all → Select → Select all. Leaves #contSave ready to tap. */
export async function openSave(pg){ if(await pg.isVisible('#contSave').catch(()=>false)) return;
  await pg.click('#contAll'); await pg.waitForSelector('.uf-row'); await pg.click('[data-uf-sel]'); await pg.click('[data-uf-sel]'); await pg.waitForFunction(()=>{ const b=document.getElementById('contSave'); return b&&!b.disabled&&b.getClientRects().length; }); }
