'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, BookOpen, Check, Eye, EyeOff, Loader2, LockKeyhole, ShieldCheck, UserRound } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { BrandMark } from '@/components/ui/BrandMark';
import api, { errorMessage } from '@/lib/api';
import styles from './CourseStaffLogin.module.css';

type Mode = 'operator' | 'reviewer';
type StaffCourse = { role: 'OWNER' | 'OPERATOR' | 'REVIEWER' };

export function CourseStaffLogin({ mode }: { mode: Mode }) {
  const { user, isLoading, login, logout } = useAuth();
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const reviewer = mode === 'reviewer';
  const title = reviewer ? 'Tekshiruvchi paneli' : 'Admin paneli';

  useEffect(() => {
    if (!user?.id || isLoading) return;
    let cancelled = false;
    setChecking(true); setError('');
    api.get<{ courses: StaffCourse[] }>('/courses/staff/courses').then(({ data }) => {
      if (cancelled) return;
      const allowed = data.courses.some(course => reviewer
        ? course.role === 'REVIEWER' || course.role === 'OWNER'
        : ['OPERATOR', 'REVIEWER', 'OWNER'].includes(course.role));
      if (allowed) router.replace(`/course-workspace/${mode}`);
      else setError(reviewer ? 'Bu akkauntga tekshiruvchi vakolati berilmagan. Tegishli xodim akkaunti bilan kiring.' : 'Bu akkauntga kurs paneli uchun vakolat berilmagan. Xodim akkaunti bilan kiring.');
    }).catch(err => { if (!cancelled) setError(errorMessage(err)); })
      .finally(() => { if (!cancelled) setChecking(false); });
    return () => { cancelled = true; };
  }, [user?.id, isLoading, mode, reviewer, router, retry]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true); setError('');
    try {
      await login(username.trim(), password);
      setPassword('');
    } catch (err) {
      setError(errorMessage(err));
    } finally { setSubmitting(false); }
  }

  async function switchAccount() {
    setSubmitting(true);
    try { await logout(); setError(''); }
    catch { setError('Sessiyadan chiqishda aloqa uzildi. Qayta kirishingiz mumkin.'); }
    finally { setSubmitting(false); }
  }

  return <div className={styles.page}>
    <div className={styles.shell}>
      <section className={styles.intro} aria-label="KitsuGO Course Studio">
        <Link href="/" className={styles.brand}><BrandMark size={42} /><span>KitsuGO<small>COURSE STUDIO</small></span></Link>
        <div className={styles.introBody}>
          <span className={styles.eyebrow}>DARSLAR BOSHQARUVI</span>
          <h2>{reviewer ? 'Sifatli dars — ishonchli ta’lim.' : 'Har bir darsni birga tayyorlaymiz.'}</h2>
          <p>{reviewer ? 'Tayyor materiallarni tekshiring, fikr bildiring va tasdiqlangan darslarni nashr qiling.' : 'Video, so‘zlar va mashqlarni bir joyda jamlang. Tayyor darslarni tekshiruvga yuboring.'}</p>
          <div className={styles.steps}>
            {(reviewer ? ['Dars materiallarini ko‘rib chiqish', 'Tasdiqlash yoki izoh bilan qaytarish', 'Tayyor kursni nashr qilish'] : ['Video va materiallarni yuklash', 'Lug‘at va testlarni tayyorlash', 'Darsni tekshiruvga yuborish']).map((step, index) => <div key={step}><span>{String(index + 1).padStart(2, '0')}</span>{step}<Check size={15} /></div>)}
          </div>
        </div>
        <div className={styles.introFooter}><BookOpen size={17} /><span>N5 darslari</span><span className={styles.dot} />KitsuGO jamoasi</div>
      </section>
      <section className={styles.formSide} aria-labelledby="staff-login-title">
        <nav className={styles.tabs} aria-label="Kirish panelini tanlash">
          <Link href="/course-workspace/operator/login" aria-current={!reviewer ? 'page' : undefined} className={!reviewer ? styles.selected : undefined}>Admin</Link>
          <Link href="/course-workspace/reviewer/login" aria-current={reviewer ? 'page' : undefined} className={reviewer ? styles.selected : undefined}>Tekshiruvchi</Link>
        </nav>
        <div className={styles.formBody}>
          <div className={styles.icon}>{reviewer ? <ShieldCheck size={25} /> : <BookOpen size={25} />}</div>
          <h1 id="staff-login-title">{title}</h1>
          <p className={styles.description}>Ishni davom ettirish uchun shaxsiy login va parolingiz bilan kiring.</p>
          {error && <div className={styles.error} role="alert">{error}</div>}
          {isLoading || user ? <div className={styles.account} aria-live="polite" aria-busy={isLoading || checking}>
            {isLoading || checking ? <p><Loader2 size={18} className={styles.spin} />Kirish tekshirilmoqda…</p> : <>
              <p><UserRound size={18} /><strong>{user?.username}</strong></p>
              <button type="button" className={styles.primary} onClick={() => setRetry(value => value + 1)} disabled={submitting}>Qayta tekshirish<ArrowRight size={18} /></button>
              <button type="button" className={styles.secondary} onClick={() => void switchAccount()} disabled={submitting}>Boshqa akkaunt bilan kirish</button>
            </>}
          </div> : <form onSubmit={submit} className={styles.form} aria-busy={submitting}>
            <label htmlFor="staff-username">Login</label>
            <div className={styles.field}><UserRound size={18} /><input id="staff-username" name="username" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} required maxLength={254} placeholder="Loginingizni kiriting" value={username} onChange={event => setUsername(event.target.value)} disabled={submitting} /></div>
            <label htmlFor="staff-password">Parol</label>
            <div className={styles.field}><LockKeyhole size={18} /><input id="staff-password" name="password" type={visible ? 'text' : 'password'} autoComplete="current-password" required maxLength={100} placeholder="Parolingizni kiriting" value={password} onChange={event => setPassword(event.target.value)} disabled={submitting} /><button type="button" aria-label={visible ? 'Parolni yashirish' : 'Parolni ko‘rsatish'} aria-pressed={visible} onClick={() => setVisible(value => !value)}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>
            <button className={styles.primary} type="submit" disabled={submitting || !username.trim() || !password}>{submitting ? <><Loader2 size={18} className={styles.spin} />Kirilmoqda…</> : <>Panelga kirish<ArrowRight size={18} /></>}</button>
          </form>}
          <p className={styles.help}>Kirish ma’lumotlarini platforma egasidan olishingiz mumkin.</p>
        </div>
        <Link href="/" className={styles.back}>← KitsuGO bosh sahifasi</Link>
      </section>
    </div>
  </div>;
}
