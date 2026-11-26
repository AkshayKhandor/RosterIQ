from datetime import date, timedelta
import calendar
from collections import defaultdict

PROCESSES=['CS','ACC','NDR','Retention']
def seed():
    employees=[dict(id=i,name=f'Employee {i:02}',pod=(i-1)%4+1,preferred=(i-1)%7,capacity=8,skills=PROCESSES.copy()) for i in range(1,37)]
    brands=[]; rules=[]; assignments=[]; n=1
    for b in range(1,26):
        count=1 if b<=20 else 2 if b<=23 else 3
        ids=list(range(n,n+count)); n+=count
        brands.append(dict(id=b,name=f'Brand {b:02}',pod=employees[ids[0]-1]['pod']))
        for j,p in enumerate(PROCESSES[:2 if count==1 else 3]):
            rid=f'{b}-{p}'; minimum=2 if b==25 and j==0 else 1
            rules.append(dict(id=rid,brand=b,process=p,calendar=['all','no_holidays','no_sundays'][(b+j)%3],minimum=minimum,hours=2,day_min={},shift='General'))
            for e in (ids[:2] if minimum==2 else [ids[j%count]]): assignments.append(dict(employee=e,rule=rid))
    return dict(employees=employees,brands=brands,pods=[dict(id=i,name=f'Pod {i}',lead=i) for i in range(1,5)],rules=rules,assignments=assignments,holidays=['2026-12-25'],leaves=[],rosters={})

def days(month):
    y,m=map(int,month.split('-')); return [date(y,m,d) for d in range(1,calendar.monthrange(y,m)[1]+1)]
def demand(r,d,data):
    if r['calendar']!='all' and str(d) in data['holidays']: return 0
    if r['calendar']=='no_sundays' and d.weekday()==6: return 0
    return int(r.get('day_min',{}).get(str(d.weekday()),r['minimum']))
def unavailable(data,e,d):
    return next((l['status'] for l in data['leaves'] if l['employee']==e and l['date']==str(d)),None)
def eligible(data,e,r):
    return r['process'] in e['skills'] and (any(a['employee']==e['id'] and a['rule']==r['id'] for a in data['assignments']) or not any(a['employee']==e['id'] for a in data['assignments']))
def weeks(month):
    groups = defaultdict(list)
    for d in days(month):
        groups[d - timedelta(days=d.weekday())].append(d)
    return list(groups.values())


def shift(r):
    return r.get('shift', 'General')

def allocate_day(data, d, status):
    status = dict(status)
    used = defaultdict(int)
    allocations = []
    assigned_shift = {}
    for r in sorted(data['rules'], key=lambda r: -demand(r,d,data)):
        candidates = [e for e in data['employees'] if status[str(e['id'])]=='W'
                      and eligible(data,e,r) and used[e['id']]+r['hours']<=e['capacity']
                      and assigned_shift.get(e['id'],shift(r))==shift(r)]
        candidates.sort(key=lambda e:(not any(a['employee']==e['id'] and a['rule']==r['id'] for a in data['assignments']),used[e['id']],e['id']))
        for e in candidates[:demand(r,d,data)]:
            allocations.append(dict(employee=e['id'],rule=r['id']))
            used[e['id']]+=r['hours']
            assigned_shift[e['id']]=shift(r)
    if str(d) in data['holidays']:
        working = {a['employee'] for a in allocations}
        for i in status:
            if status[i]=='W' and int(i) not in working:
                status[i]='H'
    return dict(status=status, allocations=allocations)


