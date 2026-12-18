const {test}=require("node:test");
const assert=require("node:assert/strict");
const {carryForYear,openingForYear,isVerified}=require("../public/year-v1.3.0.js");
const {dubaiToday,consumption}=require("../public/ejazati-core.js");

test("Dubai Jan 1 midnight and configured carry only, ignoring manual adjustment",()=>{
  assert.equal(dubaiToday(new Date("2026-12-31T19:59:59Z")),"2026-12-31");
  assert.equal(dubaiToday(new Date("2026-12-31T20:00:00Z")),"2027-01-01");
  const settings={base_balance:30,carried_balance:7,carry_expiry:null,balance_adjustment:88,year_opening_balance:999};
  assert.deepEqual(openingForYear(settings,2027),{base:30,carry:7,total:37});
  assert.deepEqual(openingForYear({...settings,carry_expiry:"2026-12-31"},2027),{base:30,carry:0,total:30});
  assert.equal(carryForYear({...settings,carry_expiry:"2027-01-01"},2027),7);
  assert.equal(carryForYear({...settings,carry_expiry:"2027-01-01"},2028),0);
});

test("only a verified current-year account balance is actionable",()=>{
  const uid="user-A",data={status:"ready",uid,year:2027},settings={user_id:uid,balance_year:2027};
  assert.equal(isVerified(data,settings,uid,2027),true);
  assert.equal(isVerified({...data,status:"error"},settings,uid,2027),false);
  assert.equal(isVerified({...data,status:"loading"},settings,uid,2027),false);
  assert.equal(isVerified(data,{...settings,balance_year:2026},uid,2027),false);
  assert.equal(isVerified(data,settings,uid,2028),false);
  assert.equal(isVerified(data,settings,"user-B",2027),false);
  assert.equal(isVerified(data,{...settings,user_id:"user-B"},uid,2027),false);
  assert.equal(isVerified(null,null,uid,2027),false);
});

test("overlapping and cross-year approved leaves count unique current-year working days, no drafts",()=>{
  const actual=[
    {deduct_from_balance:true,start_date:"2026-12-30",end_date:"2027-01-05"},
    {deduct_from_balance:true,start_date:"2027-01-04",end_date:"2027-01-06"},
    {deduct_from_balance:false,start_date:"2027-01-07",end_date:"2027-01-07"},
    {deduct_from_balance:true,start_date:"2026-12-01",end_date:"2026-12-30"}
  ];
  // Jan 1 holiday, Jan 2/3 weekends, Jan 4/5 used, Jan 6 reserved.
  assert.deepEqual(consumption(actual,"2027-01-06",[6,0],["2027-01-01"]),{used:2,reserved:1});
});
