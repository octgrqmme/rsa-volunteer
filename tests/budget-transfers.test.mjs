import test from 'node:test';
import assert from 'node:assert/strict';
import {budgetBalances,budgetTransferSummary,filterBudgetTargets,validateBudgetTransfer} from '../public/budget-transfers.js';
import {budgetCanRemove,renderFinance} from '../public/finance.js';

const rows=[
  {id:'a',title:'รายการ A',category:'วัสดุ',planned:1000,actual:600,status:'จ่ายแล้ว'},
  {id:'b',title:'รายการ B',category:'วัสดุ',planned:500,actual:100,status:'จ่ายแล้ว'},
  {id:'c',title:'รายการใหม่',category:'วัสดุ',planned:0,actual:null,status:'วางแผน'}
];
const transfers=[
  {sourceBudgetId:'a',targetBudgetId:'c',amount:250,reason:'ซื้อวัสดุเพิ่มเติม'},
  {sourceBudgetId:'b',targetBudgetId:'c',amount:300,reason:'ซื้อวัสดุเพิ่มเติม'}
];
const helpers={heading:(title,subtitle,actions)=>`<h1>${title}</h1>${actions}`,addButton:()=>'',icon:()=>'',filters:()=>''};

test('multiple sources fund one new item without changing original project total',()=>{
  const {balances,original,adjusted,spent,remaining,moved}=budgetTransferSummary(rows,transfers);
  assert.equal(original,1500);assert.equal(adjusted,1500);assert.equal(spent,700);assert.equal(remaining,800);assert.equal(moved,550);
  assert.equal(balances.get('a').adjusted,750);assert.equal(balances.get('a').available,150);
  assert.equal(balances.get('b').adjusted,200);assert.equal(balances.get('b').available,100);
  assert.equal(balances.get('c').adjusted,550);assert.equal(balances.get('c').available,550);
});

test('allocation cannot reuse spent, moved, cancelled, duplicate, or target balance',()=>{
  const valid=validateBudgetTransfer(rows,transfers,'c',[{id:'a',amount:100},{id:'b',amount:50}],'ซื้อเพิ่มอีกครั้ง');
  assert.equal(valid.total,150);
  assert.throws(()=>validateBudgetTransfer(rows,transfers,'c',[{id:'a',amount:200}],'ซื้อเพิ่มอีกครั้ง'),/ไม่พอ/);
  assert.throws(()=>validateBudgetTransfer(rows,transfers,'c',[{id:'a',amount:10},{id:'a',amount:10}],'ซื้อเพิ่มอีกครั้ง'),/ซ้ำ/);
  assert.throws(()=>validateBudgetTransfer(rows,transfers,'c',[{id:'c',amount:10}],'ซื้อเพิ่มอีกครั้ง'),/ต้นทาง/);
  assert.throws(()=>validateBudgetTransfer([...rows,{id:'x',status:'ยกเลิก',planned:100}],transfers,'c',[{id:'x',amount:10}],'ซื้อเพิ่มอีกครั้ง'),/ต้นทาง/);
  assert.throws(()=>validateBudgetTransfer(rows,transfers,'c',[{id:'a',amount:0.001}],'ซื้อเพิ่มอีกครั้ง'),/ทศนิยม/);
});

test('financial dashboard shows adjusted line and immutable transfer history',()=>{
  const html=renderFinance({budget:rows,budgetTransfers:transfers},{...helpers});
  assert.match(html,/วงเงินหลังถัว/);
  assert.match(html,/งบเดิมตามรายการ/);
  assert.match(html,/หลังถัว ฿750/);
  assert.match(html,/ประวัติถัวงบ/);
  assert.match(html,/data-action="budget-transfer-open"/);
  assert.equal(budgetCanRemove(rows[2],transfers),false);
});

test('destination search matches Thai item names and categories but excludes cancelled items',()=>{
  const searchable=[
    {id:'water',title:'น้ำดื่มสำหรับค่าย',category:'อาหารและสวัสดิการ'},
    {id:'paint',title:'สีทาอาคาร',category:'ก่อสร้างและบำเพ็ญ'},
    {id:'old',title:'น้ำมันเก่า',category:'เชื้อเพลิง',status:'ยกเลิก'}
  ];
  assert.deepEqual(filterBudgetTargets(searchable,'น้ำ').map(row=>row.id),['water']);
  assert.deepEqual(filterBudgetTargets(searchable,'ก่อสร้าง สี').map(row=>row.id),['paint']);
  assert.deepEqual(filterBudgetTargets(searchable,'ไม่มี').map(row=>row.id),[]);
  assert.deepEqual(filterBudgetTargets(searchable,'').map(row=>row.id),['water','paint']);
});
