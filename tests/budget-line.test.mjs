import test from 'node:test';
import assert from 'node:assert/strict';
import { calculatedBudgetLineTotal, isAutomaticBudgetTotal, syncBudgetTotalInput } from '../public/budget-line.js';

test('quantity and unit price calculate an item total to two decimal places',()=>{
  assert.equal(calculatedBudgetLineTotal(3,19.95),59.85);
  assert.equal(calculatedBudgetLineTotal(0,120),0);
  assert.equal(calculatedBudgetLineTotal('',120),null);
  assert.equal(calculatedBudgetLineTotal(3,''),null);
  assert.equal(calculatedBudgetLineTotal(-1,120),null);
  assert.equal(isAutomaticBudgetTotal(null,3,20),true);
  assert.equal(isAutomaticBudgetTotal(60,3,20),true);
  assert.equal(isAutomaticBudgetTotal(75,3,20),false);
});

test('automatic total follows quantity changes without overwriting manual overrides',()=>{
  const qty={value:'2'},price={value:'100'},total={value:'',dataset:{autoTotal:'true'}};
  syncBudgetTotalInput(total,qty,price);
  assert.equal(total.value,'200');
  qty.value='3';syncBudgetTotalInput(total,qty,price,qty);
  assert.equal(total.value,'300');
  total.value='350';syncBudgetTotalInput(total,qty,price,total);
  assert.equal(total.dataset.autoTotal,'false');
  qty.value='4';syncBudgetTotalInput(total,qty,price,qty);
  assert.equal(total.value,'350');
  total.value='';syncBudgetTotalInput(total,qty,price,total);
  assert.equal(total.dataset.autoTotal,'true');
  assert.equal(total.value,'400');
  price.value='';syncBudgetTotalInput(total,qty,price,price);
  assert.equal(total.value,'');
});
