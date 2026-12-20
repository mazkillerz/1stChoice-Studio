/* Shared by the suites that save to the team (2.3.0): the Save sheet starts on My phone, so they choose Phone + Team.
   3.50.0 (folders + tags): a folder is always picked; col = a folder name taps that folder, any other word is added as a tag. */
const FOLDERS=['Stories','Posts','Restock','Occasions','Collabs','Games'];
export async function chooseTeam(pg,col='Suite'){
  await pg.evaluate(()=>document.querySelector('#saveWhere [data-where="team"]').click());
  await pg.waitForSelector('#teamCols [data-col]',{timeout:15000}); await pg.waitForTimeout(250);
  if(!col) return;
  if(FOLDERS.includes(col)){ await pg.evaluate(c=>document.querySelector('#teamCols [data-col="'+c+'"]').click(),col); return; }
  if(await pg.isHidden('#teamTagIn')) await pg.evaluate(()=>document.querySelector('#teamTags .fp-addtag').click()); await pg.fill('#teamTagIn',col); }
export const chooseMe=pg=>pg.evaluate(()=>document.querySelector('#saveWhere [data-where="me"]').click());
