import {calculateBerlinYear,PRAYERS} from '../src/index.mjs';
const args=process.argv.slice(2);
const detail=args[0]==='--detail';
if(detail) args.shift();
const year=Number(args[0]??2027);
const mode=args[1]??'reconstructed-2027';
const result=calculateBerlinYear(year,{mode});
if(detail){
 process.stdout.write('date,prayer,time,instant,status\n'+result.days.flatMap(row=>PRAYERS.map(key=>[row.date,key,row.times[key],row.instants[key].replace(/\.000Z$/,'Z'),row.status[key]].join(','))).join('\n')+'\n');
}else{
 process.stdout.write('date,'+PRAYERS.join(',')+'\n'+result.days.map(row=>[row.date,...PRAYERS.map(k=>row.times[k])].join(',')).join('\n')+'\n');
}
