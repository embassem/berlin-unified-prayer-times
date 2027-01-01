#!/usr/bin/env python3
"""Reproduce the 2027 profile from a user-supplied lawful calendar CSV.
Development tool only; install numpy and scipy separately.
No reference table is included or fetched.
"""
import argparse, csv, datetime as dt, json
from pathlib import Path
from zoneinfo import ZoneInfo
import numpy as np
from scipy.optimize import linprog
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument("reference",type=Path)
parser.add_argument("--profile-out",type=Path)
parser.add_argument("--private-deltas-out",type=Path)
args=parser.parse_args()
ref=list(csv.DictReader(args.reference.open()))
days=[dt.date.fromisoformat(r['date']) for r in ref]
assert days==[dt.date(2027,1,1)+dt.timedelta(days=i) for i in range(365)], 'Require all 365 published 2027 local dates'
def utc(d,t):
 h,m=map(int,t.split(':'))
 return h*60+m-int(dt.datetime.combine(d,dt.time(h,m),ZoneInfo('Europe/Berlin')).utcoffset().total_seconds()/60)
obs=np.array([utc(d,r['isha']) for d,r in zip(days,ref)])
def ix(md):
 a,b=map(int,md.split('-'));return (dt.date(2027,a,b)-days[0]).days
def count(yhat,y,idx):return (int(np.sum(np.abs((yhat-y)[idx])<.5)),len(idx),float(np.max(np.abs((yhat-y)[idx]))))
def lpfit(X,y,train):
 n=X.shape[1];t=X[train];v=y[train];o=np.ones(len(train))
 res=linprog(np.r_[np.zeros(n),1.],A_ub=np.vstack([np.column_stack([t,-o]),np.column_stack([-t,-o])]),b_ub=np.r_[v,-v],bounds=[(None,None)]*n+[(0,None)],method='highs')
 assert res.success
 return res.x[:-1],res.x[-1]
winter=np.array([i for i,d in enumerate(days) if (d.month,d.day)<=(4,19) or (d.month,d.day)>=(8,23)])
def astro_for(year,lat=52.52,lon=13.375,angle=16,shift=0):
 # NOAA calculation extended to fractional date via independent JD (sample hour)
 # day of year constant to map month-day on a historic calendar
 jd=np.array([dt.date(year,d.month,d.day).toordinal()+1721424.5+shift for d in days])
 T=(jd-2451545)/36525;L=(280.46646+T*(36000.76983+T*.0003032))%360;g=357.52911+T*(35999.05029-.0001537*T);e=.016708634-T*(.000042037+.0000001267*T)
 rad=np.pi/180
 c=np.sin(g*rad)*(1.914602-T*(.004817+.000014*T))+np.sin(2*g*rad)*(.019993-.000101*T)+np.sin(3*g*rad)*.000289
 omega=125.04-1934.136*T
 a=L+c-.00569-.00478*np.sin(omega*rad)
 ob=23+(26+(21.448-T*(46.815+T*(.00059-T*.001813)))/60)/60+.00256*np.cos(omega*rad)
 d=np.arcsin(np.sin(ob*rad)*np.sin(a*rad));y=np.tan(ob*rad/2)**2
 E=4/rad*(y*np.sin(2*L*rad)-2*e*np.sin(g*rad)+4*e*y*np.sin(g*rad)*np.cos(2*L*rad)-.5*y*y*np.sin(4*L*rad)-1.25*e*e*np.sin(2*g*rad))
 noon=720-4*lon-E
 def event(depression,side):
  co=(np.sin(-depression*rad)-np.sin(lat*rad)*np.sin(d))/(np.cos(lat*rad)*np.cos(d))
  return noon+side*4/rad*np.arccos(np.clip(co,-1,1))
 return event(angle,1),event(.833,1),event(.833,-1),d,noon
keys=['fajr','sunrise','dhuhr','asr','maghrib','isha']
allobs={k:np.array([utc(day,r[k]) for day,r in zip(days,ref)]) for k in keys}
_,s,r,dec,noon=astro_for(2023)
lat=52.52*np.pi/180
def calculate(dec,noon):
 def event(alt,side):
  co=(np.sin(alt)-np.sin(lat)*np.sin(dec))/(np.cos(lat)*np.cos(dec))
  return noon+side*4*180/np.pi*np.arccos(np.clip(co,-1,1))
 return {'fajr':event(-18*np.pi/180,-1),'sunrise':event(-.833*np.pi/180,-1)-7,'dhuhr':noon+5,'asr':event(np.arctan(1/(1+np.tan(np.abs(lat-dec)))),1)+4,'maghrib':event(-.833*np.pi/180,1)+7,'isha':event(-16*np.pi/180,1)}
