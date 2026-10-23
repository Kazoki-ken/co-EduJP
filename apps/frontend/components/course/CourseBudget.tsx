'use client';
import { useEffect,useState } from 'react';
import api from '@/lib/api';
import styles from './CourseWorkspace.module.css';
type Budget = {status:'READY'|'UNAVAILABLE';stale:boolean;chargesUSD:number|null;couponUsageUSD?:number|null;couponBalanceUSD?:number|null;checkedAt?:string|null;period?:string;alerts:{thresholdUSD:15|20;amountUSD:number;sourceField:'ThisMonthCharges'|'MonthlyCouponUsage';createdAt:string}[]};
const money=(value:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(value);
export function CourseBudget(){
 const [value,setValue]=useState<Budget|null>(null);
 useEffect(()=>{let alive=true;const load=()=>api.get<Budget>('/courses/staff/billing').then(({data})=>{if(alive)setValue(data);}).catch(()=>{if(alive)setValue(previous=>previous?{...previous,stale:true}:{status:'UNAVAILABLE',stale:true,chargesUSD:null,alerts:[]});});void load();const timer=setInterval(()=>{void load();},60_000);return()=>{alive=false;clearInterval(timer);};},[]);
 if(!value)return null;
 return <section className={styles.card} aria-label="Bunny sarf nazorati"><div className={styles.cardTop}><strong>Bunny · sarf nazorati</strong><span>Ogohlantirish: $15 / $20</span></div>{value.status!=='READY'||value.chargesUSD===null?<p>Sarf ma’lumoti hozircha mavjud emas. Bu $0 degani emas.</p>:<><strong style={{fontSize:24}}>{money(value.chargesUSD)}</strong><p>{value.period} · Bunny hisoblagan oy xarajati{value.couponBalanceUSD!==null&&value.couponBalanceUSD!==undefined?` · Kupon krediti ${money(value.couponBalanceUSD)}`:''}{value.couponUsageUSD?` · Kupon sarfi ${money(value.couponUsageUSD)}`:''}</p>{value.checkedAt&&<small>Oxirgi tekshiruv: {new Date(value.checkedAt).toLocaleString('uz-UZ')}</small>}</>}{value.stale&&<p role="status">Ma’lumot yangilanmadi. Oxirgi muvaffaqiyatli natija ko‘rsatilmoqda.</p>}{value.alerts.map(item=><div key={item.thresholdUSD} className={item.thresholdUSD===20?styles.error:styles.notice} role="alert">{item.sourceField==='MonthlyCouponUsage'?'Bunny kupon sarfi':'Bunny oy xarajati'} {money(item.thresholdUSD)} chegarasiga yetdi: {money(item.amountUSD)}. {new Date(item.createdAt).toLocaleString('uz-UZ')}</div>)}<p>Ma’lumot har 5 daqiqada olinadi. Har chegara uchun oyiga bitta ogohlantirish saqlanadi.</p></section>;
}