def generate(data,month,previous=None,only=None):
    roster = dict(previous or {})
    if only is not None:
        # Repair only requested dates, preserving existing weekly-off choices.
        for d in days(month):
            k=str(d)
            if k not in only: continue
            old=roster.get(k,{}).get('status',{})
            status={str(e['id']): unavailable(data,e['id'],d) or ('WO' if old.get(str(e['id']))=='WO' else 'W') for e in data['employees']}
            roster[k]=allocate_day(data,d,status)
        return roster
    for week in weeks(month):
        plan={d:{str(e['id']): unavailable(data,e['id'],d) or 'W' for e in data['employees']} for d in week}
        for e in data['employees']:
            i=str(e['id']); preferred=e['preferred']
            if not any(d.weekday()==preferred for d in week): continue
            choices=[d for d in week if plan[d][i]=='W']
            if choices:
                off=min(choices,key=lambda d:abs(d.weekday()-preferred))
                plan[off][i]='WO'
        results={d:allocate_day(data,d,plan[d]) for d in week}
        needs={d:sum(demand(r,d,data) for r in data['rules']) for d in week}
        # Move an off only if the two affected days gain coverage overall.
        for e in data['employees']:
            if all(len(results[d]['allocations'])==needs[d] for d in week): break
            i=str(e['id'])
            off=next((d for d in week if plan[d][i]=='WO'),None)
            if off is None or len(results[off]['allocations'])==needs[off]: continue
            best=None; gain=0
            for target in week:
                if plan[target][i]!='W': continue
                first=dict(plan[off]); second=dict(plan[target])
                first[i]='W'; second[i]='WO'
                x=allocate_day(data,off,first); y=allocate_day(data,target,second)
                improvement=len(x['allocations'])+len(y['allocations'])-len(results[off]['allocations'])-len(results[target]['allocations'])
                if improvement>gain:
                    best=(target,x,y); gain=improvement
            if best:
                target,x,y=best
                plan[off][i]='W'; plan[target][i]='WO'
                results[off]=x; results[target]=y
        roster.update({str(d):results[d] for d in week})
    return roster

def validate(data,month,roster):
    conflicts=[]; required=covered=0
    em={e['id']:e for e in data['employees']}; rules={r['id']:r for r in data['rules']}
    for d in days(month):
        k=str(d); day=roster.get(k,{}); status=day.get('status',{}); counts=defaultdict(set); used=defaultdict(int); seen=set(); shifts=defaultdict(set)
        def flag(kind,message,**kw): conflicts.append(dict(date=k,kind=kind,message=message,**kw))
        for i,e in em.items():
            s=status.get(str(i)); off=unavailable(data,i,d)
            if s not in ['W','WO','L','CO','U','H']: flag('status','Missing or invalid status',employee=i)
            if off and s!=off: flag('availability','Approved absence not respected',employee=i)
        for a in day.get('allocations',[]):
            i,rid=a['employee'],a['rule']; e=em.get(i); r=rules.get(rid)
            if not e or not r or (i,rid) in seen: flag('allocation','Unknown or duplicate allocation'); continue
            seen.add((i,rid))
            if status.get(str(i))!='W' or unavailable(data,i,d) or not eligible(data,e,r) or not demand(r,d,data): flag('allocation','Ineligible or unavailable allocation',employee=i,rule=rid); continue
            used[i]+=r['hours']; counts[rid].add(i); shifts[i].add(shift(r))
        for i, assigned in shifts.items():
            if len(assigned)>1: flag('shift', 'Incompatible shifts: '+', '.join(sorted(assigned)), employee=i)
        for i,h in used.items():
            if h>em[i]['capacity']: flag('capacity',f'{h} hours exceeds capacity',employee=i)
        for r in rules.values():
            need=demand(r,d,data); have=len(counts[r['id']]); required+=need; covered+=min(need,have)
            if have<need:
                backups=[e['id'] for e in em.values() if status.get(str(e['id']))=='W' and not unavailable(data,e['id'],d) and eligible(data,e,r) and e['id'] not in counts[r['id']] and used[e['id']]+r['hours']<=e['capacity'] and shifts[e['id']].issubset({shift(r)})]
                flag('coverage',f"{r['id']}: {have}/{need} staff",rule=r['id'],backups=backups)
    for week in weeks(month):
        for i,e in em.items():
            if not any(d.weekday()==e['preferred'] for d in week): continue
            if not any(not unavailable(data,i,d) for d in week): continue
            count=sum(roster.get(str(d),{}).get('status',{}).get(str(i))=='WO' for d in week)
            if count<1:
                conflicts.append(dict(date=str(week[0]),kind='weekly_off',message='Weekly off missing',employee=i))
    return dict(conflicts=conflicts,required=required,covered=covered,valid=not conflicts)
