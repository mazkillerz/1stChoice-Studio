# wb-defaults (26 Dec 2026)
## Cans: the brief's "old label" files already have the newest label
3.48.0 (18 Dec) replaced `classic_can*`, `passion_can*` and `cans_pair*` in place. Compared pixel by pixel with `*_can_2026*`: same photo, same label, but the plain ids are 2600 px tall and the 2026 ids 1390 px.
So: no new pair, no change of default ids (it would halve the quality of close-ups), no "Old label" group (it would be untrue), no stamp in Restock recipes. Only the template previews were stale: they still showed the label from October.
Groups are now "Cans · newest label (HD)" and "Cans · newest label (small copies)". guide.js uses the HD ids (sharper in print).
## Words: old → new
| Where | Old | New |
| --- | --- | --- |
| Headline and Button pickers | اطلب الحين | taken out |
| Offer tool, first button | اطلب الحين | الخريطة في البايو |
| Create: Offer, button | اطلب الحين | الخريطة في البايو |
| Create: Coffee type post, button | اطلب الحين | الخريطة في البايو |
| Create: Restock story + Restock post, button | اطلب الحين | شوف أقرب نقطة بيع لك |
| Create: Chat, last slide button | اطلب الحين | وين تلقانا؟ |
| Create: How to order → "How to reach us", headline | اطلب الحين | وين تلقانا؟ |
Rules: «اطلب الحين», «اطلب الآن», "order now" → swap «وين تلقانا؟». ج endings, whole words only (`exact:true`, new in assets/rules.js, so فلج is safe): لأنج → لأنش; hint without a swap: لج عندج شلونج عليج معاج وياج حقج عشانج علبتج قهوتج يومج.
## Guide examples (tests/guide-shots.mjs)
- Shipped templates: gt-launch, gt-winner (our own photo and handle in the frame), gt-voucher, story-morning (dec26-photo-morning), story-pick (dec26-photo-choice), story-ice, nd-greeting.
- Rebuilt from kit art with the saved design's words, because the design is only in the cloud: mla-goats, mla-fruit, mla-mocha, mla-word, new-label, coffee-journey, game-intro, game-1, game-poll, passion-post, story-where. To use the real ones: put each recipe in a folder as `<name>.json` and run `node tests/guide-shots.mjs --docs=<folder>`.
## Still showing the October label
The example photos in `brands/1stchoice/samples/` (pair, hands, tall, …), seen in Offer / Photo story / Collage previews. Needs new photos from the owner.
Drawn cans (GTA VI pack, coffee tree) are simplified drawings, not the label.