base=calculate(dec,noon)
phase=2*np.pi*np.arange(365)/365.2422
masks={'fajr':np.array([i for i,d in enumerate(days) if (d.month,d.day)<=(4,18) or (d.month,d.day)>=(8,29)]),'isha':winter}
normal={k:masks.get(k,np.arange(365)) for k in keys}
baseD=calculate(dec+1e-6,noon)
actual=np.concatenate([allobs[k][normal[k]] for k in keys]);model=np.concatenate([base[k][normal[k]] for k in keys])
ordinals=np.concatenate([normal[k] for k in keys]);train=np.flatnonzero(ordinals%2==0);hold=np.flatnonzero(ordinals%2==1)
n=5
phaseX=np.column_stack([np.ones(365)]+[f(j*phase) for j in range(1,n+1) for f in (np.sin,np.cos)])
X=np.vstack([np.column_stack([phaseX/60,phaseX*((baseD[k]-base[k])/1e-6*(np.pi/180/3600))[:,None]])[normal[k]] for k in keys])
p,e=lpfit(X,actual-model,train);pf,ef=lpfit(X,actual-model,np.arange(len(actual)))
def predict(co):
 c=phaseX@co[:11]/60;d=phaseX@co[11:]*np.pi/180/3600
 return calculate(dec+d,noon+c),c,d
pred,c,d=predict(pf);held,_,_=predict(p)
print('shared nonlinear all normal',count(np.concatenate([pred[k][normal[k]] for k in keys]),actual,np.arange(len(actual))),'shift seconds max',max(abs(c))*60,'decl arcseconds max',max(abs(d))*180/np.pi*3600)
anchor=ix('05-18');ratio=(1440+base['fajr'][anchor]-s[anchor])/(3*(1440+r[anchor]-s[anchor]))
cap={'fajr':r-7-ratio*(18/16)*(1440+r-s-14),'isha':s+7+ratio*(1440+r-s-14)}
params={'solarTemplateYear':2023,'latitude':52.52,'longitude':13.375,'timezone':'Europe/Berlin','fajrAngle':18,'ishaAngle':16,'horizonAngle':.833,'asrShadowFactor':1,'temkinMinutes':dict(zip(keys,[0,-7,5,4,7,0])),'ratio':ratio,'anchor':'05-18','fourierPeriod':365.2422,'solarTimeSecondsCoefficients':pf[:11].tolist(),'solarDeclinationArcsecondCoefficients':pf[11:].tolist(),'transitions':{}}
regions={'fajr':{'spring':('04-19','05-16'),'core':('05-17','07-27'),'autumn':('07-28','08-28')},'isha':{'spring':('04-20','05-19'),'core':('05-20','07-28'),'autumn':('07-29','08-22')}}
for k,reg in regions.items():
 params['transitions'][k]={}
 for name,(start,end) in reg.items():
  idx=np.arange(ix(start),ix(end)+1)
  if name=='core':
   pred[k][idx]=cap[k][idx];held[k][idx]=cap[k][idx]
   params['transitions'][k][name]={'first':start,'last':end}
  else:
   x=np.column_stack([np.ones(len(idx)),np.linspace(0,1,len(idx))])
   p,e=lpfit(x,allobs[k][idx],np.arange(len(idx)));q,err=lpfit(x,allobs[k][idx],np.flatnonzero(idx%2==0))
   pred[k][idx]=x@p;held[k][idx]=x@q
   params['transitions'][k][name]={'first':start,'last':end,'interceptUtcMinutes':p[0],'changeOverPeriodMinutes':p[1]}
print('ratio',ratio)
total=0;ht=0
for k in keys:
 f=count(pred[k],allobs[k],np.arange(365));h=count(held[k],allobs[k],np.arange(365)[1::2]);print(k,'full',f,'hold',h);total+=f[0];ht+=h[0]
print('TOTAL',total,'/',2190,'HOLD',ht,'/',1092)
params['score']={'full':int(total),'total':2190,'holdout':int(ht),'holdoutTotal':1092}
if args.profile_out:args.profile_out.write_text(json.dumps(params,indent=2)+'\n')
if args.private_deltas_out:
 with args.private_deltas_out.open('w') as f:
  w=csv.writer(f);w.writerow(['date','prayer','published_utc_minutes','fit_utc_minutes','fit_delta_minutes','holdout_prediction_utc_minutes','holdout_delta_minutes'])
  for i,date in enumerate(days):
   for k in keys:
    rounded=int(np.floor(pred[k][i]+.5));hd=int(np.floor(held[k][i]+.5)) if i%2 else ''
    w.writerow([date,k,int(allobs[k][i]),rounded,rounded-int(allobs[k][i]),hd,hd-int(allobs[k][i]) if i%2 else ''])
assert total==2190, 'Exact 2027 training fit failed'
