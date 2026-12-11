const assert = require('assert');
const R = require('../public/rules.js');
const prices = { goldPerGram: 164, silverPerGram: 2 };
// nisab
const n = R.nisabValues(prices);
assert.strictEqual(n.gold, 13940); assert.strictEqual(n.silver, 1224.72);
// 18k 40g -> 30g pure -> 4920
assert.strictEqual(R.goldItemValue({grams:40,karat:18}, 164), 4920);
// zakat basic: 10000 cash, 1000 debt, silver basis
let z = R.calculateZakat({prices, cash:10000, debtsDueNow:1000, nisabBasis:'silver', school:'hanafi'});
assert.strictEqual(z.net, 9000); assert.strictEqual(z.due, 225);
// gold basis below nisab
z = R.calculateZakat({prices, cash:10000, nisabBasis:'gold', school:'hanafi'});
assert.strictEqual(z.due, 0); assert(z.notes.some(x=>x.includes('silver nisab')));
// worn jewellery shafii excluded, hanafi included
const gi=[{grams:40,karat:18,worn:true}];
assert.strictEqual(R.calculateZakat({prices,cash:5000,goldItems:gi,school:'shafii'}).net,5000);
assert.strictEqual(R.calculateZakat({prices,cash:5000,goldItems:gi,school:'hanafi'}).net,9920);
assert.strictEqual(R.calculateZakat({prices,cash:5000,goldItems:gi,school:'shafii',jewelleryRule:'cautious'}).net,9920);
// retirement accessible 30% penalty+tax
assert.strictEqual(R.retirementZakatable(10000,30,'accessible'),7000);
assert.strictEqual(R.retirementZakatable(10000,30,'later'),0);
// fasts
let f = R.calculateFasts([{days:5,reason:'temporary'}],'hanafi',15); assert.strictEqual(f.fidya,0); assert.strictEqual(f.makeUp,5);
f = R.calculateFasts([{days:30,reason:'permanent'}],'hanafi',15); assert.strictEqual(f.fidya,450);
f = R.calculateFasts([{days:1,reason:'ateDeliberately'}],'hanafi',15); assert.strictEqual(f.kaffarah,900);
f = R.calculateFasts([{days:1,reason:'ateDeliberately'}],'shafii',15); assert.strictEqual(f.kaffarah,0);
// Several broken fasts: one Kaffarah for Hanafi, one per day otherwise.
f = R.calculateFasts([{days:3,reason:'ateDeliberately'},{days:1,reason:'intercourse'}],'hanafi',5); assert.strictEqual(f.kaffarahDays,1); assert.strictEqual(f.kaffarah,300);
f = R.calculateFasts([{days:3,reason:'ateDeliberately'}],'maliki',5); assert.strictEqual(f.kaffarahDays,3); assert.strictEqual(f.kaffarah,900);
f = R.calculateFasts([{days:2,reason:'intercourse'}],'shafii',5); assert.strictEqual(f.kaffarahDays,2);
f = R.calculateFasts([{days:3,reason:'delayed'}],'hanafi',15); assert.strictEqual(f.fidya,0);
f = R.calculateFasts([{days:3,reason:'delayed'}],'maliki',15); assert.strictEqual(f.fidya,45);
// ledger
const l = R.ledgerSummary({zakat:225,fitr:60,fidya:0,kaffarah:0},[{type:'zakat',amount:100},{type:'zakat',amount:125},{type:'fitr',amount:60},{type:'sadaqah',amount:20}]);
assert(l.settled); assert.strictEqual(l.sadaqah,20);
console.log('all rules tests passed');
