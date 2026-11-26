from scheduler import seed,generate,validate,demand,days
from datetime import date

def test_dataset():
 d=seed(); assert len(d['employees'])==36; assert len(d['brands'])==25
 assert len(days('2028-02'))==29

def test_absence_and_repair():
 d=seed(); r=generate(d,'2026-12'); day='2026-12-04'; e=r[day]['allocations'][0]['employee']; d['leaves'].append(dict(employee=e,date=day,status='L')); assert any(c['kind']=='availability' for c in validate(d,'2026-12',r)['conflicts']); new=generate(d,'2026-12',r,{day}); assert new[day]['status'][str(e)]=='L'; assert new['2026-12-05']==r['2026-12-05']

def test_calendar():
 d=seed(); r=dict(calendar='all',minimum=1); assert demand(r,date(2026,12,25),d)==1; r['calendar']='no_holidays'; assert demand(r,date(2026,12,25),d)==0

def test_shortage():
 d=seed(); r=generate(d,'2026-12'); r['2026-12-04']['allocations']=[]; assert any(c['kind']=='coverage' for c in validate(d,'2026-12',r)['conflicts'])

def test_holiday_status():
 d=seed(); r=generate(d,'2026-12'); day=r['2026-12-25']; assert 'H' in day['status'].values(); assert 'W' in day['status'].values()
 rules={x['id']:x for x in d['rules']}
 assert all(rules[a['rule']]['calendar']=='all' and day['status'][str(a['employee'])]=='W' for a in day['allocations'])
 assert validate(d,'2026-12',r)['valid']

def test_absence_types():
 for status in ['L','CO','U']:
  d=seed(); d['leaves']=[dict(employee=1,date='2026-12-04',status=status)]; r=generate(d,'2026-12'); day=r['2026-12-04']; assert day['status']['1']==status; assert all(a['employee']!=1 for a in day['allocations'])

def test_flexible_off():
 d=seed(); d['employees']=[dict(id=1,preferred=0,capacity=8,skills=['CS'])]; d['rules']=[dict(id='1-CS',process='CS',calendar='all',minimum=0,hours=2,day_min={'0':1})]; d['assignments']=[dict(employee=1,rule='1-CS')]; d['holidays']=[]
 r=generate(d,'2026-12'); assert r['2026-12-07']['status']['1']=='W'; assert r['2026-12-08']['status']['1']=='WO'; assert validate(d,'2026-12',r)['valid']


def test_incompatible_shifts():
 d=seed(); d['employees']=[dict(id=1,preferred=6,capacity=8,skills=['CS','ACC'])]; d['rules']=[dict(id='1-CS',process='CS',calendar='all',minimum=1,hours=2,shift='Morning'),dict(id='1-ACC',process='ACC',calendar='all',minimum=1,hours=2,shift='Night')]; d['assignments']=[dict(employee=1,rule=r['id']) for r in d['rules']]
 r=generate(d,'2026-12'); day=r['2026-12-04']; assert len(day['allocations'])==1
 assert any(c['kind']=='coverage' for c in validate(d,'2026-12',r)['conflicts'])
 day['allocations'].append(dict(employee=1,rule='1-ACC')); assert any(c['kind']=='shift' for c in validate(d,'2026-12',r)['conflicts'])
 d['rules'][1]['shift']='Morning'; assert not any(c['kind']=='shift' for c in validate(d,'2026-12',r)['conflicts'])

def test_capacity_conflict():
 d=seed(); r=generate(d,'2026-12'); d['employees'][0]['capacity']=1
 assert any(c['kind']=='capacity' for c in validate(d,'2026-12',r)['conflicts'])
