// Independent Meeus/NOAA implementation: https://gml.noaa.gov/grad/solcalc/calcdetails.html
export const DAY=86400000, RAD=Math.PI/180;
const sin=x=>Math.sin(x*RAD),cos=x=>Math.cos(x*RAD);
export const LOCATION=Object.freeze({latitude:52.52,longitude:13.375,timeZone:'Europe/Berlin'});
export const TEMKIN=Object.freeze({fajr:0,sunrise:-7,dhuhr:5,asr:4,maghrib:7,isha:0});
export const PRAYERS=Object.freeze(['fajr','sunrise','dhuhr','asr','maghrib','isha']);
export function solar(epoch, {shiftSeconds=0,declinationArcseconds=0,position=LOCATION}={}){
 const jd=epoch/DAY+2440587.5;
 const t=(jd-2451545)/36525;
 const L=(280.46646+t*(36000.76983+t*.0003032))%360;
 const g=357.52911+t*(35999.05029-.0001537*t);
 const e=.016708634-t*(.000042037+.0000001267*t);
 const c=sin(g)*(1.914602-t*(.004817+.000014*t))+sin(2*g)*(.019993-.000101*t)+sin(3*g)*.000289;
 const w=125.04-1934.136*t;
 const lambda=L+c-.00569-.00478*sin(w);
 const ob=23+(26+(21.448-t*(46.815+t*(.00059-t*.001813)))/60)/60+.00256*cos(w);
 // Compute EOT with the unmodified orbital parameters; apply the shared
 // fitted perturbations only to declination and transit, not to angles.
 const dec=Math.asin(sin(ob)*sin(lambda))+declinationArcseconds*RAD/3600;
 const y=Math.tan(ob*RAD/2)**2;
 const eq=4/RAD*(y*sin(2*L)-2*e*sin(g)+4*e*y*sin(g)*cos(2*L)-.5*y*y*sin(4*L)-1.25*e*e*sin(2*g));
 const noon=720-4*position.longitude-eq+shiftSeconds/60;
 const lat=position.latitude*RAD;
 function event(alt,side){
  const c=(Math.sin(alt)-Math.sin(lat)*Math.sin(dec))/(Math.cos(lat)*Math.cos(dec));
  return Math.abs(c)>1?null:noon+side*4/RAD*Math.acos(c);
 }
 return {sunrise:event(-.833*RAD,-1),maghrib:event(-.833*RAD,1),fajr:event(-18*RAD,-1),isha:event(-16*RAD,1),dhuhr:noon,asr:event(Math.atan(1/(1+Math.tan(Math.abs(lat-dec)))),1),noon,dec};
}
export function religiousNightRatio(anchor){
 if(anchor.fajr===null||anchor.maghrib===null||anchor.sunrise===null)throw new RangeError('No valid dawn anchor');
 return (1440+anchor.fajr-anchor.maghrib)/(3*(1440+anchor.sunrise-anchor.maghrib));
}
export function estimatedTwilight(raw,ratio,prayer){
 const adjustedRise=raw.sunrise+TEMKIN.sunrise;
 const adjustedSet=raw.maghrib+TEMKIN.maghrib;
 const night=1440+adjustedRise-adjustedSet;
 return prayer==='fajr'?adjustedRise-ratio*(18/16)*night:adjustedSet+ratio*night;
}
